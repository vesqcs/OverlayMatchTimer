/* Derive a stable match room key for kickoff sync. */
    function omtSyncNormalizePath(pathname) {
        let p = String(pathname || '/');
        if (!p.startsWith('/')) p = '/' + p;
        if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
        return p;
    }

    function omtSyncHostSiteId() {
        try {
            const host = (location.hostname || '').toLowerCase();
            if (host.includes('inplayip')) return 'inplayip';
            if (host.includes('xeatre')) return 'xeatre';
            if (host.includes('examino') || host.includes('statsperform')) return 'examino';
        } catch (_) {}
        return 'unknown';
    }

    /* Priority: manual room > server-side alias (on kickoff API) > automatic key */
    function omtSyncMatchKey() {
        const cfg = typeof omtSyncGetConfig === 'function' ? omtSyncGetConfig() : { room: '' };
        if (cfg.room) {
            if (typeof omtSyncRefreshMatchContext === 'function') omtSyncRefreshMatchContext();
            return ('room:' + cfg.room).slice(0, 200);
        }
        try {
            if (typeof omtSyncRefreshMatchContext === 'function') {
                const ctx = omtSyncRefreshMatchContext();
                if (ctx && ctx.matchKey) return ctx.matchKey;
            }
            const siteId = omtSyncHostSiteId();
            const custom =
                typeof OMT_SYNC_SITE_EXTRACTORS !== 'undefined' ? OMT_SYNC_SITE_EXTRACTORS[siteId] : null;
            if (typeof custom === 'function') {
                const extracted = custom({
                    host: location.hostname,
                    pathname: location.pathname,
                    href: location.href,
                    title: typeof document !== 'undefined' ? document.title : ''
                });
                if (extracted) return String(extracted).slice(0, 200);
            }
            const path = omtSyncNormalizePath(location.pathname);
            const m = path.match(/\/play\/(?:dvr|vod)\/([^/]+)/i);
            if (m && m[1]) return ('examino:' + decodeURIComponent(m[1])).slice(0, 200);
            return ((location.hostname || '').toLowerCase() + path).slice(0, 200);
        } catch (_) {
            return 'unknown';
        }
    }