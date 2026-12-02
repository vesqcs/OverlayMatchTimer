/* POC popup: D1 key aliasing (link backup Xeatre src to main key). */
(function () {
  'use strict';
  const SYNC = (typeof OMT_SYNC_FEATURE_ENABLED !== 'undefined') && OMT_SYNC_FEATURE_ENABLED;
  if (!SYNC) return;

  function workerConfigured() {
    return (
      typeof OMT_POC_WORKER_MODE !== 'undefined' &&
      OMT_POC_WORKER_MODE &&
      typeof OMT_POC_WORKER_BASE === 'string' &&
      OMT_POC_WORKER_BASE.indexOf('YOUR_SUBDOMAIN') < 0
    );
  }

  function wireAliasUi() {
    const autoEl = document.getElementById('omt-sync-auto-key');
    const storageEl = document.getElementById('omt-sync-storage-key');
    const targetInput = document.getElementById('omt-sync-alias-target');
    const linkBtn = document.getElementById('omt-sync-alias-link');
    const unlinkBtn = document.getElementById('omt-sync-alias-unlink');
    const aliasStatus = document.getElementById('omt-sync-alias-status');
    if (!autoEl) return;

    function setAliasStatus(text, isError) {
      if (!aliasStatus) return;
      aliasStatus.textContent = text || '';
      aliasStatus.style.color = isError ? '#f87171' : 'var(--omt-muted)';
    }

    function refreshAliasState() {
      chrome.storage.local.get({ omtSyncLastAutoKey: '', omtKickoffSyncRoom: '' }, (prefs) => {
        const room = String(prefs.omtKickoffSyncRoom || '').trim();
        const autoKey = String(prefs.omtSyncLastAutoKey || '').trim();
        autoEl.textContent = room ? '(manual room — see Room id)' : autoKey || '(open match page with sync on)';
        if (room) {
          storageEl.textContent = 'room:' + room;
          setAliasStatus('Room id overrides alias and auto key.');
          if (linkBtn) linkBtn.disabled = true;
          if (unlinkBtn) unlinkBtn.disabled = true;
          return;
        }
        if (!autoKey) {
          storageEl.textContent = '—';
          return;
        }
        if (!workerConfigured()) {
          setAliasStatus('Set Worker URL in poc-worker-host.js after deploy.');
          return;
        }
        chrome.runtime.sendMessage({ type: 'OMT_SYNC_ALIAS_GET', aliasKey: autoKey }, (res) => {
          void chrome.runtime.lastError;
          if (!res || !res.ok) {
            storageEl.textContent = autoKey;
            setAliasStatus('');
            if (unlinkBtn) unlinkBtn.disabled = true;
            return;
          }
          const data = res.data || {};
          storageEl.textContent = data.storage_key || autoKey;
          if (data.aliased && data.alias) {
            setAliasStatus('Linked to ' + data.alias.target_key);
            if (unlinkBtn) unlinkBtn.disabled = false;
          } else {
            setAliasStatus('No alias (using auto key).');
            if (unlinkBtn) unlinkBtn.disabled = true;
          }
        });
      });
    }

    if (linkBtn) {
      linkBtn.addEventListener('click', () => {
        chrome.storage.local.get({ omtSyncLastAutoKey: '' }, (prefs) => {
          const aliasKey = String(prefs.omtSyncLastAutoKey || '').trim();
          const targetKey = targetInput ? String(targetInput.value || '').trim() : '';
          if (!aliasKey || !targetKey) {
            setAliasStatus('Need auto key from page and a target key to link.', true);
            return;
          }
          if (aliasKey === targetKey) {
            setAliasStatus('Cannot link a key to itself.', true);
            return;
          }
          chrome.runtime.sendMessage(
            { type: 'OMT_SYNC_ALIAS_PUT', aliasKey: aliasKey, targetKey: targetKey },
            (res) => {
              void chrome.runtime.lastError;
              if (!res || !res.ok) {
                setAliasStatus((res && res.data && res.data.error) || 'Link failed.', true);
                return;
              }
              setAliasStatus('Link saved for everyone on D1.');
              refreshAliasState();
            }
          );
        });
      });
    }

    if (unlinkBtn) {
      unlinkBtn.addEventListener('click', () => {
        chrome.storage.local.get({ omtSyncLastAutoKey: '' }, (prefs) => {
          const aliasKey = String(prefs.omtSyncLastAutoKey || '').trim();
          if (!aliasKey) return;
          chrome.runtime.sendMessage({ type: 'OMT_SYNC_ALIAS_DELETE', aliasKey: aliasKey }, (res) => {
            void chrome.runtime.lastError;
            if (!res || !res.ok) {
              setAliasStatus('Unlink failed.', true);
              return;
            }
            setAliasStatus('Alias removed.');
            if (targetInput) targetInput.value = '';
            refreshAliasState();
          });
        });
      });
    }

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.omtSyncLastAutoKey || changes.omtKickoffSyncRoom) refreshAliasState();
    });

    refreshAliasState();
  }

  function tryWire() {
    if (document.getElementById('omt-sync-alias-fields')) {
      wireAliasUi();
      return;
    }
    setTimeout(tryWire, 200);
  }

  tryWire();
})();