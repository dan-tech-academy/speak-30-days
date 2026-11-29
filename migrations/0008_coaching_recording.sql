-- Binds each AI analysis to the recording it was used on, so an interrupted first analysis can be retried
-- on that recording while further recordings still need Pro. Rows from before this column count as used.
ALTER TABLE coaching_usage ADD COLUMN recording_id TEXT;
CREATE INDEX IF NOT EXISTS coaching_usage_by_user_recording ON coaching_usage(user_id, recording_id);
