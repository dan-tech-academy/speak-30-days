-- The key a browser sends with a journey request. Reloading or going back while the AI writes the
-- journey sends the same key again, and the journey already written is returned instead of a second one.
ALTER TABLE plans ADD COLUMN request_id TEXT;

CREATE UNIQUE INDEX plans_user_request ON plans(user_id, request_id) WHERE request_id IS NOT NULL;
