-- Match-key aliases (e.g. secondary Xeatre src on same match)
CREATE TABLE IF NOT EXISTS key_alias (
  alias_key TEXT PRIMARY KEY NOT NULL,
  target_key TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS key_alias_target_idx ON key_alias (target_key);