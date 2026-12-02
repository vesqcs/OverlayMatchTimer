/* Overlay MatchTimer — MV3 service worker.
 * Kickoff sync is gated by sync-feature-flag.js (OMT_SYNC_FEATURE_ENABLED).
 * When the flag is false this worker is effectively empty (no sync handlers).
 */
'use strict';

try {
  importScripts('poc-worker-host.js');
  importScripts('cards-feature-flag.js');
  importScripts('sync-feature-flag.js');
} catch (_) {
  self.OMT_SYNC_FEATURE_ENABLED = false;
}

chrome.runtime.onInstalled.addListener(() => {});

if (typeof OMT_SYNC_FEATURE_ENABLED !== 'undefined' && OMT_SYNC_FEATURE_ENABLED) {
  const SYNC_PREF_KEYS = [
    'omtKickoffSyncEnabled',
    'omtKickoffSyncUrl',
    'omtKickoffSyncAnonKey',
    'omtKickoffSyncRoom'
  ];

  let syncPollTimer = null;
  let syncPollMatchKey = null;

  function syncPrefsGet() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(
          {
            omtKickoffSyncEnabled: false,
            omtKickoffSyncUrl: '',
            omtKickoffSyncAnonKey: '',
            omtKickoffSyncRoom: ''
          },
          (r) => resolve(r || {})
        );
      } catch (_) {
        resolve({
          omtKickoffSyncEnabled: false,
          omtKickoffSyncUrl: '',
          omtKickoffSyncAnonKey: '',
          omtKickoffSyncRoom: ''
        });
      }
    });
  }

  function syncNormalizeBaseUrl(url) {
    const u = String(url || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    try {
      const parsed = new URL(u);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      return parsed.origin;
    } catch (_) {
      return '';
    }
  }

  function syncStopPoll() {
    if (syncPollTimer) {
      clearInterval(syncPollTimer);
      syncPollTimer = null;
    }
    syncPollMatchKey = null;
  }

  function pocWorkerBase() {
    return syncNormalizeBaseUrl(
      (typeof OMT_POC_WORKER_BASE !== 'undefined' && OMT_POC_WORKER_BASE) || ''
    );
  }

  async function syncRest(method, matchKey, body) {
    const prefs = await syncPrefsGet();
    if (!prefs.omtKickoffSyncEnabled) return { ok: false, skipped: true };
  const base =
      (typeof OMT_POC_WORKER_MODE !== 'undefined' && OMT_POC_WORKER_MODE)
        ? pocWorkerBase()
        : syncNormalizeBaseUrl(prefs.omtKickoffSyncUrl);
    const legacyKey = String(prefs.omtKickoffSyncAnonKey || '').trim();
    if (!base || !matchKey) return { ok: false, skipped: true };

    if (typeof OMT_POC_WORKER_MODE !== 'undefined' && OMT_POC_WORKER_MODE) {
      const pathKey = encodeURIComponent(matchKey);
      const url = base + '/api/v1/kickoff/' + pathKey;
      const headers = { Accept: 'application/json' };
      let res;
      if (method === 'GET') {
        res = await fetch(url, { method: 'GET', headers: headers });
      } else if (method === 'UPSERT') {
        headers['Content-Type'] = 'application/json';
        const row = Object.assign({}, body || {}, { match_key: matchKey });
        res = await fetch(url, { method: 'PUT', headers: headers, body: JSON.stringify(row) });
      } else {
        return { ok: false, error: 'bad_method' };
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return { ok: false, status: res.status, error: text.slice(0, 200) };
      }
      const payload = await res.json().catch(() => null);
      const row = payload && payload.row ? payload.row : null;
      return { ok: true, data: row ? [row] : [] };
    }

    if (!legacyKey) return { ok: false, skipped: true };

    const url =
      base +
      '/rest/v1/kickoff_sync?match_key=eq.' +
      encodeURIComponent(matchKey);

    const headers = {
      apikey: legacyKey,
      Authorization: 'Bearer ' + legacyKey,
      Accept: 'application/json'
    };

    let res;
    if (method === 'GET') {
      res = await fetch(url, { method: 'GET', headers: headers });
    } else if (method === 'UPSERT') {
      headers['Content-Type'] = 'application/json';
      headers.Prefer = 'resolution=merge-duplicates,return=representation';
      const row = Object.assign({}, body || {}, { match_key: matchKey });
      res = await fetch(base + '/rest/v1/kickoff_sync', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(row)
      });
    } else {
      return { ok: false, error: 'bad_method' };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: text.slice(0, 200) };
    }
    const data = await res.json().catch(() => null);
    return { ok: true, data: data };
  }

  function broadcastRemote(row) {
    if (!row) return;
    try {
      chrome.tabs.query({}, (tabs) => {
        (tabs || []).forEach((tab) => {
          if (!tab || tab.id == null) return;
          try {
            chrome.tabs.sendMessage(tab.id, { type: 'OMT_SYNC_REMOTE', row: row }, () => {
              void chrome.runtime.lastError;
            });
          } catch (_) {}
        });
      });
    } catch (_) {}
  }

  async function syncFetchAndBroadcast(matchKey) {
    const result = await syncRest('GET', matchKey, null);
    if (!result.ok || result.skipped) return result;
    const rows = Array.isArray(result.data) ? result.data : [];
    if (rows[0]) broadcastRemote(rows[0]);
    return result;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'OMT_SYNC_UPSERT') {
      (async () => {
        const prefs = await syncPrefsGet();
        if (!prefs.omtKickoffSyncEnabled) {
          sendResponse({ ok: false, skipped: true });
          return;
        }
        const matchKey = (msg.row && msg.row.match_key) || msg.matchKey;
        const result = await syncRest('UPSERT', matchKey, msg.row);
        sendResponse(result);
      })();
      return true;
    }

    if (msg.type === 'OMT_SYNC_FETCH') {
      (async () => {
        const prefs = await syncPrefsGet();
        if (!prefs.omtKickoffSyncEnabled) {
          sendResponse({ ok: false, skipped: true });
          return;
        }
        const result = await syncFetchAndBroadcast(msg.matchKey);
        sendResponse(result);
      })();
      return true;
    }

    if (msg.type === 'OMT_SYNC_START_POLL') {
      (async () => {
        const prefs = await syncPrefsGet();
        if (!prefs.omtKickoffSyncEnabled) {
          syncStopPoll();
          sendResponse({ ok: false, skipped: true });
          return;
        }
        const matchKey = msg.matchKey;
        const intervalMs = Math.max(2000, Number(msg.intervalMs) || 4000);
        syncStopPoll();
        syncPollMatchKey = matchKey;
        await syncFetchAndBroadcast(matchKey);
        syncPollTimer = setInterval(() => {
          if (!syncPollMatchKey) return;
          syncFetchAndBroadcast(syncPollMatchKey).catch(() => {});
        }, intervalMs);
        sendResponse({ ok: true });
      })();
      return true;
    }

    if (msg.type === 'OMT_SYNC_STOP_POLL') {
      syncStopPoll();
      sendResponse({ ok: true });
      return false;
    }

    if (
      msg.type === 'OMT_SYNC_ALIAS_GET' ||
      msg.type === 'OMT_SYNC_ALIAS_PUT' ||
      msg.type === 'OMT_SYNC_ALIAS_DELETE'
    ) {
      (async () => {
        const base = pocWorkerBase();
        if (!base || base.indexOf('YOUR_SUBDOMAIN') >= 0) {
          sendResponse({ ok: false, error: 'worker_not_configured' });
          return;
        }
        const aliasKey = msg.aliasKey;
        if (!aliasKey) {
          sendResponse({ ok: false, error: 'missing_alias_key' });
          return;
        }
        const url = base + '/api/v1/alias/' + encodeURIComponent(aliasKey);
        let res;
        if (msg.type === 'OMT_SYNC_ALIAS_GET') {
          res = await fetch(url, { headers: { Accept: 'application/json' } });
        } else if (msg.type === 'OMT_SYNC_ALIAS_PUT') {
          res = await fetch(url, {
            method: 'PUT',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ target_key: msg.targetKey })
          });
        } else {
          res = await fetch(url, { method: 'DELETE', headers: { Accept: 'application/json' } });
        }
        const data = await res.json().catch(() => null);
        sendResponse({ ok: res.ok, status: res.status, data: data });
      })();
      return true;
    }

    return false;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!SYNC_PREF_KEYS.some((k) => Object.prototype.hasOwnProperty.call(changes, k))) return;
    const enabledChange = changes.omtKickoffSyncEnabled;
    if (enabledChange && enabledChange.newValue !== true) {
      syncStopPoll();
    }
  });
}

if (typeof OMT_CARDS_FEATURE_ENABLED !== 'undefined' && OMT_CARDS_FEATURE_ENABLED) {
  async function fetchFixtureCardsRequest(msg) {
    const base = typeof OMT_POC_WORKER_BASE === 'string' ? OMT_POC_WORKER_BASE.replace(/\/+$/, '') : '';
    if (!base || String(base).indexOf('YOUR_SUBDOMAIN') >= 0) {
      return { ok: false, error: 'worker_not_configured' };
    }
    const manualId = String((msg && msg.fixtureId) || '').trim();
    let url;
    if (manualId) {
      url = base + '/api/v1/fixtures/' + encodeURIComponent(manualId) + '/cards';
    } else {
      const qs = new URLSearchParams();
      if (msg && msg.home) qs.set('home', String(msg.home));
      if (msg && msg.away) qs.set('away', String(msg.away));
      if (msg && msg.kickoffMs != null) qs.set('kickoffMs', String(msg.kickoffMs));
      if (msg && msg.dateUtc) qs.set('date', String(msg.dateUtc));
      url = base + '/api/v1/fixtures/cards?' + qs.toString();
    }
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: text.slice(0, 200) };
    }
    const data = await res.json().catch(() => null);
    return { ok: true, data: data };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== 'OMT_CARDS_FETCH') return false;
    (async () => {
      const prefs = await new Promise((resolve) => {
        chrome.storage.local.get({ omtCardsEnabled: false, omtCardsFixtureId: '' }, (r) => resolve(r || {}));
      });
      if (!prefs.omtCardsEnabled) {
        sendResponse({ ok: false, skipped: true });
        return;
      }
      const payload = Object.assign({}, msg, {
        fixtureId: (msg && msg.fixtureId) || prefs.omtCardsFixtureId || ''
      });
      const result = await fetchFixtureCardsRequest(payload);
      sendResponse(result);
    })();
    return true;
  });
}
