/* Yellow card chips beside match clock (POC). */
    const _omtCardChipNodes = [];

    function omtCardsEnsureLanes() {
        const wrap = typeof q === 'function' ? q('match-timer-wrap') : null;
        if (!wrap) return null;
        let homeLane = wrap.querySelector('.omt-card-lane-home');
        let awayLane = wrap.querySelector('.omt-card-lane-away');
        if (!homeLane) {
            homeLane = document.createElement('div');
            homeLane.className = 'omt-card-lane omt-card-lane-home';
            wrap.insertBefore(homeLane, wrap.firstChild);
        }
        if (!awayLane) {
            awayLane = document.createElement('div');
            awayLane.className = 'omt-card-lane omt-card-lane-away';
            wrap.appendChild(awayLane);
        }
        return { homeLane: homeLane, awayLane: awayLane };
    }

    function omtCardsShowChip(ev) {
        const lanes = omtCardsEnsureLanes();
        if (!lanes) return;
        const lane = ev.team === 'away' ? lanes.awayLane : lanes.homeLane;
        const chip = document.createElement('span');
        chip.className = 'omt-y-card-chip' + (ev.type === 'red' ? ' is-red' : '');
        const label = typeof omtCardsDisplayMinute === 'function' ? omtCardsDisplayMinute(ev) : String(ev.minute);
        const who = ev.playerLastName || ev.player || '';
        chip.textContent = who ? label + ' ' + who : label;
        chip.title = (ev.type === 'red' ? 'Red card' : 'Yellow card') + (who ? ' — ' + who : '');
        lane.appendChild(chip);
        _omtCardChipNodes.push(chip);
        setTimeout(() => {
            chip.classList.add('is-visible');
        }, 30);
    }

    function omtCardsClearChips() {
        _omtCardChipNodes.forEach((n) => {
            try {
                n.remove();
            } catch (_) {}
        });
        _omtCardChipNodes.length = 0;
    }

    function omtCardsRefreshOverlay() {
        omtCardsClearChips();
    }