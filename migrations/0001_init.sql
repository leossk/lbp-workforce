-- LBP Workforce schema (Cloudflare D1 / SQLite)
-- เวลาเก็บเป็น epoch milliseconds (UTC); day เก็บเป็น YYYY-MM-DD ตามเวลาไทย

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('office','driver','sales','manager')),
  position TEXT,
  phone TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  invite_code TEXT UNIQUE,
  invite_expires INTEGER,
  created_at INTEGER NOT NULL
);

-- passkey (Face ID / ลายนิ้วมือ) — 1 คน 1 เครื่อง: ลงทะเบียนใหม่จะยกเลิกของเดิม
CREATE TABLE IF NOT EXISTS credentials (
  id TEXT PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  device_label TEXT,
  created_at INTEGER NOT NULL,
  last_used INTEGER,
  revoked INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_cred_emp ON credentials(employee_id);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  employee_id INTEGER NOT NULL,
  credential_id TEXT NOT NULL,
  expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  employee_id INTEGER,
  purpose TEXT NOT NULL,
  data TEXT,
  expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS punches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('in','brk','back','out')),
  at INTEGER NOT NULL,
  lat REAL, lng REAL, acc REAL,
  dist_m REAL,
  in_zone INTEGER,
  credential_id TEXT,
  selfie_key TEXT,
  UNIQUE (employee_id, day, kind)
);
CREATE INDEX IF NOT EXISTS idx_punch_day ON punches(day);

-- ใบงานพนักงานขับรถ
CREATE TABLE IF NOT EXISTS stops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  seq INTEGER NOT NULL,
  name TEXT NOT NULL,
  doc_no TEXT,
  plan_time TEXT,
  lat REAL, lng REAL,
  return_min INTEGER NOT NULL DEFAULT 30,
  arr_at INTEGER, arr_lat REAL, arr_lng REAL, arr_dist REAL,
  done_at INTEGER,
  photo_key TEXT
);
CREATE INDEX IF NOT EXISTS idx_stops_driver_day ON stops(driver_id, day);

CREATE TABLE IF NOT EXISTS ot_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  stops_done INTEGER,
  last_done INTEGER,
  return_min INTEGER,
  out_at INTEGER NOT NULL,
  claim_min INTEGER NOT NULL,
  cert_min INTEGER NOT NULL,
  cert_end_min INTEGER,
  flags TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  decided_by INTEGER, decided_at INTEGER,
  UNIQUE (driver_id, day)
);

CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_type TEXT NOT NULL CHECK (org_type IN ('hosp','sao','muni')),
  org TEXT NOT NULL,
  dept TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT,
  phone TEXT,
  owner_id INTEGER,
  last_visit INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contacts_org ON contacts(org);

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sales_id INTEGER NOT NULL,
  contact_id INTEGER,
  at INTEGER NOT NULL,
  day TEXT NOT NULL,
  org_type TEXT, org TEXT, dept TEXT, person TEXT,
  topic TEXT, result TEXT,
  lat REAL, lng REAL
);
CREATE INDEX IF NOT EXISTS idx_visits_day ON visits(day);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT,
  sales_id INTEGER NOT NULL,
  contact_id INTEGER,
  org_type TEXT,
  customer TEXT NOT NULL,
  items TEXT NOT NULL,
  need TEXT,
  status INTEGER NOT NULL DEFAULT 0, -- 0 ส่งคำขอ 1 รับเรื่อง 2 ส่งให้ Sales 3 Sales ยืนยันรับ
  quote_no TEXT,
  requested_at INTEGER NOT NULL,
  taken_by INTEGER, taken_at INTEGER,
  sent_by INTEGER, sent_at INTEGER,
  confirmed_at INTEGER
);

CREATE TABLE IF NOT EXISTS workload (
  employee_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  counts TEXT NOT NULL DEFAULT '{}',
  sent_at INTEGER,
  auto INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (employee_id, day)
);

-- กล่องรายงานของผู้จัดการ
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('wl','daily')),
  body TEXT NOT NULL,
  auto INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  UNIQUE (employee_id, day, type)
);

CREATE TABLE IF NOT EXISTS leaves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  date_from TEXT NOT NULL,
  date_to TEXT NOT NULL,
  half TEXT,
  days REAL NOT NULL,
  reason TEXT,
  attach_key TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  decided_by INTEGER, decided_at INTEGER,
  created_at INTEGER NOT NULL
);

-- สุ่มตรวจเซลฟี่
CREATE TABLE IF NOT EXISTS audits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  punch_id INTEGER,
  kind TEXT,
  at INTEGER NOT NULL,
  reason TEXT,
  photo_key TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by INTEGER, reviewed_at INTEGER
);

CREATE TABLE IF NOT EXISTS device_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  decided_at INTEGER
);
