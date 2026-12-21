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
const step = (n, t) => console.log(`\n\x1b[1;34m[${n}/5]\x1b[0m ${t}`);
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

try { cap(`${WR} r2 bucket create lbp-photos`); console.log('  ✓ สร้างที่เก็บรูป R2 (lbp-photos)'); } catch (e) {
  const msg = String(e.stderr || '') + String(e.stdout || '');
  if (/already exists|10004/i.test(msg)) console.log('  ✓ มีที่เก็บรูป R2 แล้ว');
  else fail('สร้าง R2 ไม่สำเร็จ — เปิดใช้ R2 ที่ Cloudflare Dashboard → R2 Object Storage แล้วรัน npm run setup อีกครั้ง\n' + msg);
}
console.log('  ฐานข้อมูล D1 จะถูกสร้างอัตโนมัติตอน deploy');

step(2, 'ตั้งค่าบริษัท (กด Enter เพื่อใช้ค่าเดิม) — กุญแจ Web Push ระบบสร้างให้เองตอนเปิดใช้ครั้งแรก');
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

step(3, 'รหัสตั้งค่าผู้จัดการคนแรก (SETUP_CODE)');
let setupCode = '';
while (setupCode.length < 8) setupCode = await ask('ตั้งรหัสลับอย่างน้อย 8 ตัวอักษร แล้วจดไว้');
step(4, 'ตาราง D1 จะถูกสร้างเองตอนเปิดระบบครั้งแรก');
rl.close();

step(5, 'Deploy');
live(`${WR} deploy`);
cap(`${WR} secret put SETUP_CODE`, setupCode);
console.log('  ✓ บันทึก SETUP_CODE แล้ว');

console.log(`\n\x1b[1;32m✓ ติดตั้งเสร็จแล้ว\x1b[0m
  • URL ของระบบอยู่ในบรรทัด "https://lbp-workforce....workers.dev" ด้านบน
  • ผูกโดเมนบริษัทก่อนให้พนักงานลงทะเบียน: Dashboard → Workers → lbp-workforce → Settings → Domains & Routes
  • เปิด URL ด้วยมือถือของผู้จัดการ ใส่ชื่อและ SETUP_CODE แล้วสแกน Face ID / ลายนิ้วมือ
  • สำรองข้อมูลทุกสัปดาห์: npm run backup
`);
