-- ค่าระบบที่สร้างอัตโนมัติ (เช่น กุญแจ Web Push) — ไม่ต้องใช้คอมพิวเตอร์ตั้งค่า
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
