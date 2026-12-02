import { normalizeTeamName, pickFixtureByTeams, dateUtcFromKickoffMs } from '../team-match.js';

const dateListCache = new Map();
const resolveCache = new Map();

const DATE_LIST_TTL_MS = 6 * 60 * 60 * 1000;
const RESOLVE_TTL_MS = 12 * 60 * 60 * 1000;

export function _clearFixtureResolveCache() {
  dateListCache.clear();
  resolveCache.clear();
}

async function fetchFixturesForDate(date, apiKey, fetchFn) {
  const cacheKey = `date:${date}`;
  const now = Date.now();
  const cached = dateListCache.get(cacheKey);
  if (cached && now - cached.ts < DATE_LIST_TTL_MS) return cached.list;

  const url = `https://v3.football.api-sports.io/fixtures?date=${encodeURIComponent(date)}`;
  const res = await fetchFn(url, {
    headers: { 'x-apisports-key': apiKey, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`fixtures_date_http_${res.status}`);
  }
  const json = await res.json();
  const list = Array.isArray(json?.response) ? json.response : [];
  dateListCache.set(cacheKey, { ts: now, list });
  return list;
}

/**
 * Resolve API-Football fixture id from team names + date (one fixtures?date= call per date, cached).
 */
export async function resolveFixtureId(env, { home, away, kickoffMs, dateUtc }, fetchFn = fetch) {
  const apiKey = env.API_FOOTBALL_KEY;
  if (!apiKey) return { fixtureId: null, error: 'missing_api_key' };

  const date = dateUtc || dateUtcFromKickoffMs(kickoffMs);
  if (!date || !home || !away) return { fixtureId: null, error: 'missing_teams_or_date' };

  const resolveKey = `${normalizeTeamName(home)}|${normalizeTeamName(away)}|${date}`;
  const now = Date.now();
  const hit = resolveCache.get(resolveKey);
  if (hit && now - hit.ts < RESOLVE_TTL_MS) {
    return { fixtureId: hit.fixtureId, cached: true, dateUsed: date };
  }

  const list = await fetchFixturesForDate(date, apiKey, fetchFn);
  const fixtureId = pickFixtureByTeams(list, home, away);
  resolveCache.set(resolveKey, { ts: now, fixtureId });
  return { fixtureId, cached: false, dateUsed: date };
}