-- Journeys: a person runs several plans at once. Each plan carries a name, the goals picked at the start,
-- its length (30, 60 or 90 days), its take length (60, 90 or 120 seconds), a focus for the AI and weeks
-- named by the AI. A plan is active or finished; plans archived in the one-plan era count as finished.
--
-- `plans` and `users` are changed column by column instead of being rebuilt: D1 enforces foreign keys,
-- and dropping a table that others reference deletes their rows (recordings, feedback) through ON DELETE
-- CASCADE. `plan_days` is rebuilt because its day range sits in its primary key; nothing references it.

DROP INDEX IF EXISTS plans_one_active_per_user;

ALTER TABLE plans RENAME COLUMN status TO legacy_status;
ALTER TABLE plans ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished'));
ALTER TABLE plans ADD COLUMN finished_at INTEGER;
UPDATE plans
SET status = 'finished',
  finished_at = COALESCE((SELECT MAX(d.completed_at) FROM plan_days d WHERE d.plan_id = plans.id), created_at)
WHERE legacy_status <> 'active';
ALTER TABLE plans DROP COLUMN legacy_status;

ALTER TABLE plans ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE plans ADD COLUMN goals TEXT NOT NULL DEFAULT '[]';
ALTER TABLE plans ADD COLUMN days INTEGER NOT NULL DEFAULT 30 CHECK (days IN (30, 60, 90));
ALTER TABLE plans ADD COLUMN take_seconds INTEGER NOT NULL DEFAULT 90 CHECK (take_seconds IN (60, 90, 120));
ALTER TABLE plans ADD COLUMN focus TEXT NOT NULL DEFAULT '';
-- Every plan before this migration was a 30-day plan with 90-second takes.
UPDATE plans SET name = '30-day journey' WHERE name = '';

CREATE INDEX IF NOT EXISTS plans_by_user_status ON plans(user_id, status, created_at);

-- Weeks are 7 days and the last week takes the remainder, so a 90-day journey has 12 weeks.
CREATE TABLE plan_days_next (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL CHECK (day_number BETWEEN 1 AND 90),
  week_number INTEGER NOT NULL CHECK (week_number BETWEEN 1 AND 12),
  week_title TEXT NOT NULL,
  title TEXT NOT NULL,
  goal TEXT NOT NULL,
  script TEXT,
  script_started_at INTEGER,
  completed_at INTEGER,
  completed_local_date TEXT,
  PRIMARY KEY (plan_id, day_number)
);

INSERT INTO plan_days_next(
  plan_id, day_number, week_number, week_title, title, goal,
  script, script_started_at, completed_at, completed_local_date
)
SELECT plan_id, day_number,
  MIN(4, (day_number - 1) / 7 + 1),
  CASE week_theme
    WHEN 'self' THEN 'Introduce yourself'
    WHEN 'story' THEN 'Tell a story'
    WHEN 'opinion' THEN 'Take a stand'
    ELSE 'Persuade and look back'
  END,
  title, goal, script, script_started_at, completed_at, completed_local_date
FROM plan_days;

DROP TABLE plan_days;
ALTER TABLE plan_days_next RENAME TO plan_days;

-- The reminder goes out at 8:00 PM unless the person picks another hour; existing choices are kept.
ALTER TABLE users RENAME COLUMN reminder_hour TO legacy_reminder_hour;
ALTER TABLE users ADD COLUMN reminder_hour INTEGER NOT NULL DEFAULT 20;
UPDATE users SET reminder_hour = legacy_reminder_hour;
ALTER TABLE users DROP COLUMN legacy_reminder_hour;

-- How the speaker rated a take: confidence 1 to 5, fluency and eye contact 1 to 3.
CREATE TABLE IF NOT EXISTS self_ratings (
  recording_id TEXT PRIMARY KEY REFERENCES recordings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  confidence INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 5),
  fluency INTEGER NOT NULL CHECK (fluency BETWEEN 1 AND 3),
  eye_contact INTEGER NOT NULL CHECK (eye_contact BETWEEN 1 AND 3),
  created_at INTEGER NOT NULL
);
