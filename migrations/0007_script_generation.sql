-- Marks a day whose script is being written so concurrent requests (page load and prefetch) wait instead of paying twice.
ALTER TABLE plan_days ADD COLUMN script_started_at INTEGER;
