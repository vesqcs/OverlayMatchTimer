#!/usr/bin/env node
/**
 * One-shot probe for API-Football fixture events (yellow/red cards).
 * Usage: API_FOOTBALL_KEY=your_key node scripts/probe-events.mjs 123456
 * Prints only card-related fields (no full raw dump).
 */
const fixtureId = process.argv[2];
if (!fixtureId) {
  console.error('Usage: API_FOOTBALL_KEY=... node scripts/probe-events.mjs <fixtureId>');
  process.exit(1);
}
const key = process.env.API_FOOTBALL_KEY;
if (!key) {
  console.error('Missing API_FOOTBALL_KEY env var.');
  process.exit(1);
}

const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${encodeURIComponent(fixtureId)}`;
const res = await fetch(url, {
  headers: { 'x-apisports-key': key, Accept: 'application/json' },
});
if (!res.ok) {
  console.error('HTTP', res.status, await res.text());
  process.exit(1);
}
const json = await res.json();
const cards = (json.response || []).filter((ev) => {
  const t = String(ev.type || '').toLowerCase();
  const d = String(ev.detail || '').toLowerCase();
  return t === 'card' || d.includes('card');
});

for (const ev of cards) {
  console.log(
    JSON.stringify({
      type: ev.type,
      detail: ev.detail,
      minute: ev.time?.elapsed,
      extra: ev.time?.extra,
      team: ev.team?.name,
      playerName: ev.player?.name ?? null,
      playerFirst: ev.player?.firstname ?? null,
      playerLast: ev.player?.lastname ?? null,
    })
  );
}