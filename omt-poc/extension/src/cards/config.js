/* POC yellow-card alerts — popup + storage keys. */
    function omtCardsFeatureOn() {
        return (typeof OMT_CARDS_FEATURE_ENABLED !== 'undefined') && !!OMT_CARDS_FEATURE_ENABLED;
    }

    const OMT_CARDS_KEYS = {
        enabled: 'omtCardsEnabled',
        fixtureId: 'omtCardsFixtureId'
    };

    function omtCardsIsEnabled() {
        if (!omtCardsFeatureOn()) return false;
        try {
            return localStorage.getItem(OMT_CARDS_KEYS.enabled) === 'true';
        } catch (_) {
            return false;
        }
    }