/* ============================================================
   Overlay MatchTimer — isolated-world storage bridge
   MAIN-world content.js cannot touch chrome.storage; this script
   mirrors chrome.storage (sync+local via prefs-storage.js) <->
   localStorage + CustomEvent bus.
   Also used by the toolbar popup (writes) so in-page UI stays in sync.
   Kickoff-sync relay is active ONLY when OMT_SYNC_FEATURE_ENABLED.

   IMPORTANT: Do NOT window.postMessage for this traffic. Examino's
   Shuttle button-bar listens for all same-origin "message" events and
   toggles play/pause when `key` is missing (host chunk BIyTHCyh.js).
   ============================================================ */
(function () {
  'use strict';

  const SYNC_FEATURE = (typeof OMT_SYNC_FEATURE_ENABLED !== 'undefined') && !!OMT_SYNC_FEATURE_ENABLED;
  const CARDS_FEATURE = (typeof OMT_CARDS_FEATURE_ENABLED !== 'undefined') && !!OMT_CARDS_FEATURE_ENABLED;
  const OMT_BUS_EVENT = 'omt-bridge-bus';
  const prefs = (typeof globalThis !== 'undefined' && globalThis.OMT_PREFS) || null;

  // InPlay multi-view debug flags live on MAIN-world window (content.js).
  // DevTools context "Overlay MatchTimer" is this ISOLATED world (bridge.js),
  // which cannot see MAIN globals — so mirror them here for console reads.
  // Init immediately at document_start (before MAIN content.js at idle).
  try {
    globalThis.__omtInplayMvActive = false;
    globalThis.__omtInplayMvSyncCount = 0;
    globalThis.__omtInplayMvArmInstalled = false;
  } catch (_) {}

  const KEY_AUTO_VOD = 'omtAutoSwitchVod';
  const KEY_SHUTTLE = 'shuttleXpressEnabled';
  const KEY_AUTO_PAUSE_LEGACY = 'omtAutoPauseOnBlur';
  const KEY_KEEP_PLAYING_ALT_TAB = 'omtKeepPlayingOnAltTab';
  const KEY_AUTO_HIDE = 'omtAutoHideChrome';
  const KEY_CLOCK_POS = 'omtClockPosition';
  const KEY_CLOCK_SIZE = 'omtClockSize';
  const KEY_CLOCK_SHAPE = 'omtClockShape';
  const KEY_CLOCK_CUSTOM = 'omtClockCustomOffset';
  const KEY_PANEL_SIZE = 'omtPanelSize';
  const KEY_PANEL_COMPACT = 'omtPanelCompact';
  const KEY_SKIP_SECONDS = 'omtSkipSeconds';
  const KEY_HOTKEYS = 'omtHotkeys';
  const KEY_SHUTTLE_PREFS = 'omtShuttlePrefs';
  const KEY_SYNC_ENABLED = 'omtKickoffSyncEnabled';
  const KEY_SYNC_URL = 'omtKickoffSyncUrl';
  const KEY_SYNC_ANON = 'omtKickoffSyncAnonKey';
  const KEY_SYNC_ROOM = 'omtKickoffSyncRoom';

  const DEFAULTS = {
    [KEY_AUTO_VOD]: true,
    // KEY_SHUTTLE intentionally omitted from defaults/sync (v2.4.14):
    // connected state is per-page runtime only — never chrome.storage.
    [KEY_KEEP_PLAYING_ALT_TAB]: false,
    [KEY_AUTO_HIDE]: true,
    [KEY_CLOCK_POS]: 'top-left',
    [KEY_CLOCK_SIZE]: 'medium',
    [KEY_CLOCK_SHAPE]: 'rounded',
    [KEY_CLOCK_CUSTOM]: null,
    [KEY_PANEL_SIZE]: 'medium',
    [KEY_PANEL_COMPACT]: false,
    [KEY_SKIP_SECONDS]: null,
    [KEY_HOTKEYS]: null,
    [KEY_SHUTTLE_PREFS]: null,
    [KEY_SYNC_ENABLED]: false,
    [KEY_SYNC_URL]: '',
    [KEY_SYNC_ANON]: '',
    [KEY_SYNC_ROOM]: ''
  };

  function busPost(data) {
    try {
      window.dispatchEvent(new CustomEvent(OMT_BUS_EVENT, { detail: data }));
    } catch (_) {}
  }

  function writeLocal(key, value) {
    try {
      if (value == null || value === '') localStorage.removeItem(key);
      else if (typeof value === 'boolean') localStorage.setItem(key, value ? 'true' : 'false');
      else if (typeof value === 'object') localStorage.setItem(key, JSON.stringify(value));
      else localStorage.setItem(key, String(value));
    } catch (_) {}
  }

  function syncToPage(values) {
    try {
      if (Object.prototype.hasOwnProperty.call(values, KEY_AUTO_VOD)) {
        writeLocal(KEY_AUTO_VOD, !!values[KEY_AUTO_VOD]);
      }
      // v2.4.14: never mirror shuttleXpressEnabled into localStorage / UI.
      // Opening popup B must not steal or reflect A's HID connection.
      if (Object.prototype.hasOwnProperty.call(values, KEY_SHUTTLE)) {
        try { localStorage.removeItem(KEY_SHUTTLE); } catch (_) {}
      }
      if (Object.prototype.hasOwnProperty.call(values, KEY_KEEP_PLAYING_ALT_TAB)) {
        writeLocal(KEY_KEEP_PLAYING_ALT_TAB, !!values[KEY_KEEP_PLAYING_ALT_TAB]);
        try { localStorage.removeItem(KEY_AUTO_PAUSE_LEGACY); } catch (_) {}
      } else if (Object.prototype.hasOwnProperty.call(values, KEY_AUTO_PAUSE_LEGACY)) {
        // Migrate: ignore old value, land on new default OFF.
        writeLocal(KEY_KEEP_PLAYING_ALT_TAB, false);
        try { localStorage.removeItem(KEY_AUTO_PAUSE_LEGACY); } catch (_) {}
      }
      if (Object.prototype.hasOwnProperty.call(values, KEY_AUTO_HIDE)) {
        writeLocal(KEY_AUTO_HIDE, !!values[KEY_AUTO_HIDE]);
      }
      [KEY_CLOCK_POS, KEY_CLOCK_SIZE, KEY_CLOCK_SHAPE, KEY_PANEL_SIZE].forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(values, k)) writeLocal(k, values[k]);
      });
      if (Object.prototype.hasOwnProperty.call(values, KEY_PANEL_COMPACT)) {
        writeLocal(KEY_PANEL_COMPACT, !!values[KEY_PANEL_COMPACT]);
      }
      [KEY_CLOCK_CUSTOM, KEY_SKIP_SECONDS, KEY_HOTKEYS, KEY_SHUTTLE_PREFS].forEach((k) => {
        if (Object.prototype.hasOwnProperty.call(values, k)) writeLocal(k, values[k]);
      });
      if (SYNC_FEATURE) {
        if (Object.prototype.hasOwnProperty.call(values, KEY_SYNC_ENABLED)) {
          writeLocal(KEY_SYNC_ENABLED, !!values[KEY_SYNC_ENABLED]);
        }
        [KEY_SYNC_URL, KEY_SYNC_ANON, KEY_SYNC_ROOM].forEach((k) => {
          if (Object.prototype.hasOwnProperty.call(values, k)) writeLocal(k, values[k]);
        });
      }
    } catch (_) {}
    busPost({ source: 'omt-bridge', type: 'OMT_STORAGE_SYNC', values });
  }

  function prefsSet(payload, cb) {
    if (prefs && typeof prefs.set === 'function') {
      prefs.set(payload, cb);
      return;
    }
    try {
      chrome.storage.local.set(payload, () => {
        if (typeof cb === 'function') cb();
      });
    } catch (_) {
      if (typeof cb === 'function') cb();
    }
  }

  function prefsGet(defaults, cb) {
    if (prefs && typeof prefs.get === 'function') {
      prefs.get(defaults, cb);
      return;
    }
    try {
      chrome.storage.local.get(defaults, (result) => {
        if (typeof cb === 'function') cb(result || defaults);
      });
    } catch (_) {
      if (typeof cb === 'function') cb(defaults);
    }
  }

  function loadAndSync() {
    prefsGet(DEFAULTS, (result) => {
      syncToPage(result || DEFAULTS);
    });
  }

  loadAndSync();

  if (prefs && typeof prefs.onChanged === 'function') {
    prefs.onChanged((values) => {
      syncToPage(values);
    });
  } else {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' && area !== 'sync') return;
        const values = {};
        Object.keys(changes).forEach((k) => {
          values[k] = changes[k].newValue;
        });
        syncToPage(values);
      });
    } catch (_) {}
  }

  function sendToSw(message, callback) {
    const needsSw = SYNC_FEATURE || CARDS_FEATURE;
    if (!needsSw) return;
    try {
      chrome.runtime.sendMessage(message, (res) => {
        void chrome.runtime.lastError;
        if (typeof callback === 'function') callback(res);
      });
    } catch (_) {}
  }

  function onPageMessage(data) {
    if (!data || data.source !== 'omt-page') return;

    // Mirror MAIN InPlay MV debug flags into this ISOLATED world (console).
    if (data.type === 'OMT_MV_DEBUG') {
      try {
        if ('active' in data) globalThis.__omtInplayMvActive = !!data.active;
        if ('syncCount' in data) globalThis.__omtInplayMvSyncCount = data.syncCount | 0;
        if ('armInstalled' in data) globalThis.__omtInplayMvArmInstalled = !!data.armInstalled;
      } catch (_) {}
      return;
    }

    if (data.type === 'OMT_STORAGE_SET') {
      // Refuse to persist shuttle connection — runtime only (v2.4.14).
      if (data.key === KEY_SHUTTLE) {
        try { localStorage.removeItem(KEY_SHUTTLE); } catch (_) {}
        return;
      }
      const payload = {};
      payload[data.key] = data.value;
      prefsSet(payload, () => syncToPage(payload));
      return;
    }

    if (SYNC_FEATURE && data.type === 'OMT_SYNC_PUSH') {
      const row = (data.payload && data.payload.row) || null;
      if (!row) return;
      sendToSw({ type: 'OMT_SYNC_UPSERT', row: row, matchKey: row.match_key });
      return;
    }
    if (SYNC_FEATURE && data.type === 'OMT_SYNC_PULL') {
      const matchKey = data.payload && data.payload.matchKey;
      if (!matchKey) return;
      sendToSw({ type: 'OMT_SYNC_FETCH', matchKey: matchKey });
      return;
    }
    if (SYNC_FEATURE && data.type === 'OMT_SYNC_START_POLL') {
      const p = data.payload || {};
      if (!p.matchKey) return;
      sendToSw({
        type: 'OMT_SYNC_START_POLL',
        matchKey: p.matchKey,
        intervalMs: p.intervalMs || 4000
      });
      return;
    }
    if (SYNC_FEATURE && data.type === 'OMT_SYNC_STOP') {
      sendToSw({ type: 'OMT_SYNC_STOP_POLL' });
      return;
    }

    if (SYNC_FEATURE && data.type === 'OMT_SYNC_AUTO_KEY_PUSH') {
      const autoKey = data.payload && data.payload.autoKey;
      if (autoKey) prefsSet({ omtSyncLastAutoKey: String(autoKey) });
      return;
    }

    if (SYNC_FEATURE && data.type === 'OMT_SYNC_ALIAS_PUT') {
      const p = data.payload || {};
      sendToSw({ type: 'OMT_SYNC_ALIAS_PUT', aliasKey: p.aliasKey, targetKey: p.targetKey }, (res) => {
        busPost({ source: 'omt-bridge', type: 'OMT_SYNC_ALIAS_RESULT', result: res });
      });
      return;
    }

    if (SYNC_FEATURE && data.type === 'OMT_SYNC_ALIAS_DELETE') {
      const p = data.payload || {};
      sendToSw({ type: 'OMT_SYNC_ALIAS_DELETE', aliasKey: p.aliasKey }, (res) => {
        busPost({ source: 'omt-bridge', type: 'OMT_SYNC_ALIAS_RESULT', result: res });
      });
      return;
    }

    if (SYNC_FEATURE && data.type === 'OMT_SYNC_ALIAS_GET') {
      const p = data.payload || {};
      sendToSw({ type: 'OMT_SYNC_ALIAS_GET', aliasKey: p.aliasKey }, (res) => {
        busPost({ source: 'omt-bridge', type: 'OMT_SYNC_ALIAS_STATUS', result: res });
      });
      return;
    }

    if (!CARDS_FEATURE) return;

    if (data.type === 'OMT_CARDS_PULL') {
      const p = (data.payload && data.payload.payload) || data.payload || {};
      sendToSw(
        {
          type: 'OMT_CARDS_FETCH',
          fixtureId: p.fixtureId,
          home: p.home,
          away: p.away,
          kickoffMs: p.kickoffMs,
          dateUtc: p.dateUtc
        },
        (res) => {
        const events = res && res.ok && res.data && res.data.events ? res.data.events : [];
        busPost({ source: 'omt-bridge', type: 'OMT_CARDS_EVENTS', events: events });
      });
      return;
    }
  }

  window.addEventListener(OMT_BUS_EVENT, (event) => {
    onPageMessage(event && event.detail);
  });

  // E2E / legacy page posts (production page uses CustomEvent only).
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    onPageMessage(event.data);
  });

  if (SYNC_FEATURE) {
    try {
      chrome.runtime.onMessage.addListener((msg) => {
        if (!msg || msg.type !== 'OMT_SYNC_REMOTE') return;
        busPost({ source: 'omt-bridge', type: 'OMT_SYNC_REMOTE', row: msg.row });
      });
    } catch (_) {}
  }
})();
