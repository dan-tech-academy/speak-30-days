/* Dev-only seed for local D1 and R2 recorder testing. */
INSERT INTO users(
  id, email, ui_locale, timezone, tier, storage_quota_bytes, storage_used_bytes, created_at
) VALUES(
  'dev-user', 'dev@speak30.test', 'vi', 'Asia/Ho_Chi_Minh', 'free', 1073741824, 0, unixepoch() * 1000
)
ON CONFLICT(id) DO UPDATE SET email = excluded.email, ui_locale = excluded.ui_locale,
  timezone = excluded.timezone, storage_quota_bytes = excluded.storage_quota_bytes;

INSERT INTO personas(user_id, raw_text, profile_json, updated_at) VALUES(
  'dev-user',
  'Dev-only persona for local recorder testing. Mai is a teacher who helps learners speak with confidence.',
  '{"display_name":"Mai","detected_language":"vi","profession":"Teacher","current_work":"Helps learners speak with confidence","expertise":["Teaching","Communication"],"goals":["Speak naturally on camera"],"audience":"Language learners","stories":["Her first time teaching a class"],"opinions":["Consistent practice is more useful than waiting for confidence"],"interests":["Education"],"communication_style":"Warm and direct","speaking_improvements":["Pacing","Eye contact"]}',
  unixepoch() * 1000
)
ON CONFLICT(user_id) DO UPDATE SET raw_text = excluded.raw_text,
  profile_json = excluded.profile_json, updated_at = excluded.updated_at;

UPDATE plans SET status = 'archived' WHERE user_id = 'dev-user' AND status = 'active';
INSERT INTO plans(id, user_id, language, start_date, status, created_at)
VALUES('dev-plan', 'dev-user', 'vi', date('now'), 'active', unixepoch() * 1000)
ON CONFLICT(id) DO UPDATE SET status = 'active', start_date = excluded.start_date;

WITH RECURSIVE days(number) AS (
  SELECT 1 UNION ALL SELECT number + 1 FROM days WHERE number < 30
)
INSERT INTO plan_days(plan_id, day_number, week_theme, title, goal, script, completed_at, completed_local_date)
SELECT
  'dev-plan',
  number,
  CASE WHEN number <= 7 THEN 'self' WHEN number <= 14 THEN 'story' WHEN number <= 21 THEN 'opinion' ELSE 'persuade' END,
  CASE number
    WHEN 1 THEN 'Why I teach'
    WHEN 30 THEN 'My practice reflection'
    ELSE 'A thought worth sharing ' || number
  END,
  'Speak clearly and connect one specific idea to your audience.',
  'Hello, I am practising speaking clearly. Today I want to share one idea that matters to me. I believe small steps create meaningful progress. When we practise with patience, we become more confident and more useful to the people around us. Thank you for listening.',
  NULL,
  NULL
FROM days
WHERE 1
ON CONFLICT(plan_id, day_number) DO UPDATE SET title = excluded.title, goal = excluded.goal,
  script = excluded.script, completed_at = NULL, completed_local_date = NULL;
