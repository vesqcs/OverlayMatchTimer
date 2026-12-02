/* Kickoff sync config — MAIN world.
 * Gated by OMT_SYNC_FEATURE_ENABLED (sync-feature-flag.js). When the flag is
 * false every helper returns inert values and callers must no-op.
 */
    function omtSyncFeatureOn() {
        return (typeof OMT_SYNC_FEATURE_ENABLED !== 'undefined') && !!OMT_SYNC_FEATURE_ENABLED;
    }

    const OMT_SYNC_KEYS = {
        enabled: 'omtKickoffSyncEnabled',
        url: 'omtKickoffSyncUrl',
        anonKey: 'omtKickoffSyncAnonKey',
        room: 'omtKickoffSyncRoom'
    };

    function omtSyncIsEnabled() {
        if (!omtSyncFeatureOn()) return false;
        try {
            const v = localStorage.getItem(OMT_SYNC_KEYS.enabled);
            return v === 'true';
        } catch (_) {
            return false;
        }
    }

    function omtPocWorkerConfigured() {
        try {
            if (typeof OMT_POC_WORKER_MODE === 'undefined' || !OMT_POC_WORKER_MODE) return false;
            const base = String(typeof OMT_POC_WORKER_BASE !== 'undefined' ? OMT_POC_WORKER_BASE : '');
            return base.length > 8 && base.indexOf('YOUR_SUBDOMAIN') < 0;
        } catch (_) {
            return false;
        }
    }

    function omtSyncGetConfig() {
        if (!omtSyncFeatureOn()) {
            return { enabled: false, url: '', anonKey: '', room: '' };
        }
        try {
            const pocBase =
                (typeof OMT_POC_WORKER_MODE !== 'undefined' && OMT_POC_WORKER_MODE && typeof OMT_POC_WORKER_BASE !== 'undefined')
                    ? String(OMT_POC_WORKER_BASE || '').trim()
                    : '';
            return {
                enabled: omtSyncIsEnabled(),
                url: pocBase || (localStorage.getItem(OMT_SYNC_KEYS.url) || '').trim(),
                anonKey: (localStorage.getItem(OMT_SYNC_KEYS.anonKey) || '').trim(),
                room: (localStorage.getItem(OMT_SYNC_KEYS.room) || '').trim()
            };
        } catch (_) {
            return { enabled: false, url: '', anonKey: '', room: '' };
        }
    }

    function omtSyncHasCredentials() {
        if (!omtSyncFeatureOn()) return false;
        if (omtPocWorkerConfigured()) return true;
        const c = omtSyncGetConfig();
        return !!(c.url && c.anonKey);
    }
