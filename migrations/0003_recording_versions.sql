CREATE TABLE IF NOT EXISTS recording_versions (
  id TEXT PRIMARY KEY,
  recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('cleaned')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'processing', 'ready', 'failed')),
  options_json TEXT NOT NULL,
  r2_key TEXT,
  mime_type TEXT,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  edit_json TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS recording_versions_one_per_kind ON recording_versions(recording_id, kind);
CREATE TABLE IF NOT EXISTS media_usage (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  jobs INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
