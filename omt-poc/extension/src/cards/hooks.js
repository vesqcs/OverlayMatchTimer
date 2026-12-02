/* Fetch fixture card events via background → POC Worker; drive overlay chips. */
    let _omtCardsEvents = [];
    let _omtCardsShown = new Set();
    let _omtCardsPoll = null;

    function omtCardsDisplayMinute(ev) {
        const m = Number(ev.minute);
        const extra = ev.extra == null ? 0 : Number(ev.extra);
        if (!Number.isFinite(m)) return '';
        if (extra > 0) return m + '+' + extra;
        return String(m);
    }

    function omtCardsMatchClockMinute() {
        if (typeof obterMinutoAtualJogo === 'function') {
            const m = obterMinutoAtualJogo();
            if (Number.isFinite(m)) return Math.floor(m);
        }
        return 0;
    }

    function omtCardsRequestFetch(fixtureId) {
        if (!omtCardsFeatureOn() || !omtCardsIsEnabled()) return;
        if (typeof omtBusPost === 'function') {
            omtBusPost({ source: 'omt-page', type: 'OMT_CARDS_PULL', payload: { fixtureId: fixtureId } });
        }
    }

    function omtCardsApplyEvents(events) {
        if (!Array.isArray(events)) return;
        _omtCardsEvents = events.filter((e) => e && (e.type === 'yellow' || e.type === 'red'));
        if (typeof omtCardsRefreshOverlay === 'function') omtCardsRefreshOverlay();
    }

    function omtCardsOnClockTick() {
        if (!omtCardsFeatureOn() || !omtCardsIsEnabled() || !_omtCardsEvents.length) return;
        const clockMin = omtCardsMatchClockMinute();
        _omtCardsEvents.forEach((ev) => {
            const key = [ev.minute, ev.extra, ev.team, ev.type, ev.player].join('|');
            if (_omtCardsShown.has(key)) return;
            const target = Number(ev.minute);
            const extra = ev.extra == null ? 0 : Number(ev.extra);
            const threshold = target + (extra > 0 ? 0.01 : 0);
            if (clockMin < threshold) return;
            _omtCardsShown.add(key);
            if (typeof omtCardsShowChip === 'function') {
                omtCardsShowChip(ev);
            }
        });
    }

    function omtCardsStart() {
        if (!omtCardsFeatureOn() || !omtCardsIsEnabled()) {
            omtCardsStop();
            return;
        }
        let fixtureId = '';
        try {
            fixtureId = localStorage.getItem(OMT_CARDS_KEYS.fixtureId) || '';
        } catch (_) {}
        if (!fixtureId) return;
        omtCardsRequestFetch(fixtureId);
        if (_omtCardsPoll) clearInterval(_omtCardsPoll);
        _omtCardsPoll = setInterval(() => omtCardsRequestFetch(fixtureId), 90000);
    }

    function omtCardsStop() {
        if (_omtCardsPoll) {
            clearInterval(_omtCardsPoll);
            _omtCardsPoll = null;
        }
        _omtCardsEvents = [];
        _omtCardsShown.clear();
        if (typeof omtCardsClearChips === 'function') omtCardsClearChips();
    }

    if (omtCardsFeatureOn()) {
        omtBusListen((data) => {
            if (!data || data.source !== 'omt-bridge') return;
            if (data.type === 'OMT_CARDS_EVENTS') {
                omtCardsApplyEvents(data.events);
            }
            if (data.type === 'OMT_STORAGE_SYNC' && data.values) {
                const v = data.values;
                if (Object.prototype.hasOwnProperty.call(v, OMT_CARDS_KEYS.enabled)) {
                    try {
                        const on = !!v[OMT_CARDS_KEYS.enabled];
                        localStorage.setItem(OMT_CARDS_KEYS.enabled, on ? 'true' : 'false');
                        if (on) omtCardsStart();
                        else omtCardsStop();
                    } catch (_) {}
                }
                if (Object.prototype.hasOwnProperty.call(v, OMT_CARDS_KEYS.fixtureId)) {
                    try {
                        localStorage.setItem(OMT_CARDS_KEYS.fixtureId, String(v[OMT_CARDS_KEYS.fixtureId] || ''));
                    } catch (_) {}
                }
            }
        });
    }