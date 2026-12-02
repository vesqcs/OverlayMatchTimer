/**
 * Normalise football team names for API-Football fixture lookup (accents, case, punctuation).
 */

export function normalizeTeamName(name) {
  let s = String(name || '').trim().toLowerCase();
  if (!s) return '';
  try {
    s = s.normalize('NFD').replace(/\p{M}/gu, '');
  } catch (_) {
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  s = s.replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s;
}

const STOP_WORDS = new Set(['fc', 'cf', 'sc', 'ac', 'cd', 'de', 'the', 'club']);

function coreTokens(name) {
  return normalizeTeamName(name)
    .split(' ')
    .filter((w) => w && !STOP_WORDS.has(w));
}

function tokenFit(a, b) {
  const A = coreTokens(a);
  const B = coreTokens(b);
  if (!A.length || !B.length) return false;
  const setB = new Set(B);
  let hit = 0;
  for (const t of A) if (setB.has(t)) hit += 1;
  const need = Math.min(A.length, B.length);
  return hit >= need || (need > 1 && hit >= need - 1);
}

export function teamsMatchScore(homeA, awayA, homeB, awayB) {
  const h1 = normalizeTeamName(homeA);
  const a1 = normalizeTeamName(awayA);
  const h2 = normalizeTeamName(homeB);
  const a2 = normalizeTeamName(awayB);
  if (!h1 || !a1 || !h2 || !a2) return 0;
  const direct = h1 === h2 && a1 === a2 ? 100 : 0;
  const swapped = h1 === a2 && a1 === h2 ? 90 : 0;
  const partial = tokenFit(homeA, homeB) && tokenFit(awayA, awayB) ? 70 : 0;
  return Math.max(direct, swapped, partial);
}

/**
 * Pick best fixture from API-Football fixtures?date= response.
 * @param {Array<{ fixture: { id: number }, teams: { home: { name }, away: { name } } }>} list
 */
export function pickFixtureByTeams(list, home, away) {
  let best = null;
  let bestScore = 0;
  for (const row of list || []) {
    const h = row?.teams?.home?.name;
    const a = row?.teams?.away?.name;
    const score = teamsMatchScore(home, away, h, a);
    if (score > bestScore) {
      bestScore = score;
      best = row;
    }
  }
  if (bestScore < 70) return null;
  return best?.fixture?.id ?? null;
}

export function dateUtcFromKickoffMs(kickoffMs) {
  if (kickoffMs == null || !Number.isFinite(Number(kickoffMs))) return null;
  return new Date(Number(kickoffMs)).toISOString().slice(0, 10);
}