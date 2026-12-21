-- Web Push + กล่องแจ้งเตือนในแอป
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device TEXT,
  created_at INTEGER NOT NULL,
  last_ok INTEGER,
  fails INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_push_emp ON push_subscriptions(employee_id);

-- ทุกแจ้งเตือนเก็บไว้ในแอปด้วย (กรณีปิดการแจ้งเตือนหรือส่งไม่ถึง)
-- tag ใช้กันส่งซ้ำ เช่น เตือนลืมสแกนวันละครั้ง
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  url TEXT,
  tag TEXT,
  at INTEGER NOT NULL,
  read_at INTEGER,
  UNIQUE (employee_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_notif_emp ON notifications(employee_id, at);

-- งานตั้งเวลาที่ทำไปแล้วในแต่ละวัน
CREATE TABLE IF NOT EXISTS jobs (
  name TEXT NOT NULL,
  day TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (name, day)
);
