#!/usr/bin/env node
// ติดตั้ง LBP Workforce บน Cloudflare ด้วยคำสั่งเดียว: npm run setup
// สร้าง D1 + R2, ตั้งค่าบริษัท, สร้างกุญแจ Web Push, สร้างตาราง, เพิ่มผู้จัดการคนแรก แล้ว deploy
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const CFG = new URL('../wrangler.jsonc', import.meta.url);
const WR = 'npx wrangler';
const cap = (cmd, input) => execSync(cmd, { encoding: 'utf8', input, stdio: [input ? 'pipe' : 'inherit', 'pipe', 'pipe'] });
const live = (cmd) => execSync(cmd, { stdio: 'inherit' });
const step = (n, t) => console.log(`\n\x1b[1;34m[${n}/7]\x1b[0m ${t}`);
const fail = (m) => { console.error(`\n\x1b[31m✗ ${m}\x1b[0m`); process.exit(1); };
let conf = fs.readFileSync(CFG, 'utf8');
const save = () => fs.writeFileSync(CFG, conf);
const setVar = (k, v) => { conf = conf.replace(new RegExp(`("${k}":\\s*")[^"]*(")`), `$1${v}$2`); };
const getVar = (k) => (conf.match(new RegExp(`"${k}":\\s*"([^"]*)"`)) || [])[1] || '';

const rl = readline.createInterface({ input: stdin, output: stdout });
const ask = async (q, def = '') => (await rl.question(`  ${q}${def ? ` [${def}]` : ''}: `)).trim() || def;

console.log('\n\x1b[1mLBP Workforce — ติดตั้งบน Cloudflare\x1b[0m');

step(1, 'ตรวจสอบการเข้าสู่ระบบ Cloudflare');
let who = '';
try { who = cap(`${WR} whoami`); } catch (e) { who = String(e.stdout || ''); }
if (/not authenticated|You are not/i.test(who)) { live(`${WR} login`); }
console.log('  ✓ เข้าสู่ระบบแล้ว');

step(2, 'ฐานข้อมูล D1');
const DEFAULT_ID = '7c1f3a52-9d4e-4b8a-a2f1-5e6d0c3b9a17';
if (conf.includes(DEFAULT_ID)) {
  let id = '';
  try { const out = cap(`${WR} d1 create lbp-db`); id = (out.match(/"?database_id"?\s*[:=]\s*"([0-9a-f-]{36})"/) || [])[1]; } catch (e) { /* อาจมีอยู่แล้ว */ }
  if (!id) {
    const list = JSON.parse(cap(`${WR} d1 list --json`));
    id = (list.find((d) => d.name === 'lbp-db') || {}).uuid;
  }
  if (!id) fail('สร้างฐานข้อมูล D1 ไม่สำเร็จ ลองรัน: npx wrangler d1 create lbp-db');
  conf = conf.replace(DEFAULT_ID, id); save();
  console.log(`  ✓ สร้าง lbp-db (${id})`);
} else console.log('  ✓ มีฐานข้อมูลแล้ว');

step(3, 'ที่เก็บรูป R2');
try { cap(`${WR} r2 bucket create lbp-photos`); console.log('  ✓ สร้าง lbp-photos'); } catch (e) {
  const msg = String(e.stderr || '') + String(e.stdout || '');
  if (/already exists|10004/i.test(msg)) console.log('  ✓ มี lbp-photos แล้ว');
  else fail('สร้าง R2 ไม่สำเร็จ — เปิดใช้ R2 ครั้งแรกที่ Cloudflare Dashboard → R2 Object Storage แล้วรัน npm run setup อีกครั้ง\n' + msg);
}

step(4, 'ตั้งค่าบริษัท (กด Enter เพื่อใช้ค่าเดิม) — กุญแจ Web Push ระบบสร้างให้เองตอนเปิดใช้ครั้งแรก');
const ll = await ask('พิกัดบริษัทจาก Google Maps (lat, lng)', `${getVar('OFFICE_LAT')}, ${getVar('OFFICE_LNG')}`);
const [lat, lng] = ll.split(',').map((x) => parseFloat(x));
if (!isFinite(lat) || !isFinite(lng)) fail('พิกัดไม่ถูกต้อง ตัวอย่าง: 13.7563, 100.5018');
setVar('OFFICE_LAT', String(lat)); setVar('OFFICE_LNG', String(lng));
setVar('OFFICE_RADIUS_M', await ask('รัศมีบริษัท (เมตร)', getVar('OFFICE_RADIUS_M')));
setVar('WORK_START', await ask('เวลาเข้างาน', getVar('WORK_START')));
setVar('WORK_END', await ask('เวลาเลิกงาน', getVar('WORK_END')));
setVar('WORKDAYS', await ask('วันทำงาน (1=จันทร์ … 6=เสาร์ 0=อาทิตย์)', getVar('WORKDAYS')));
const email = await ask('อีเมลผู้ดูแลระบบ (ใช้กับ Web Push)', getVar('VAPID_SUBJECT').replace('mailto:', ''));
setVar('VAPID_SUBJECT', 'mailto:' + email);
save();
console.log('  ✓ บันทึกลง wrangler.jsonc แล้ว');

step(5, 'สร้างตารางในฐานข้อมูล');
live(`${WR} d1 migrations apply lbp-db --remote`);

step(6, 'ผู้จัดการคนแรก');
let invite = '';
const cnt = JSON.parse(cap(`${WR} d1 execute lbp-db --remote --json --command "SELECT COUNT(*) AS n FROM employees"`));
if ((cnt[0]?.results?.[0]?.n || 0) === 0) {
  const name = (await ask('ชื่อผู้จัดการ', 'ผู้จัดการ')).replace(/['"\\]/g, '');
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = crypto.getRandomValues(new Uint8Array(8));
  invite = [...a].map((x) => c[x % c.length]).join('').replace(/^(.{4})/, '$1-');
  cap(`${WR} d1 execute lbp-db --remote --command "INSERT INTO employees (name, role, position, invite_code, invite_expires, created_at) VALUES ('${name}', 'manager', 'ผู้จัดการ', '${invite}', ${Date.now() + 14 * 864e5}, ${Date.now()})"`);
  console.log('  ✓ เพิ่มผู้จัดการแล้ว');
} else console.log('  ✓ มีพนักงานในระบบแล้ว ข้ามขั้นนี้');
rl.close();

step(7, 'Deploy');
live(`${WR} deploy`);

console.log(`\n\x1b[1;32m✓ ติดตั้งเสร็จแล้ว\x1b[0m
  • URL ของระบบอยู่ในบรรทัด "https://lbp-workforce....workers.dev" ด้านบน
  • ผูกโดเมนบริษัทก่อนให้พนักงานลงทะเบียน: Dashboard → Workers → lbp-workforce → Settings → Domains & Routes
${invite ? `  • รหัสเชิญผู้จัดการ: \x1b[1m${invite}\x1b[0m (ใช้ได้ 14 วัน) — เปิดเว็บด้วยมือถือ ใส่รหัส แล้วกด "ลงทะเบียนเครื่องนี้"\n` : ''}  • สำรองข้อมูลทุกสัปดาห์: npm run backup
`);
