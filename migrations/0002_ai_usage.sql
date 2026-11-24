CREATE TABLE ai_usage (
  user_id TEXT,
  day TEXT,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id, day)
);
