import { corsPreflight, jsonResponse } from './cors.js';
import { validateMatchKey, parseJsonBody, validateFixtureId } from './validate.js';
import { checkRateLimit, clientKeyFromRequest } from './rate-limit.js';
import { getKickoff, putKickoff } from './kickoff.js';
import { getFixtureCards, getFixtureCardsResolved } from './cards-proxy.js';
import { normalizeApiFootballEvents } from './adapters/api-football.js';

export default {
  async fetch(request, env, ctx) {
    const preflight = corsPreflight(request);
    if (preflight) return preflight;

    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/v1/')) {
      return jsonResponse(request, { error: 'not_found' }, 404);
    }

    const rl = await checkRateLimit(env.DB, clientKeyFromRequest(request), env.RATE_LIMIT_PER_MINUTE);
    if (!rl.ok) {
      return jsonResponse(request, { error: 'rate_limited' }, 429, { 'Retry-After': String(rl.retryAfter) });
    }

    if (url.pathname === '/api/v1/health' && request.method === 'GET') {
      return jsonResponse(request, { ok: true, service: 'omt-poc-worker' });
    }

    const kickoffMatch = url.pathname.match(/^\/api\/v1\/kickoff\/([^/]+)$/);
    if (kickoffMatch) {
      const keyCheck = validateMatchKey(decodeURIComponent(kickoffMatch[1]));
      if (!keyCheck.ok) return jsonResponse(request, { error: keyCheck.error }, 400);

      if (request.method === 'GET') {
        const row = await getKickoff(env.DB, keyCheck.key);
        return jsonResponse(request, { row: row || null });
      }

      if (request.method === 'PUT') {
        const parsed = await parseJsonBody(request);
        if (!parsed.ok) return jsonResponse(request, { error: parsed.error, fields: parsed.fields }, 400);
        const result = await putKickoff(env.DB, keyCheck.key, parsed.data);
        return jsonResponse(request, result);
      }

      return jsonResponse(request, { error: 'method_not_allowed' }, 405);
    }

    const eventsMatch = url.pathname.match(/^\/api\/v1\/fixtures\/(\d+)\/cards$/);
    if (eventsMatch && request.method === 'GET') {
      const fx = validateFixtureId(eventsMatch[1]);
      if (!fx.ok) return jsonResponse(request, { error: fx.error }, 400);
      try {
        const result = await getFixtureCards(env, fx.id);
        return jsonResponse(request, {
          fixtureId: fx.id,
          events: result.events,
          cached: result.cached,
          ttlSec: result.ttlSec,
          error: result.error || undefined,
        });
      } catch (err) {
        return jsonResponse(request, { error: 'upstream_failed', message: String(err.message || err) }, 502);
      }
    }

    if (url.pathname === '/api/v1/fixtures/cards' && request.method === 'GET') {
      const fixtureId = url.searchParams.get('fixtureId');
      const home = url.searchParams.get('home');
      const away = url.searchParams.get('away');
      const kickoffMs = url.searchParams.get('kickoffMs');
      const dateUtc = url.searchParams.get('date');
      try {
        const result = await getFixtureCardsResolved(env, {
          fixtureId,
          home,
          away,
          kickoffMs: kickoffMs != null ? Number(kickoffMs) : null,
          dateUtc,
        });
        return jsonResponse(request, {
          fixtureId: result.fixtureId || result.resolve?.fixtureId,
          events: result.events,
          cached: result.cached,
          ttlSec: result.ttlSec,
          resolve: result.resolve,
          error: result.error,
        });
      } catch (err) {
        return jsonResponse(request, { error: 'upstream_failed', message: String(err.message || err) }, 502);
      }
    }

    return jsonResponse(request, { error: 'not_found' }, 404);
  },
};

export { normalizeApiFootballEvents, putKickoff, getKickoff, getFixtureCards };