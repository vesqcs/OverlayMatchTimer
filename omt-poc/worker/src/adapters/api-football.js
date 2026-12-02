/**
 * API-Sports (API-Football) adapter — server-side only.
 */

/**
 * @param {any} raw
 * @returns {import('./source.js').NormalizedCardEvent[]}
 */
export function normalizeApiFootballEvents(raw) {
  const list = Array.isArray(raw?.response) ? raw.response : [];
  const out = [];
  for (const ev of list) {
    const detail = String(ev?.detail || ev?.comments || '').toLowerCase();
    const typeRaw = String(ev?.type || '').toLowerCase();
    let cardType = null;
    if (typeRaw === 'card' || detail.includes('card')) {
      if (detail.includes('red')) cardType = 'red';
      else if (detail.includes('yellow')) cardType = 'yellow';
    }
    if (!cardType) continue;

    const elapsed = Number(ev?.time?.elapsed);
    const extra = ev?.time?.extra;
    const extraNum = extra === null || extra === undefined ? null : Number(extra);

    const teamSide = String(ev?.team?.id || '');
    const homeId = ev?.fixture?.teams?.home?.id;
    const awayId = ev?.fixture?.teams?.away?.id;
    let team = 'home';
    if (ev?.team?.name) {
      if (homeId && String(ev.team.id) === String(homeId)) team = 'home';
      else if (awayId && String(ev.team.id) === String(awayId)) team = 'away';
      else team = String(ev.team.name).toLowerCase().includes('away') ? 'away' : 'home';
    }

    const player = ev?.player;
    let display = null;
    if (player && typeof player === 'object') {
      if (player.name) display = String(player.name);
      else if (player.firstname || player.lastname) {
        display = [player.firstname, player.lastname].filter(Boolean).join(' ').trim() || null;
      }
    }

    if (!Number.isFinite(elapsed)) continue;
    out.push({
      type: cardType,
      minute: elapsed,
      extra: Number.isFinite(extraNum) ? extraNum : null,
      team,
      player: display,
      playerLastName: display ? display.split(/\s+/).pop() : null,
    });
  }
  return out;
}

/**
 * @param {number} fixtureId
 * @param {string} apiKey
 * @param {typeof fetch} fetchFn
 */
export async function fetchApiFootballCardEvents(fixtureId, apiKey, fetchFn = fetch) {
  const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${fixtureId}`;
  const res = await fetchFn(url, {
    headers: {
      'x-apisports-key': apiKey,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`api_football_http_${res.status}:${text.slice(0, 120)}`);
  }
  const json = await res.json();
  return normalizeApiFootballEvents(json);
}