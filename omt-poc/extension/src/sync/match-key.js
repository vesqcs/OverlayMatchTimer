/* Derive a stable match room key for kickoff sync. */
    function omtSyncNormalizePath(pathname) {
        let p = String(pathname || '/');
        if (!p.startsWith('/')) p = '/' + p;
        // Drop trailing slash except root
        if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
        return p;
    }

    /**
     * Site-specific match id extractors (POC extension point).
     * Set to a function returning a string key prefix, or null to skip.
     */
    const OMT_SYNC_SITE_EXTRACTORS = {
        inplayip: null,
        xeatre: null,
        examino: null
    };

    function omtSyncHostSiteId() {
        try {
            const host = (location.hostname || '').toLowerCase();
            if (host.includes('inplayip')) return 'inplayip';
            if (host.includes('xeatre')) return 'xeatre';
            if (host.includes('examino') || host.includes('statsperform')) return 'examino';
        } catch (_) {}
        return 'unknown';
    }

    function omtSyncMatchKey() {
        const cfg = typeof omtSyncGetConfig === 'function' ? omtSyncGetConfig() : { room: '' };
        if (cfg.room) {
            return ('room:' + cfg.room).slice(0, 200);
        }
        try {
            const siteId = omtSyncHostSiteId();
            const custom = OMT_SYNC_SITE_EXTRACTORS[siteId];
            if (typeof custom === 'function') {
                const extracted = custom({ host: location.hostname, pathname: location.pathname, href: location.href });
                if (extracted) return String(extracted).slice(0, 200);
            }
            const host = (location.hostname || '').toLowerCase();
            const path = omtSyncNormalizePath(location.pathname);
            const m = path.match(/\/play\/(?:dvr|vod)\/([^/]+)/i);
            if (m && m[1]) return ('examino:' + decodeURIComponent(m[1])).slice(0, 200);
            return (host + path).slice(0, 200);
        } catch (_) {
            return 'unknown';
        }
    }
