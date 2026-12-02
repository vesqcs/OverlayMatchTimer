import { fetchApiFootballCardEvents } from './adapters/api-football.js';
import { resolveFixtureId } from './adapters/fixture-resolve.js';

const memoryCache = new Map();

export async function getFixtureCards(env, fixtureId, { fetchFn, bypassCache } = {}) {
  const ttl = Math.max(60, Math.min(180, Number(env.EVENTS_CACHE_TTL_SEC) || 90));
  const cacheKey = `fixture:${fixtureId}`;
  const now = Date.now();
  const cached = memoryCache.get(cacheKey);
  if (!bypassCache && cached && now - cached.ts < ttl * 1000) {
    return { events: cached.events, cached: true, ttlSec: ttl, fixtureId };
  }

  const apiKey = env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return { events: [], error: 'missing_api_key', cached: false };
  }

  const events = await fetchApiFootballCardEvents(fixtureId, apiKey, fetchFn);
  const yellowRed = events.filter((e) => e.type === 'yellow' || e.type === 'red');
  memoryCache.set(cacheKey, { ts: now, events: yellowRed });
  return { events: yellowRed, cached: false, ttlSec: ttl, fixtureId };
}

/**
 * Manual fixture id wins; otherwise resolve via teams + date (one fixtures?date= per day, cached).
 */
export async function getFixtureCardsResolved(env, opts, options = {}) {
  const { fixtureId, home, away, kickoffMs, dateUtc } = opts || {};
  const fetchFn = options.fetchFn || fetch;

  if (fixtureId != null && String(fixtureId).trim() !== '') {
    const id = Number(fixtureId);
    if (Number.isInteger(id) && id > 0) {
      const cards = await getFixtureCards(env, id, options);
      return { ...cards, resolve: { mode: 'manual', fixtureId: id } };
    }
  }

  const resolved = await resolveFixtureId(env, { home, away, kickoffMs, dateUtc }, fetchFn);
  if (!resolved.fixtureId) {
    return {
      events: [],
      error: resolved.error || 'fixture_not_found',
      resolve: { mode: 'teams_date', ...resolved },
    };
  }

  const cards = await getFixtureCards(env, resolved.fixtureId, options);
  return {
    ...cards,
    resolve: { mode: 'teams_date', fixtureId: resolved.fixtureId, dateUsed: resolved.dateUsed, cached: resolved.cached },
  };
}

export function _clearCardCache() {
  memoryCache.clear();
}