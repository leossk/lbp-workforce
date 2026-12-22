-- คำขอเข้าใช้งาน: พนักงานใหม่ (new) และเครื่องใหม่ / ลืม PIN (device) รอผู้จัดการอนุมัติ
CREATE TABLE IF NOT EXISTS access_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  role TEXT,
  position TEXT,
  method TEXT NOT NULL,
  secret TEXT,
  device_label TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  decided_by INTEGER, decided_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_access_status ON access_requests(status);
-- พนักงานที่ลาออก: ประวัติเดิมเก็บครบ บัญชีเข้าไม่ได้
CREATE TABLE IF NOT EXISTS departures (
  employee_id INTEGER PRIMARY KEY,
  last_day TEXT NOT NULL,
  by_id INTEGER, at INTEGER NOT NULL
);
