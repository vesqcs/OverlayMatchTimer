/* Site match-key extractors (POC). Logic mirrored in omt-poc/lib/match-extractors.mjs for tests. */
    const XEATRE_3H_MS = 3 * 60 * 60 * 1000;
    const XEATRE_FORBIDDEN_QS = {
        wuzz3tsnehash: 1,
        wuzz3tsnestarttime: 1,
        wuzz3tsneendtime: 1,
        wuzz3tsnecustomparameter: 1
    };

    function omtParseTitleTeams(title) {
        const t = String(title || '').trim();
        if (!t) return { home: null, away: null };
        const parts = t.split(/\s+v(?:s\.?)?\s+/i);
        if (parts.length >= 2) {
            return { home: parts[0].trim() || null, away: parts.slice(1).join(' v ').trim() || null };
        }
        return { home: null, away: null };
    }

    function omtXeatreDecodeInnerUrl(encodedOrDecoded) {
        let raw = String(encodedOrDecoded || '');
        if (!raw) return null;
        try { if (raw.indexOf('%') >= 0) raw = decodeURIComponent(raw); } catch (_) {}
        try {
            if (raw.indexOf('%2F') >= 0 || raw.indexOf('%3F') >= 0) raw = decodeURIComponent(raw);
        } catch (_) {}
        var playlistUrl;
        try { playlistUrl = new URL(raw); } catch (_) { return null; }
        var srcMatch = playlistUrl.pathname.match(/\/(src-\d{4})\//i);
        var src = srcMatch ? srcMatch[1].toLowerCase() : null;
        var wowzaDvrPlaylistStart = null;
        playlistUrl.searchParams.forEach(function (val, key) {
            var k = key.toLowerCase();
            if (XEATRE_FORBIDDEN_QS[k]) return;
            if (k === 'wowzadvrplayliststart') wowzaDvrPlaylistStart = val;
        });
        return { src: src, wowzaDvrPlaylistStart: wowzaDvrPlaylistStart };
    }

    function omtXeatreFallbackKey(src, nowMs) {
        var d = new Date(nowMs || Date.now());
        var dateUtc = d.toISOString().slice(0, 10);
        var startOfDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        var window = Math.floor(((nowMs || Date.now()) - startOfDay) / XEATRE_3H_MS);
        return ('xeatre:' + src + ':' + dateUtc + ':w' + window).slice(0, 200);
    }

    function omtExtractExamino(loc) {
        var path = omtSyncNormalizePath(loc.pathname || location.pathname);
        var m = path.match(/\/play\/(?:dvr|vod)\/([^/?#]+)/i);
        if (!m || !m[1]) return null;
        var id = decodeURIComponent(m[1]);
        var matchKey = ('examino:' + id).slice(0, 200);
        var kickoffMs = null;
        try {
            var href = loc.href || location.href;
            var q = new URL(href).searchParams;
            var st = q.get('st');
            if (st && /^\d+$/.test(st)) {
                var n = Number(st);
                if (isFinite(n) && n > 1e11) kickoffMs = n;
            }
        } catch (_) {}
        var title = loc.title != null ? loc.title : (typeof document !== 'undefined' ? document.title : '');
        var teams = omtParseTitleTeams(title);
        var dateUtc = kickoffMs != null ? new Date(kickoffMs).toISOString().slice(0, 10) : null;
        return {
            matchKey: matchKey,
            metadata: {
                source: 'examino',
                home: teams.home,
                away: teams.away,
                kickoffMs: kickoffMs,
                dateUtc: dateUtc
            }
        };
    }

    function omtExtractXeatre(loc) {
        var innerUrl = null;
        try {
            var href = loc.href || location.href;
            innerUrl = new URL(href).searchParams.get('url');
        } catch (_) {}
        if (!innerUrl) return null;
        var parsed = omtXeatreDecodeInnerUrl(innerUrl);
        if (!parsed || !parsed.src) return null;
        var matchKey;
        if (parsed.wowzaDvrPlaylistStart && /^\d{14}$/.test(parsed.wowzaDvrPlaylistStart)) {
            matchKey = ('xeatre:' + parsed.src + ':' + parsed.wowzaDvrPlaylistStart).slice(0, 200);
        } else {
            matchKey = omtXeatreFallbackKey(parsed.src, loc.nowMs);
        }
        return {
            matchKey: matchKey,
            metadata: {
                source: 'xeatre',
                src: parsed.src,
                wowzaDvrPlaylistStart: parsed.wowzaDvrPlaylistStart,
                keyMode: parsed.wowzaDvrPlaylistStart ? 'wowza_start' : 'fallback_window'
            }
        };
    }

    function omtExtractInplay() {
        return null;
    }

    var _omtLastMatchMetadata = null;

    function omtSyncGetMatchMetadata() {
        return _omtLastMatchMetadata;
    }

    function omtSyncRefreshMatchContext() {
        var cfg = typeof omtSyncGetConfig === 'function' ? omtSyncGetConfig() : { room: '' };
        if (cfg.room) {
            _omtLastMatchMetadata = { source: 'manual', room: cfg.room };
            return { matchKey: ('room:' + cfg.room).slice(0, 200), metadata: _omtLastMatchMetadata };
        }
        var siteId = omtSyncHostSiteId();
        var ctx = null;
        if (siteId === 'examino') {
            ctx = omtExtractExamino({});
        } else if (siteId === 'xeatre') {
            ctx = omtExtractXeatre({});
        } else if (siteId === 'inplayip') {
            ctx = omtExtractInplay();
        }
        if (ctx && ctx.metadata) _omtLastMatchMetadata = ctx.metadata;
        else _omtLastMatchMetadata = null;
        return ctx;
    }

    const OMT_SYNC_SITE_EXTRACTORS = {
        inplayip: function () { return null; },
        xeatre: function (loc) {
            var r = omtExtractXeatre(loc || {});
            return r ? r.matchKey : null;
        },
        examino: function (loc) {
            var r = omtExtractExamino(loc || {});
            return r ? r.matchKey : null;
        }
    };