ALTER TABLE users ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN reminder_hour INTEGER NOT NULL DEFAULT 19;
ALTER TABLE users ADD COLUMN reminder_last_sent_date TEXT;
ALTER TABLE users ADD COLUMN reminder_token TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_reminder_token ON users(reminder_token);
