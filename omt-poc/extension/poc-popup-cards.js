/* POC popup wiring for yellow-card section (loaded after popup.js). */
(function () {
  'use strict';
  const CARDS = typeof OMT_CARDS_FEATURE_ENABLED !== 'undefined' && OMT_CARDS_FEATURE_ENABLED;
  if (!CARDS) return;

  const KEYS = {
    enabled: 'omtCardsEnabled',
    fixtureId: 'omtCardsFixtureId'
  };

  function insertCardsSection(done) {
    if (document.getElementById('omt-cards-details')) {
      done();
      return;
    }
    fetch(chrome.runtime.getURL('popup-cards-section.html'))
      .then((r) => r.text())
      .then((html) => {
        const foot = document.querySelector('.omt-cust-actions--foot');
        const pane = document.querySelector('.omt-pane[data-pane="customize"]');
        if (pane && foot) {
          const wrap = document.createElement('div');
          wrap.innerHTML = html.trim();
          while (wrap.firstChild) pane.insertBefore(wrap.firstChild, foot);
        }
        done();
      })
      .catch(() => done());
  }

  function wireCardsUi() {
    const enable = document.getElementById('omt-cards-enable');
    const fixture = document.getElementById('omt-cards-fixture-id');
    const status = document.getElementById('omt-cards-status');
    if (!enable || !fixture) return;

    function setStatus(text) {
      if (status) status.textContent = text || '';
    }

    function persist(extra) {
      const payload = Object.assign(
        {
          [KEYS.enabled]: !!enable.checked,
          [KEYS.fixtureId]: String(fixture.value || '').trim()
        },
        extra || {}
      );
      chrome.storage.local.set(payload);
    }

    enable.addEventListener('change', () => {
      if (enable.checked && !String(fixture.value || '').trim()) {
        setStatus('No manual fixture id: will use team names from Examino page metadata when available.');
      }
      persist();
      setStatus(enable.checked ? 'Cards on — overlay will show events at match minute.' : 'Cards off.');
    });

    fixture.addEventListener('change', () => {
      persist();
      if (enable.checked) setStatus('Fixture id saved.');
    });

    chrome.storage.local.get({ [KEYS.enabled]: false, [KEYS.fixtureId]: '' }, (r) => {
      enable.checked = !!r[KEYS.enabled];
      fixture.value = r[KEYS.fixtureId] || '';
    });
  }

  insertCardsSection(wireCardsUi);
})();