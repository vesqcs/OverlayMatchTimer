import { fetchApiFootballCardEvents } from './adapters/api-football.js';

const memoryCache = new Map();

export async function getFixtureCards(env, fixtureId, { fetchFn, bypassCache } = {}) {
  const ttl = Math.max(60, Math.min(180, Number(env.EVENTS_CACHE_TTL_SEC) || 90));
  const cacheKey = `fixture:${fixtureId}`;
  const now = Date.now();
  const cached = memoryCache.get(cacheKey);
  if (!bypassCache && cached && now - cached.ts < ttl * 1000) {
    return { events: cached.events, cached: true, ttlSec: ttl };
  }

  const apiKey = env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return { events: [], error: 'missing_api_key', cached: false };
  }

  const events = await fetchApiFootballCardEvents(fixtureId, apiKey, fetchFn);
  const yellowRed = events.filter((e) => e.type === 'yellow' || e.type === 'red');
  memoryCache.set(cacheKey, { ts: now, events: yellowRed });
  return { events: yellowRed, cached: false, ttlSec: ttl };
}

/** Test helper */
export function _clearCardCache() {
  memoryCache.clear();
}