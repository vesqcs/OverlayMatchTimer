const MATCH_KEY_RE = /^[a-z0-9][a-z0-9:_\-.]{0,199}$/i;
const MAX_BODY_BYTES = 4096;

export const KICKOFF_FIELDS = new Set([
  'match_key',
  'kickoff1',
  'kickoff2',
  'kickoff_c1',
  'kickoff_c2',
  'custom_min_c1',
  'custom_min_c2',
  'half',
  'offset_val',
  'updated_at',
  'client_id',
]);

export function validateMatchKey(matchKey) {
  const k = String(matchKey || '').trim();
  if (!k || k.length > 200 || !MATCH_KEY_RE.test(k)) {
    return { ok: false, error: 'invalid_match_key' };
  }
  return { ok: true, key: k };
}

export function parseJsonBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY_BYTES) {
    return { ok: false, error: 'body_too_large' };
  }
  return request.text().then((text) => {
    if (text.length > MAX_BODY_BYTES) return { ok: false, error: 'body_too_large' };
    try {
      const data = JSON.parse(text || '{}');
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return { ok: false, error: 'invalid_json' };
      }
      const unknown = Object.keys(data).filter((f) => !KICKOFF_FIELDS.has(f));
      if (unknown.length) return { ok: false, error: 'unknown_fields', fields: unknown };
      return { ok: true, data };
    } catch {
      return { ok: false, error: 'invalid_json' };
    }
  });
}

export function sanitizeKickoffRow(data, matchKey) {
  const row = { match_key: matchKey };
  const numOrNull = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
  for (const f of [
    'kickoff1',
    'kickoff2',
    'kickoff_c1',
    'kickoff_c2',
    'offset_val',
  ]) {
    if (Object.prototype.hasOwnProperty.call(data, f)) {
      const n = numOrNull(data[f]);
      row[f] = n !== null && Number.isFinite(n) ? n : null;
    }
  }
  for (const f of ['custom_min_c1', 'custom_min_c2', 'half', 'client_id']) {
    if (Object.prototype.hasOwnProperty.call(data, f)) {
      const s = data[f];
      row[f] = s == null || s === '' ? null : String(s).slice(0, 64);
    }
  }
  const updatedAt = data.updated_at ? String(data.updated_at) : new Date().toISOString();
  row.updated_at = updatedAt.slice(0, 40);
  return row;
}

const ALIAS_BODY_FIELDS = new Set(['target_key']);

export async function parseAliasBody(request) {
  const len = Number(request.headers.get('Content-Length') || 0);
  if (len > MAX_BODY_BYTES) return { ok: false, error: 'body_too_large' };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { ok: false, error: 'body_too_large' };
  try {
    const data = JSON.parse(text || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'invalid_json' };
    const unknown = Object.keys(data).filter((f) => !ALIAS_BODY_FIELDS.has(f));
    if (unknown.length) return { ok: false, error: 'unknown_fields', fields: unknown };
    if (!data.target_key) return { ok: false, error: 'missing_target_key' };
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
}

export function validateFixtureId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1 || n > 999999999) {
    return { ok: false, error: 'invalid_fixture_id' };
  }
  return { ok: true, id: n };
}