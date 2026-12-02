import { validateMatchKey } from './validate.js';

export async function getAliasRow(db, aliasKey) {
  return db.prepare('SELECT alias_key, target_key, updated_at FROM key_alias WHERE alias_key = ?').bind(aliasKey).first();
}

/**
 * One hop: alias_key -> target_key, else identity.
 */
export async function resolveStorageKey(db, requestedKey) {
  const row = await getAliasRow(db, requestedKey);
  if (row && row.target_key) {
    return {
      requestedKey,
      storageKey: row.target_key,
      aliased: true,
      alias: row,
    };
  }
  return { requestedKey, storageKey: requestedKey, aliased: false, alias: null };
}

export async function putAlias(db, aliasKey, targetKey) {
  const a = validateMatchKey(aliasKey);
  const t = validateMatchKey(targetKey);
  if (!a.ok) return { ok: false, error: a.error };
  if (!t.ok) return { ok: false, error: t.error };
  if (a.key === t.key) return { ok: false, error: 'self_alias' };

  const reverse = await getAliasRow(db, t.key);
  if (reverse && reverse.target_key === a.key) {
    return { ok: false, error: 'cycle' };
  }

  const updatedAt = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO key_alias (alias_key, target_key, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(alias_key) DO UPDATE SET target_key = excluded.target_key, updated_at = excluded.updated_at`
    )
    .bind(a.key, t.key, updatedAt)
    .run();

  const row = await getAliasRow(db, a.key);
  return { ok: true, row };
}

export async function deleteAlias(db, aliasKey) {
  const a = validateMatchKey(aliasKey);
  if (!a.ok) return { ok: false, error: a.error };
  await db.prepare('DELETE FROM key_alias WHERE alias_key = ?').bind(a.key).run();
  return { ok: true };
}