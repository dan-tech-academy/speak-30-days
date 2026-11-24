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
    WHEN 1 THEN 'Vì sao tôi chọn dạy học'
    WHEN 2 THEN 'Buổi dạy đầu tiên'
    WHEN 30 THEN 'My practice reflection'
    ELSE 'A thought worth sharing ' || number
  END,
  'Speak clearly and connect one specific idea to your audience.',
  CASE number
    WHEN 1 THEN 'Xin chào, tôi là Mai. Tôi muốn kể một chút về công việc dạy học và lý do tôi vẫn chọn đồng hành cùng người học mỗi ngày. Với tôi, một lớp học tốt không chỉ là nơi ghi nhớ kiến thức. Đó là nơi mọi người có thể đặt câu hỏi, thử một cách diễn đạt mới và nhận ra mình đang tiến bộ. Tôi nhớ những buổi đầu đứng trước lớp, khi tôi chuẩn bị rất kỹ nhưng vẫn hồi hộp. Có lúc tôi nói nhanh, lo rằng mình sẽ quên ý, rồi lại tự trách vì chưa làm mọi thứ hoàn hảo. Dần dần, tôi hiểu rằng sự tự tin không xuất hiện trước khi bắt đầu; nó được xây từ những lần mình quay lại, lắng nghe và thử thêm một lần nữa. Trong lớp, tôi thích nhìn thấy một học viên vốn ngại phát biểu cuối cùng cũng giơ tay chia sẻ suy nghĩ. Khoảnh khắc ấy nhắc tôi rằng tiến bộ thường nhỏ, nhưng rất thật. Tôi muốn tạo ra một môi trường ấm áp, nơi ai cũng có thời gian để luyện tập theo nhịp độ của mình. Đó là lý do tôi tiếp tục dạy, và cũng là lý do tôi muốn mỗi ngày đều học thêm điều gì đó mới.'
    WHEN 2 THEN 'Ngày hôm nay, tôi muốn kể về một buổi dạy đầu tiên mà đến giờ tôi vẫn nhớ. Trước giờ học, tôi đến sớm, kiểm tra bảng, xếp tài liệu và đọc lại kế hoạch nhiều lần. Mọi thứ trông có vẻ ổn, nhưng khi học viên bước vào, tim tôi đập nhanh hơn. Tôi bắt đầu bài giảng bằng một câu hỏi đơn giản, rồi vì lo lắng nên nói quá nhanh. Vài gương mặt im lặng khiến tôi nghĩ rằng mọi người không hiểu, dù thật ra họ chỉ đang chờ đến lượt mình nói. Sau đó, một học viên nhẹ nhàng hỏi lại một từ tôi vừa dùng. Câu hỏi ấy giúp tôi dừng lại, hít thở và nhìn quanh. Tôi nhận ra mình cần lắng nghe nhiều hơn thay vì cố trình bày thật hoàn hảo. Tôi viết từ đó lên bảng, đưa một ví dụ gần gũi, rồi mời cả lớp thử nói thành câu của riêng họ. Không khí thay đổi rõ rệt. Một vài người bắt đầu chia sẻ, người khác mỉm cười và bổ sung ý kiến. Buổi học vẫn còn những chỗ lúng túng, nhưng khi ra về tôi cảm thấy nhẹ nhõm. Tôi đã học được rằng một câu hỏi không phải dấu hiệu của thất bại; đôi khi nó là lời mời để kết nối.'
    ELSE 'Hello, I am practising speaking clearly. Today I want to share one idea that matters to me. I believe small steps create meaningful progress. When we practise with patience, we become more confident and more useful to the people around us. Thank you for listening.'
  END,
  NULL,
  NULL
FROM days
WHERE 1
ON CONFLICT(plan_id, day_number) DO UPDATE SET title = excluded.title, goal = excluded.goal,
  script = excluded.script, completed_at = NULL, completed_local_date = NULL;
