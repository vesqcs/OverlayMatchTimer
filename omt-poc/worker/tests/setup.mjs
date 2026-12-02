import { env } from 'cloudflare:test';

const statements = [
  `CREATE TABLE IF NOT EXISTS kickoff_sync (
    match_key TEXT PRIMARY KEY NOT NULL,
    kickoff1 REAL,
    kickoff2 REAL,
    kickoff_c1 REAL,
    kickoff_c2 REAL,
    custom_min_c1 TEXT,
    custom_min_c2 TEXT,
    half TEXT,
    offset_val REAL,
    updated_at TEXT NOT NULL,
    client_id TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS kickoff_sync_updated_at_idx ON kickoff_sync (updated_at DESC)`,
  `CREATE TABLE IF NOT EXISTS rate_limit (
    bucket_key TEXT PRIMARY KEY NOT NULL,
    window_start INTEGER NOT NULL,
    hit_count INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS key_alias (
    alias_key TEXT PRIMARY KEY NOT NULL,
    target_key TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS key_alias_target_idx ON key_alias (target_key)`,
];

for (const stmt of statements) {
  await env.DB.prepare(stmt).run();
}