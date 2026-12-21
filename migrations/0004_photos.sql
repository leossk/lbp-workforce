-- เก็บรูปใน D1 เมื่อไม่ได้เชื่อม R2 (ไม่ต้องผูกบัตร) — รูปถูกย่อขนาดก่อนอัปโหลดแล้ว
CREATE TABLE IF NOT EXISTS photos (
  key TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  created_at INTEGER NOT NULL
);
