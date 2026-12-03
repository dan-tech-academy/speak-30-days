-- The script a take was recorded with, kept once its day's script changes. NULL means the take was recorded
-- with its day's current script: every write that replaces a day's script first copies the current text into
-- that day's takes whose script is still NULL, in the same batch (keepTakeScripts in lib/day-script.ts), so a
-- take's feedback always scores it against the text it was read from. No backfill: every take recorded before
-- this column existed was recorded with its day's current script, since a script could not change after takes.
ALTER TABLE recordings ADD COLUMN script TEXT;
