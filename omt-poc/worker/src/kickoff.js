import { sanitizeKickoffRow } from './validate.js';
import { resolveStorageKey } from './alias.js';

export async function getKickoff(db, matchKey) {
  return db.prepare('SELECT * FROM kickoff_sync WHERE match_key = ?').bind(matchKey).first();
}

export async function getKickoffResolved(db, requestedKey) {
  const resolved = await resolveStorageKey(db, requestedKey);
  const row = await getKickoff(db, resolved.storageKey);
  return { resolved, row: row || null };
}

export async function putKickoff(db, matchKey, body) {
  const incoming = sanitizeKickoffRow(body, matchKey);
  const existing = await getKickoff(db, matchKey);
  if (existing) {
    const existingTs = Date.parse(existing.updated_at) || 0;
    const incomingTs = Date.parse(incoming.updated_at) || 0;
    if (incomingTs < existingTs) {
      return { ok: true, row: existing, stale: true };
    }
  }

  await db
    .prepare(
      `INSERT INTO kickoff_sync (
        match_key, kickoff1, kickoff2, kickoff_c1, kickoff_c2,
        custom_min_c1, custom_min_c2, half, offset_val, updated_at, client_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(match_key) DO UPDATE SET
        kickoff1=excluded.kickoff1,
        kickoff2=excluded.kickoff2,
        kickoff_c1=excluded.kickoff_c1,
        kickoff_c2=excluded.kickoff_c2,
        custom_min_c1=excluded.custom_min_c1,
        custom_min_c2=excluded.custom_min_c2,
        half=excluded.half,
        offset_val=excluded.offset_val,
        updated_at=excluded.updated_at,
        client_id=excluded.client_id
      WHERE excluded.updated_at >= kickoff_sync.updated_at`
    )
    .bind(
      incoming.match_key,
      incoming.kickoff1 ?? null,
      incoming.kickoff2 ?? null,
      incoming.kickoff_c1 ?? null,
      incoming.kickoff_c2 ?? null,
      incoming.custom_min_c1 ?? null,
      incoming.custom_min_c2 ?? null,
      incoming.half ?? null,
      incoming.offset_val ?? null,
      incoming.updated_at,
      incoming.client_id ?? null
    )
    .run();

  const row = await getKickoff(db, matchKey);
  return { ok: true, row, stale: false };
}

export async function putKickoffResolved(db, requestedKey, body) {
  const resolved = await resolveStorageKey(db, requestedKey);
  const result = await putKickoff(db, resolved.storageKey, body);
  return Object.assign({}, result, { resolved });
}