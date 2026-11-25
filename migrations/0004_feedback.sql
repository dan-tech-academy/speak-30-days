ALTER TABLE recordings ADD COLUMN analysis_r2_key TEXT;
ALTER TABLE recordings ADD COLUMN analysis_size_bytes INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS recording_feedback (
  recording_id TEXT PRIMARY KEY REFERENCES recordings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('processing', 'ready', 'failed')),
  ui_locale TEXT NOT NULL,
  transcript_json TEXT,
  metrics_json TEXT,
  feedback_json TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS recording_feedback_by_user ON recording_feedback(user_id, created_at);
