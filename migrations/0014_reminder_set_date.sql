-- The local date the person last turned the email reminder on or changed its time; NULL when they never have. The
-- reminder stops after seven days in a row without a recorded day (lib/reminders.ts), and this date starts them again.
ALTER TABLE users ADD COLUMN reminder_set_date TEXT;
