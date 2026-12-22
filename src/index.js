// LBP Workforce — Cloudflare Worker API
// ลงเวลา (passkey + GPS + สุ่มเซลฟี่), ใบงานคนขับ + OT, เยี่ยมลูกค้า, ใบเสนอราคา, workload, ใบลา
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { isoBase64URL, isoUint8Array } from '@simplewebauthn/server/helpers';
import { sendPush, generateVapid } from './push.js';
import m0001 from '../migrations/0001_init.sql';
import m0002 from '../migrations/0002_push.sql';
import m0003 from '../migrations/0003_settings.sql';
import m0004 from '../migrations/0004_photos.sql';
import m0005 from '../migrations/0005_access.sql';

// สร้าง / อัปเดตตารางอัตโนมัติ (ไม่ต้องรันคำสั่ง migrations เอง) — ทุกคำสั่งเป็น IF NOT EXISTS จึงรันซ้ำได้
const MIGRATIONS = [m0001, m0002, m0003, m0004, m0005];
// ย้ายข้อมูลจากฐานเดิม (OLD_DB) ครั้งเดียว ก่อนเปิดให้ใช้งาน — INSERT OR IGNORE จึงทำซ้ำได้ ถ้าไม่สำเร็จจะไม่เปิดระบบด้วยฐานว่าง
const COPY = ['employees', 'credentials', 'sessions', 'punches', 'stops', 'ot_requests', 'contacts', 'visits', 'quotes', 'workload', 'reports', 'leaves', 'audits', 'device_requests', 'push_subscriptions', 'notifications', 'jobs', 'settings'];
async function copyOld(env) {
  if (!env.OLD_DB) return;
  if (await env.DB.prepare("SELECT 1 FROM settings WHERE key = 'copied_from_old'").first()) return;
  const old = await env.OLD_DB.batch([...COPY, 'photos'].map((t) => env.OLD_DB.prepare(`SELECT * FROM ${t}`)));
  if (!old[0].results.length) throw new Error('copy: ฐานข้อมูลเดิมไม่มีพนักงาน หยุดการย้าย');
  const st = [];
  COPY.forEach((t, i) => {
    const rows = old[i].results; if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    for (let k = 0; k < rows.length; k += 500) st.push(env.DB.prepare(`INSERT OR IGNORE INTO ${t} (${cols.join(',')}) SELECT ${cols.map((c) => `json_extract(value,'$.${c}')`).join(',')} FROM json_each(?)`).bind(JSON.stringify(rows.slice(k, k + 500))));
  });
  await env.DB.batch(st);
  for (const p of old[COPY.length].results) await env.DB.prepare('INSERT OR IGNORE INTO photos (key, mime, data, created_at) VALUES (?,?,?,?)').bind(p.key, p.mime, new Uint8Array(p.data), p.created_at).run();
  const chk = await env.DB.prepare('SELECT COUNT(*) AS n FROM employees').first();
  if (chk.n < old[0].results.length) throw new Error('copy: จำนวนพนักงานไม่ครบ');
  await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('copied_from_old', ?)").bind(String(Date.now())).run();
}
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) schemaReady = (async () => {
    const v = await env.DB.prepare("SELECT value FROM settings WHERE key = 'schema_version'").first().catch(() => null);
    if (v && +v.value >= MIGRATIONS.length) return copyOld(env);
    for (const sql of MIGRATIONS) {
      const stmts = sql.replace(/--[^\n]*/g, '').split(';').map((x) => x.trim()).filter(Boolean);
      await env.DB.batch(stmts.map((x) => env.DB.prepare(x)));
    }
    await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('schema_version', ?)").bind(String(MIGRATIONS.length)).run();
    await copyOld(env);
  })().catch((e) => { schemaReady = null; throw e; });
  return schemaReady;
}

// ---------- constants & helpers ----------
const BKK = 7 * 3600e3;               // ประเทศไทย UTC+7 ไม่มี daylight saving
const DAY_MS = 864e5;
const sessionMs = (env) => (+env.SESSION_HOURS || 10) * 3600e3; // ครบแล้วออกจากระบบเอง นับจากตอนเข้าสู่ระบบ ไม่ต่ออายุ
const LEAVE_BAL = { 'ลาป่วย': 30, 'ลากิจ': 6, 'ลาพักร้อน': 6 };
const STEPS = { office: ['in', 'brk', 'back', 'out'], driver: ['in', 'out'], sales: ['in', 'out'], manager: ['in', 'out'] };
const KIND_TH = { in: 'เข้างาน', brk: 'พักเที่ยง', back: 'กลับเข้างาน', out: 'ออกงาน' };
const WL_KEYS = ['do', 'inv', 'po', 'acc', 'bid', 'bank', 'field', 'cheque', 'debt'];
const ORG_TYPES = ['hosp', 'sao', 'muni'];
const ORG_TH = { hosp: 'โรงพยาบาล', sao: 'อบต.', muni: 'เทศบาล' };
const RESULTS = ['สนใจ', 'ขอใบเสนอราคา', 'นัดครั้งถัดไป', 'ไม่สนใจ'];

const dayOf = (ms) => new Date(ms + BKK).toISOString().slice(0, 10);
const minOf = (ms) => { const d = new Date(ms + BKK); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const hm2min = (s) => { const [a, b] = String(s).split(':'); return +a * 60 + +b; };
const min2hm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const durTH = (m) => (m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม.${m % 60 ? ' ' + (m % 60) + ' นาที' : ''}`);
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const num = (v) => (v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v);

function rid(n = 24) { const a = new Uint8Array(n); crypto.getRandomValues(a); return isoBase64URL.fromBuffer(a); }
function inviteCode() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(8);
  crypto.getRandomValues(a);
  const s = [...a].map((x) => c[x % c.length]).join('');
  return s.slice(0, 4) + '-' + s.slice(4);
}
function distM(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v === null || v === undefined)) return null;
  const R = 6371000, r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}
function workdaysBetween(from, to, wd) { // inclusive, YYYY-MM-DD
  let n = 0;
  for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += DAY_MS) if (wd.includes(new Date(t).getUTCDay())) n++;
  return n;
}

// ค่าที่ผู้จัดการตั้งในแอป (เมนูพนักงาน → ตั้งค่า) ใช้แทนค่าเริ่มต้นใน wrangler.jsonc
const applySettings = (env, row) => (row ? Object.assign({}, env, JSON.parse(row.value), { SITE_SET: '1' }) : env);
async function withSettings(env) {
  return applySettings(env, await env.DB.prepare("SELECT value FROM settings WHERE key = 'company'").first());
}
function cfg(env) {
  return {
    rpName: env.RP_NAME || 'LBP Workforce',
    officeLat: num(env.OFFICE_LAT), officeLng: num(env.OFFICE_LNG),
    officeR: +env.OFFICE_RADIUS_M || 150, stopR: +env.STOP_RADIUS_M || 200,
    start: hm2min(env.WORK_START || '08:00'), end: hm2min(env.WORK_END || '17:00'),
    lunch: +env.LUNCH_MIN || 60,
    workdays: String(env.WORKDAYS || '1,2,3,4,5').split(',').map(Number),
    punchFace: env.PUNCH_FACE === '1', // สแกน Face ID ซ้ำทุกครั้งที่ลงเวลา (ปิดเป็นค่าเริ่มต้น)
    selfieRate: env.SELFIE_RATE === undefined ? 0.2 : +env.SELFIE_RATE,
    slaMs: (+env.QUOTE_SLA_HOURS || 4) * 3600e3,
    retention: +env.SELFIE_RETENTION_DAYS || 90,
  };
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (m) => { throw new HttpError(400, m); };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const all = async (env, sql, ...b) => (await env.DB.prepare(sql).bind(...b).all()).results;
const one = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).first();
// หลายคำถามในรอบเดียว — ลดเวลารอเมื่อฐานข้อมูลอยู่ไกล: multi(env, [sql, ...ค่า], ...) → [แถว[], ...]
const multi = async (env, ...qs) => (await env.DB.batch(qs.map(([sql, ...b]) => env.DB.prepare(sql).bind(...b)))).map((x) => x.results);
const run = (env, sql, ...b) => env.DB.prepare(sql).bind(...b).run();

// ที่เก็บรูป: ใช้ R2 ถ้าเชื่อม binding PHOTOS ไว้ ไม่เช่นนั้นเก็บใน D1 (ตาราง photos)
async function blobPut(env, key, bin, mime) {
  if (env.PHOTOS) return env.PHOTOS.put(key, bin, { httpMetadata: { contentType: mime } });
  return run(env, 'INSERT OR REPLACE INTO photos (key, mime, data, created_at) VALUES (?,?,?,?)', key, mime, bin, Date.now());
}
async function blobGet(env, key) {
  if (env.PHOTOS) { const o = await env.PHOTOS.get(key); return o && { body: o.body, mime: o.httpMetadata?.contentType || 'image/jpeg' }; }
  const r = await one(env, 'SELECT mime, data FROM photos WHERE key = ?', key);
  return r && { body: new Uint8Array(r.data), mime: r.mime };
}
async function blobDeleteSelfiesBefore(env, cutoff) {
  if (!env.PHOTOS) return run(env, "DELETE FROM photos WHERE key >= 'selfie/' AND key < ?", 'selfie/' + cutoff);
  let cursor;
  do {
    const l = await env.PHOTOS.list({ prefix: 'selfie/', cursor, limit: 1000 });
    const old = l.objects.map((o) => o.key).filter((k) => k.split('/')[1] < cutoff);
    if (old.length) await env.PHOTOS.delete(old);
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
}

async function putPhoto(env, prefix, ownerId, dataUrl, maxBytes = 1_500_000) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) bad('รูปไม่ถูกต้อง');
  const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  if (bin.length > maxBytes) bad('รูปใหญ่เกินไป');
  const now = Date.now();
  const key = `${prefix}/${dayOf(now)}/${ownerId}-${now}-${rid(4)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  await blobPut(env, key, bin, 'image/' + m[1]);
  return key;
}

// ---------- auth ----------
function cookie(req, name) {
  const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
// อ่านค่าบริษัท + ผู้ใช้ปัจจุบันในรอบเดียว
async function context(req, env) {
  const [conf, me] = await multi(env, ["SELECT value FROM settings WHERE key = 'company'"],
    [`SELECT e.id, e.name, e.role, e.position, s.credential_id
      FROM sessions s JOIN employees e ON e.id = s.employee_id
      JOIN credentials c ON c.id = s.credential_id AND c.revoked = 0
      WHERE s.token = ? AND s.expires > ? AND s.expires <= ? AND e.active = 1`, cookie(req, 'sid') || '', Date.now(), Date.now() + sessionMs(env)]);
  if (me[0]) { me[0].linked = (cookie(req, 'sid') || '').startsWith('pc.'); me[0].pin = me[0].credential_id.startsWith('pin:'); }
  return { env: applySettings(env, conf[0]), me: me[0] || null };
}
async function newSession(env, empId, credId, linked = false) {
  const token = (linked ? 'pc.' : '') + rid(32); // pc. = เข้าด้วยรหัสจากมือถือ ใช้ลงเวลาไม่ได้
  await run(env, 'INSERT INTO sessions (token, employee_id, credential_id, expires) VALUES (?,?,?,?)', token, empId, credId, Date.now() + sessionMs(env));
  return `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${sessionMs(env) / 1000}`;
}
async function saveChallenge(env, challenge, purpose, empId = null, data = null) {
  const id = rid(16);
  await run(env, 'INSERT INTO challenges (id, challenge, employee_id, purpose, data, expires) VALUES (?,?,?,?,?,?)',
    id, challenge, empId, purpose, data ? JSON.stringify(data) : null, Date.now() + 5 * 60e3);
  return id;
}
async function takeChallenge(env, id, purpose, empId = null) {
  const c = await one(env, 'SELECT * FROM challenges WHERE id = ?', str(id, 64));
  if (c) await run(env, 'DELETE FROM challenges WHERE id = ?', c.id);
  if (!c || c.purpose !== purpose || c.expires < Date.now() || (empId !== null && c.employee_id !== empId)) bad('หมดเวลายืนยันตัวตน กรุณาลองใหม่');
  return { ...c, data: c.data ? JSON.parse(c.data) : null };
}
async function verifyAssertion(env, url, response, challenge, empId = null) {
  const cred = await one(env, 'SELECT * FROM credentials WHERE id = ? AND revoked = 0', str(response?.id, 512));
  if (!cred || (empId !== null && cred.employee_id !== empId)) throw new HttpError(401, 'ไม่พบ passkey ของเครื่องนี้ในระบบ');
  let v;
  try {
    v = await verifyAuthenticationResponse({
      response, expectedChallenge: challenge, expectedOrigin: url.origin, expectedRPID: url.hostname,
      requireUserVerification: true,
      credential: { id: cred.id, publicKey: isoBase64URL.toBuffer(cred.public_key), counter: cred.counter, transports: JSON.parse(cred.transports || '[]') },
    });
  } catch (e) { throw new HttpError(401, 'ยืนยันตัวตนไม่สำเร็จ'); }
  if (!v.verified) throw new HttpError(401, 'ยืนยันตัวตนไม่สำเร็จ');
  await run(env, 'UPDATE credentials SET counter = ?, last_used = ? WHERE id = ?', v.authenticationInfo.newCounter, Date.now(), cred.id);
  return cred;
}

const A = {}; // handlers

A.inviteOptions = async ({ env, url, body }) => {
  const code = str(body.code, 20).toUpperCase().replace(/\s/g, '');
  const e = await one(env, 'SELECT * FROM employees WHERE invite_code = ? AND invite_expires > ? AND active = 1', code, Date.now());
  if (!e) bad('รหัสเชิญไม่ถูกต้องหรือหมดอายุ');
  const options = await generateRegistrationOptions({
    rpName: cfg(env).rpName, rpID: url.hostname,
    userName: `lbp-${e.id}`, userDisplayName: e.name, userID: isoUint8Array.fromUTF8String(`lbp-${e.id}`),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
  });
  const challengeId = await saveChallenge(env, options.challenge, 'reg', e.id);
  return json({ challengeId, options, name: e.name });
};

A.register = async ({ env, url, body }) => {
  const ch = await takeChallenge(env, body.challengeId, 'reg');
  const e = await one(env, 'SELECT * FROM employees WHERE id = ? AND invite_expires > ? AND active = 1', ch.employee_id, Date.now());
  if (!e) bad('รหัสเชิญหมดอายุ');
  let v;
  try {
    v = await verifyRegistrationResponse({
      response: body.response, expectedChallenge: ch.challenge, expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true,
    });
  } catch (err) { bad('ลงทะเบียน passkey ไม่สำเร็จ'); }
  if (!v.verified) bad('ลงทะเบียน passkey ไม่สำเร็จ');
  const c = v.registrationInfo.credential, now = Date.now();
  await env.DB.batch([
    env.DB.prepare('UPDATE credentials SET revoked = 1 WHERE employee_id = ?').bind(e.id), // 1 คน 1 เครื่อง
    env.DB.prepare('DELETE FROM sessions WHERE employee_id = ?').bind(e.id),
    env.DB.prepare('INSERT INTO credentials (id, employee_id, public_key, counter, transports, device_label, created_at) VALUES (?,?,?,?,?,?,?)')
      .bind(c.id, e.id, isoBase64URL.fromBuffer(c.publicKey), c.counter, JSON.stringify(c.transports || []), str(body.device, 60), now),
    env.DB.prepare('UPDATE employees SET invite_code = NULL, invite_expires = NULL WHERE id = ?').bind(e.id),
    env.DB.prepare("UPDATE device_requests SET status = 'done' WHERE employee_id = ? AND status = 'approved'").bind(e.id),
  ]);
  const setCookie = await newSession(env, e.id, c.id);
  return json({ ok: true }, 200, { 'set-cookie': setCookie });
};

// ตั้งค่าครั้งแรก: ใช้ได้เฉพาะตอนยังไม่มีพนักงานในระบบ และต้องใส่ SETUP_CODE ที่ตั้งไว้ตอน deploy
A.setupStatus = async ({ env, req }) => {
  const t = Date.now(), dev = cookie(req, 'dev');
  const x = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS n FROM employees'),
    env.DB.prepare("SELECT value FROM settings WHERE key = 'signup'"),
    env.DB.prepare('SELECT e.name FROM credentials c JOIN employees e ON e.id = c.employee_id WHERE c.id = ? AND c.revoked = 0 AND e.active = 1').bind(dev ? await pinId(dev) : ''),
    env.DB.prepare('SELECT status, name, method, kind FROM access_requests WHERE token = ?').bind(cookie(req, 'acc') || ''),
  ]);
  return json({ needed: x[0].results[0].n === 0, configured: !!env.SETUP_CODE, signup: x[1].results[0]?.value === '1', pin: x[2].results[0]?.name || null, access: x[3].results[0] || null,
    db: x[0].meta?.served_by_region || null, dbMs: Date.now() - t, edge: req.cf?.colo || null });
};
A.setup = async ({ env, body }) => {
  if ((await one(env, 'SELECT COUNT(*) AS n FROM employees')).n > 0) throw new HttpError(403, 'ระบบตั้งค่าไปแล้ว');
  if (!env.SETUP_CODE) bad('ยังไม่ได้ตั้งค่า SETUP_CODE ใน Cloudflare');
  const given = new TextEncoder().encode(str(body.code, 100)), want = new TextEncoder().encode(String(env.SETUP_CODE).trim());
  let diff = given.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want[i] ^ (given[i] || 0);
  if (diff) { await new Promise((r) => setTimeout(r, 800)); throw new HttpError(403, 'รหัสตั้งค่าไม่ถูกต้อง'); }
  const name = str(body.name, 80) || 'ผู้จัดการ', code = inviteCode();
  await run(env, 'INSERT INTO employees (name, role, position, invite_code, invite_expires, created_at) VALUES (?,?,?,?,?,?)',
    name, 'manager', 'ผู้จัดการ', code, Date.now() + DAY_MS, Date.now());
  return json({ ok: true, code });
};

A.loginOptions = async ({ env, url }) => {
  const options = await generateAuthenticationOptions({ rpID: url.hostname, userVerification: 'required' });
  const challengeId = await saveChallenge(env, options.challenge, 'login');
  return json({ challengeId, options });
};

A.login = async ({ env, url, body }) => {
  const ch = await takeChallenge(env, body.challengeId, 'login');
  const cred = await verifyAssertion(env, url, body.response, ch.challenge);
  const e = await one(env, 'SELECT id FROM employees WHERE id = ? AND active = 1', cred.employee_id);
  if (!e) throw new HttpError(403, 'บัญชีนี้ถูกปิดใช้งาน');
  return json({ ok: true }, 200, { 'set-cookie': await newSession(env, e.id, cred.id) });
};

// ---------- PIN (สำหรับเครื่องที่ใช้ passkey ไม่ได้) ----------
// PIN ใช้ได้เฉพาะเครื่องที่ผู้จัดการอนุมัติ: คุกกี้ dev ของเครื่องคือกุญแจ เก็บเป็นแถวใน credentials (id = pin:แฮชของเครื่อง) ลงเวลาด้วย PIN ต้องถ่ายเซลฟี่ทุกครั้ง
const PIN_TRIES = 5, DEV_AGE = 400 * 86400;
const setC = (name, v, age) => `${name}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const withCookies = (res, ...cs) => { for (const c of cs) res.headers.append('set-cookie', c); return res; };
async function pinId(dev) {
  return 'pin:' + isoBase64URL.fromBuffer(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dev))));
}
async function pinHash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return isoBase64URL.fromBuffer(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 20000 }, k, 256)));
}
function goodPin(pin, phone) {
  if (!/^\d{6}$/.test(pin)) bad('PIN ต้องเป็นตัวเลข 6 หลัก');
  if (/^(\d)\1+$/.test(pin) || '01234567890'.includes(pin) || '09876543210'.includes(pin) || phone.endsWith(pin)) bad('PIN นี้เดาง่ายเกินไป เลือกเลขอื่น');
}
async function checkPin(env, credId, pin) {
  const c = await env.DB.prepare('UPDATE credentials SET counter = counter + 1 WHERE id = ? AND revoked = 0 AND counter < ? RETURNING *').bind(credId, PIN_TRIES).first();
  if (!c) throw new HttpError(403, 'เครื่องนี้ใช้ PIN ไม่ได้ แตะ เปลี่ยนเครื่องหรือลืม PIN เพื่อขอตั้งใหม่');
  const [salt, want] = c.public_key.split('.'), got = await pinHash(str(pin, 12), salt);
  let diff = got.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
  if (diff) throw new HttpError(403, c.counter >= PIN_TRIES ? 'ใส่ PIN ผิดครบ 5 ครั้ง แตะ เปลี่ยนเครื่องหรือลืม PIN เพื่อขอตั้งใหม่' : `PIN ไม่ถูกต้อง เหลืออีก ${PIN_TRIES - c.counter} ครั้ง`);
  await run(env, 'UPDATE credentials SET counter = 0, last_used = ? WHERE id = ?', Date.now(), credId);
  return c;
}
A.pinLogin = async ({ env, req, body }) => {
  const dev = cookie(req, 'dev');
  const c = await checkPin(env, dev ? await pinId(dev) : '', body.pin);
  if (!await one(env, 'SELECT 1 FROM employees WHERE id = ? AND active = 1', c.employee_id)) throw new HttpError(403, 'บัญชีนี้ถูกปิดใช้งาน');
  return withCookies(json({ ok: true }), await newSession(env, c.employee_id, c.id), setC('dev', dev, DEV_AGE));
};

// ---------- คำขอเข้าใช้งาน: สมัครใหม่ / เครื่องใหม่ / ลืม PIN → ผู้จัดการอนุมัติ ไม่ต้องส่งรหัส ----------
const phoneKey = (p) => str(p, 30).replace(/\D/g, '').replace(/^66(?=\d{8,9}$)/, '0');
async function accessInput(env, body) {
  const kind = body.kind === 'new' ? 'new' : 'device', method = body.method === 'pin' ? 'pin' : 'passkey';
  const name = str(body.name, 80), phone = phoneKey(body.phone);
  if (!name) bad('กรอกชื่อ–นามสกุล');
  if (!/^0\d{8,9}$/.test(phone)) bad('กรอกเบอร์โทรให้ถูกต้อง เช่น 0812345678');
  if (kind === 'new') {
    if ((await one(env, "SELECT value FROM settings WHERE key = 'signup'"))?.value !== '1') throw new HttpError(403, 'ขณะนี้ปิดรับสมัคร ติดต่อผู้จัดการ');
    if (!['office', 'driver', 'sales'].includes(body.role)) bad('เลือกตำแหน่ง');
  }
  const n = await one(env, "SELECT COUNT(*) AS total, IFNULL(SUM(phone = ?), 0) AS mine FROM access_requests WHERE status = 'pending'", phone);
  if (n.mine >= 3 || n.total >= 60) throw new HttpError(429, 'มีคำขอรออยู่แล้ว ติดต่อผู้จัดการให้ตรวจคำขอก่อน');
  return { kind, method, name, phone, role: kind === 'new' ? body.role : null, device: str(body.device, 60) };
}
async function createAccess(ctx, a, secret, ...cookies) {
  const { env } = ctx, token = rid(32);
  await run(env, 'INSERT INTO access_requests (token, kind, name, phone, role, method, secret, device_label, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    token, a.kind, a.name, a.phone, a.role, a.method, JSON.stringify(secret), a.device, Date.now());
  later(ctx, toManagers(env, { title: a.kind === 'new' ? 'พนักงานใหม่ขอเข้าใช้งาน' : 'ขอใช้เครื่องใหม่', body: `${a.name} โทร ${a.phone} รออนุมัติ`, url: '/#approve' }));
  return withCookies(json({ ok: true }), setC('acc', token, 14 * 86400), ...cookies);
}
A.accessStart = async (ctx) => {
  const { env, url, body } = ctx, a = await accessInput(env, body);
  if (a.method === 'pin') {
    const pin = str(body.pin, 12); goodPin(pin, a.phone);
    const dev = rid(32), salt = rid(16);
    return createAccess(ctx, a, { id: await pinId(dev), pk: `${salt}.${await pinHash(pin, salt)}`, counter: 0, transports: [] }, setC('dev', dev, DEV_AGE));
  }
  const options = await generateRegistrationOptions({
    rpName: cfg(env).rpName, rpID: url.hostname, userName: a.name, userDisplayName: a.name, userID: isoUint8Array.fromUTF8String('acc-' + rid(12)),
    attestationType: 'none', authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
  });
  return json({ options, challengeId: await saveChallenge(env, options.challenge, 'access', null, a) });
};
A.accessFinish = async (ctx) => {
  const { env, url, body } = ctx, ch = await takeChallenge(env, body.challengeId, 'access');
  await accessInput(env, ch.data);
  const v = await verifyRegistrationResponse({
    response: body.response, expectedChallenge: ch.challenge, expectedOrigin: url.origin, expectedRPID: url.hostname, requireUserVerification: true,
  }).catch(() => null);
  if (!v?.verified) bad('ลงทะเบียน passkey ไม่สำเร็จ ลองใหม่หรือเลือกใช้ PIN');
  const c = v.registrationInfo.credential;
  return createAccess(ctx, ch.data, { id: c.id, pk: isoBase64URL.fromBuffer(c.publicKey), counter: c.counter, transports: c.transports || [] });
};
A.accessClear = async ({ env, req }) => {
  await run(env, "DELETE FROM access_requests WHERE token = ? AND status = 'pending'", cookie(req, 'acc') || '');
  return withCookies(json({ ok: true }), setC('acc', '', 0));
};
A.accessList = async ({ env }) => {
  const [rows, emps] = await multi(env,
    ["SELECT id, kind, name, phone, role, method, device_label, created_at FROM access_requests WHERE status = 'pending' ORDER BY created_at"],
    ['SELECT id, name, role, phone, active FROM employees ORDER BY name']);
  return json({
    requests: rows.map((x) => {
      const same = emps.filter((e) => phoneKey(e.phone) === x.phone), cur = same.filter((e) => e.active);
      return { ...x, match: cur.length === 1 ? cur[0].id : null, known: cur[0]?.name || null, former: same.find((e) => !e.active)?.name || null };
    }),
    people: emps.filter((e) => e.active).map(({ id, name, role }) => ({ id, name, role })),
  });
};
A.decideAccess = async (ctx) => {
  const { env, me, params, body } = ctx, id = +params[0], now = Date.now(), ok = body.status === 'approved';
  const q = await one(env, "SELECT * FROM access_requests WHERE id = ? AND status = 'pending'", id);
  if (!q) bad('คำขอนี้ถูกพิจารณาไปแล้ว');
  let emp = null;
  if (ok && q.kind === 'new' && !STEPS[body.role]) bad('เลือกตำแหน่ง');
  if (ok && q.kind === 'device') {
    emp = await one(env, 'SELECT id, name FROM employees WHERE id = ? AND active = 1', +body.employee_id || 0);
    if (!emp) bad('เลือกพนักงานเจ้าของคำขอ');
  }
  const claim = await env.DB.prepare("UPDATE access_requests SET status = ?, decided_by = ?, decided_at = ?, secret = NULL WHERE id = ? AND status = 'pending' RETURNING id").bind(ok ? 'approved' : 'rejected', me.id, now, id).first();
  if (!claim) bad('คำขอนี้ถูกพิจารณาไปแล้ว');
  if (!ok) return json({ ok: true, message: 'ไม่อนุมัติคำขอแล้ว' });
  const c = JSON.parse(q.secret);
  if (!emp) {
    const n = await run(env, 'INSERT INTO employees (name, role, position, phone, created_at) VALUES (?,?,?,?,?)', str(body.name, 80) || q.name, body.role, str(body.position, 80), q.phone, now);
    emp = { id: n.meta.last_row_id, name: q.name };
  }
  const del = (sql) => env.DB.prepare(sql).bind(emp.id);
  await env.DB.batch([
    del('UPDATE credentials SET revoked = 1 WHERE employee_id = ?'), del('DELETE FROM sessions WHERE employee_id = ?'), del('DELETE FROM push_subscriptions WHERE employee_id = ?'), // 1 คน 1 เครื่อง
    env.DB.prepare('INSERT INTO credentials (id, employee_id, public_key, counter, transports, device_label, created_at) VALUES (?,?,?,?,?,?,?)').bind(c.id, emp.id, c.pk, c.counter, JSON.stringify(c.transports), q.device_label, now),
    env.DB.prepare('UPDATE employees SET phone = ?, invite_code = NULL, invite_expires = NULL WHERE id = ?').bind(q.phone, emp.id),
    del("UPDATE device_requests SET status = 'done' WHERE employee_id = ? AND status IN ('pending','approved')"),
  ]);
  return json({ ok: true, message: q.kind === 'new' ? `เพิ่ม ${emp.name} เป็นพนักงานแล้ว` : `อนุมัติเครื่องใหม่ของ ${emp.name} แล้ว` });
};
A.setSignup = async ({ env, body }) => {
  await run(env, "INSERT OR REPLACE INTO settings (key, value) VALUES ('signup', ?)", body.open ? '1' : '0');
  return json({ ok: true, message: body.open ? 'เปิดรับสมัครแล้ว' : 'ปิดรับสมัครแล้ว' });
};

// เข้าใช้บนคอมพิวเตอร์โดยไม่ใช้ Bluetooth: สแกน passkey บนมือถือ → ได้รหัสครั้งเดียว 5 นาที → พิมพ์บนคอม
const phoneOnly = (me) => { if (me.linked) throw new HttpError(403, 'ทำได้จากมือถือที่ลงทะเบียนไว้เท่านั้น'); };
A.linkOptions = async ({ env, url, me }) => {
  phoneOnly(me);
  const options = await generateAuthenticationOptions({ rpID: url.hostname, userVerification: 'required', allowCredentials: [{ id: me.credential_id }] });
  return json({ challengeId: await saveChallenge(env, options.challenge, 'linkgen', me.id), options });
};
A.linkCode = async ({ env, url, me, body }) => {
  phoneOnly(me);
  const cred = me.pin ? await checkPin(env, me.credential_id, body.pin)
    : await verifyAssertion(env, url, body.response, (await takeChallenge(env, body.challengeId, 'linkgen', me.id)).challenge, me.id);
  const code = inviteCode();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM challenges WHERE employee_id = ? AND purpose = 'link'").bind(me.id),
    env.DB.prepare('INSERT INTO challenges (id, challenge, employee_id, purpose, data, expires) VALUES (?,?,?,?,?,?)')
      .bind('link:' + code, '-', me.id, 'link', JSON.stringify({ cred: cred.id }), Date.now() + 5 * 60e3),
  ]);
  return json({ code });
};
A.linkLogin = async (ctx) => {
  const { env, body } = ctx;
  const raw = str(body.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const row = raw.length === 8 ? await env.DB.prepare("DELETE FROM challenges WHERE id = ? AND purpose = 'link' RETURNING *").bind(`link:${raw.slice(0, 4)}-${raw.slice(4)}`).first() : null;
  const ok = row && row.expires > Date.now() && await one(env, 'SELECT c.id FROM credentials c JOIN employees e ON e.id = c.employee_id WHERE c.id = ? AND c.revoked = 0 AND e.id = ? AND e.active = 1', JSON.parse(row.data).cred, row.employee_id);
  if (!ok) { await new Promise((z) => setTimeout(z, 800)); throw new HttpError(403, 'รหัสไม่ถูกต้องหรือหมดอายุ ขอรหัสใหม่จากมือถือ'); }
  later(ctx, notify(env, [row.employee_id], { title: 'มีการเข้าใช้บนเครื่องอื่น', body: `${str(body.device, 40) || 'คอมพิวเตอร์'} เข้าระบบด้วยรหัสของคุณ ถ้าไม่ใช่คุณ ให้แจ้งผู้จัดการทันที`, url: '/' }));
  return json({ ok: true }, 200, { 'set-cookie': await newSession(env, row.employee_id, ok.id, true) });
};

A.logout = async ({ env, req }) => {
  const t = cookie(req, 'sid');
  if (t) await run(env, 'DELETE FROM sessions WHERE token = ?', t);
  return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
};

A.me = async ({ env, me }) => {
  const c = cfg(env), now = Date.now(), day = dayOf(now);
  const [[p, [cred], [dr], [cnt]], vapid] = await Promise.all([multi(env,
    ['SELECT kind, at, in_zone, selfie_key IS NOT NULL AS selfie FROM punches WHERE employee_id = ? AND day = ?', me.id, day],
    ['SELECT device_label, created_at FROM credentials WHERE id = ?', me.credential_id],
    ["SELECT status FROM device_requests WHERE employee_id = ? AND status IN ('pending','approved') ORDER BY id DESC LIMIT 1", me.id],
    [`SELECT (SELECT COUNT(*) FROM push_subscriptions WHERE employee_id = ?1) AS push,
      (SELECT COUNT(*) FROM notifications WHERE employee_id = ?1 AND read_at IS NULL) AS unread,
      (SELECT COUNT(*) FROM settings WHERE key = 'hist:' || CAST(?1 AS INTEGER)) AS hist,
      (SELECT COUNT(*) FROM ot_requests WHERE status='pending') + (SELECT COUNT(*) FROM leaves WHERE status='pending')
      + (SELECT COUNT(*) FROM audits WHERE status='pending') + (SELECT COUNT(*) FROM device_requests WHERE status='pending') + (SELECT COUNT(*) FROM access_requests WHERE status='pending') AS pending`, me.id]), getVapid(env)]);
  return json({
    me: { id: me.id, name: me.name, role: me.role, position: me.position, real: me.real || me.role, linked: me.linked, pin: me.pin, canClear: !cnt.hist },
    config: { start: c.start, end: c.end, lunch: c.lunch, officeR: c.officeR, stopR: c.stopR, selfieRate: c.selfieRate, punchFace: c.punchFace, sessionH: sessionMs(env) / 3600e3, slaMs: c.slaMs },
    now, day, steps: STEPS[me.role],
    punches: Object.fromEntries(p.map((x) => [x.kind, { at: x.at, inZone: x.in_zone, selfie: !!x.selfie }])),
    device: cred ? { label: cred.device_label, since: cred.created_at } : null,
    deviceRequest: dr?.status || null,
    vapidPublicKey: vapid.publicKey,
    pushCount: cnt.push,
    workday: c.workdays.includes(new Date(now + BKK).getUTCDay()),
    siteSet: !!env.SITE_SET || !(c.officeLat === 13.7563 && c.officeLng === 100.5018),
    pending: me.role === 'manager' ? cnt.pending : 0,
    unread: cnt.unread,
  });
};

// ---------- punch (เครื่องที่ลงทะเบียน + GPS + random selfie, เลือกให้สแกน passkey ซ้ำได้) ----------
async function nextKind(env, me, day) {
  const done = (await all(env, 'SELECT kind FROM punches WHERE employee_id = ? AND day = ?', me.id, day)).map((r) => r.kind);
  return STEPS[me.role].find((k) => !done.includes(k)) || null;
}

const PIN_REASON = 'ลงเวลาด้วย PIN'; // ถ่ายเซลฟี่ทุกครั้ง ส่งให้ผู้จัดการตรวจเฉพาะเข้าและออกงาน
A.punchOptions = async ({ env, url, me, body }) => {
  phoneOnly(me);
  const c = cfg(env), day = dayOf(Date.now());
  const kind = await nextKind(env, me, day);
  if (!kind || kind !== body.kind) bad('ลำดับการสแกนไม่ถูกต้อง กรุณารีเฟรชหน้า');
  const lat = num(body.lat), lng = num(body.lng), acc = num(body.acc);
  const zoneRequired = me.role === 'office' || (me.role === 'driver' && (kind === 'in' || kind === 'out'));
  const d = distM(lat, lng, c.officeLat, c.officeLng);
  const inZone = d === null ? 0 : d <= c.officeR + Math.min(acc || 0, 100) ? 1 : 0;
  let reason = null;
  if (lat === null) reason = 'ไม่มีสัญญาณ GPS';
  else if (zoneRequired && !inZone) reason = `สแกนนอกเขตบริษัท (ห่าง ${d} ม.)`;
  else if (Math.random() < c.selfieRate) reason = 'สุ่มตรวจ';
  // ถูกสุ่มแล้วกดยกเลิกเพื่อเริ่มใหม่ ก็ยังต้องถ่าย
  else if (await one(env, `SELECT 1 FROM challenges WHERE employee_id = ? AND purpose = 'punch' AND json_extract(data,'$.reason') = 'สุ่มตรวจ'
    AND json_extract(data,'$.kind') = ? AND json_extract(data,'$.day') = ?`, me.id, kind, day)) reason = 'สุ่มตรวจ';
  if (!reason && me.pin) reason = PIN_REASON;
  const face = c.punchFace && !me.pin, data = { kind, day, lat, lng, acc, dist: d, inZone, zoneRequired, reason, face };
  const info = { selfie: !!reason, reason, inZone: !!inZone, distance: d, zoneRequired };
  // ปกติ: เซสชันผูกกับ passkey ของเครื่องที่ลงทะเบียนอยู่แล้ว ไม่ต้องสแกนซ้ำ
  if (!face) return json({ challengeId: await saveChallenge(env, rid(16), 'punch', me.id, data), options: null, ...info });
  const creds = await all(env, 'SELECT id, transports FROM credentials WHERE employee_id = ? AND revoked = 0', me.id);
  const options = await generateAuthenticationOptions({
    rpID: url.hostname, userVerification: 'required',
    allowCredentials: creds.map((x) => ({ id: x.id, transports: JSON.parse(x.transports || '[]') })),
  });
  const challengeId = await saveChallenge(env, options.challenge, 'punch', me.id, data);
  return json({ challengeId, options, ...info });
};

A.punch = async (ctx) => {
  const { env, url, me, body } = ctx;
  phoneOnly(me);
  const c = cfg(env);
  const ch = await takeChallenge(env, body.challengeId, 'punch', me.id);
  const credId = ch.data.face ? (await verifyAssertion(env, url, body.response, ch.challenge, me.id)).id : me.credential_id;
  const x = ch.data, now = Date.now(), day = dayOf(now), m = minOf(now);
  if ((await nextKind(env, me, day)) !== x.kind) bad('สแกนรายการนี้ไปแล้ว');
  if (x.reason && !body.photo) bad('ต้องถ่ายเซลฟี่ก่อนบันทึก');
  const selfieKey = x.reason ? await putPhoto(env, 'selfie', me.id, body.photo, 600_000) : null;
  const r = await run(env, `INSERT INTO punches (employee_id, day, kind, at, lat, lng, acc, dist_m, in_zone, credential_id, selfie_key)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, me.id, day, x.kind, now, x.lat, x.lng, x.acc, x.dist, x.inZone, credId, selfieKey);
  const punchId = r.meta.last_row_id;
  if (x.reason && !(x.reason === PIN_REASON && (x.kind === 'brk' || x.kind === 'back'))) await run(env, 'INSERT INTO audits (employee_id, punch_id, kind, at, reason, photo_key) VALUES (?,?,?,?,?,?)', me.id, punchId, x.kind, now, x.reason, selfieKey);
  if (x.reason && x.reason !== 'สุ่มตรวจ' && x.reason !== PIN_REASON) later(ctx, toManagers(env, { title: 'สแกนผิดปกติ', body: `${me.name} สแกน${KIND_TH[x.kind]} ${min2hm(m)} · ${x.reason}`, url: '/#approve' }));

  let msg = `บันทึก${KIND_TH[x.kind]} ${min2hm(m)} น.`;
  if (x.kind === 'in' && m > c.start) msg += ` · มาสาย ${durTH(m - c.start)}`;
  if (x.kind === 'back') {
    const b = await one(env, "SELECT at FROM punches WHERE employee_id = ? AND day = ? AND kind = 'brk'", me.id, day);
    const used = b ? Math.round((now - b.at) / 60e3) : 0;
    if (used > c.lunch) msg += ` · พักเกิน ${used - c.lunch} นาที`;
  }
  if (x.zoneRequired && !x.inZone) msg += ' · นอกเขตบริษัท ผู้จัดการจะตรวจสอบ';
  let ot = null;
  if (me.role === 'driver' && x.kind === 'out' && m > c.end) ot = await createOT(env, c, me.id, day, now, x);
  if (ot) {
    msg += ot.cert_min > 0 ? ` · สร้างคำขอ OT ${durTH(ot.cert_min)} รออนุมัติ` : ' · ไม่มี OT ที่รับรองได้';
    later(ctx, toManagers(env, { title: 'คำขอ OT ใหม่', body: `${me.name} · รับรอง ${durTH(ot.cert_min)}${ot.flags ? ` · ติดธง ${ot.flags} รายการ` : ''}`, url: '/#approve' }));
  }
  return json({ ok: true, message: msg, kind: x.kind, at: now });
};

async function createOT(env, c, driverId, day, outAt, x) {
  const stops = await all(env, 'SELECT * FROM stops WHERE driver_id = ? AND day = ? ORDER BY seq', driverId, day);
  const done = stops.filter((s) => s.done_at);
  const outMin = minOf(outAt), flags = [];
  let lastDone = null, ret = 30, certEnd = c.end;
  if (done.length) {
    const last = done.reduce((a, b) => (b.done_at > a.done_at ? b : a));
    lastDone = last.done_at; ret = last.return_min || 30;
    certEnd = minOf(lastDone) + ret + 15;
  } else flags.push('ไม่มีจุดส่งของที่ส่งเสร็จในวันนี้');
  const claim = Math.max(0, outMin - c.end);
  const cert = Math.max(0, Math.min(outMin, certEnd) - c.end);
  if (outMin > certEnd) flags.push(`สแกนออกหลังเวลางานจริง ${durTH(outMin - certEnd)} (ไม่นับเป็น OT)`);
  if (x.zoneRequired && !x.inZone) flags.push(x.dist === null ? 'สแกนออกโดยไม่มี GPS' : `สแกนออกนอกเขตบริษัท ห่าง ${x.dist} ม.`);
  const far = stops.filter((s) => s.arr_dist !== null && s.arr_dist > c.stopR);
  if (far.length) flags.push(`เช็คอินห่างจุดส่งเกิน ${c.stopR} ม. จำนวน ${far.length} จุด`);
  if (stops.length > done.length) flags.push(`ส่งของไม่ครบ ${stops.length - done.length} จุด`);
  const ot = { cert_min: cert, flags: flags.length };
  await run(env, `INSERT OR REPLACE INTO ot_requests (driver_id, day, stops_done, last_done, return_min, out_at, claim_min, cert_min, cert_end_min, flags, status)
    VALUES (?,?,?,?,?,?,?,?,?,?, 'pending')`, driverId, day, done.length, lastDone, ret, outAt, claim, cert, certEnd, JSON.stringify(flags));
  return ot;
}

// ---------- stats ----------
// ลบทุกอย่างที่ผู้จัดการสร้างไว้ตอนทดลองบทบาทอื่น (ปกติผู้จัดการไม่มีข้อมูลเหล่านี้ในชื่อตัวเอง)
A.clearTest = async ({ env, me }) => {
  if (await one(env, 'SELECT 1 FROM settings WHERE key = ?', 'hist:' + me.id)) bad('บัญชีนี้มีประวัติการทำงานจริง จึงล้างไม่ได้');
  const del = (t, c = 'employee_id') => env.DB.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).bind(me.id);
  const res = await env.DB.batch([
    env.DB.prepare(`DELETE FROM contacts WHERE owner_id = ?1 AND NOT EXISTS (SELECT 1 FROM visits v WHERE v.contact_id = contacts.id AND v.sales_id != ?1)
      AND NOT EXISTS (SELECT 1 FROM quotes q WHERE q.contact_id = contacts.id AND q.sales_id != ?1)`).bind(me.id),
    del('punches'), del('audits'), del('leaves'), del('workload'), del('reports'), del('notifications'),
    del('stops', 'driver_id'), del('ot_requests', 'driver_id'), del('visits', 'sales_id'), del('quotes', 'sales_id'),
    env.DB.prepare('DELETE FROM photos WHERE key LIKE ?').bind(`%/${me.id}-%`),
  ]);
  return json({ ok: true, message: `ล้างข้อมูลทดสอบแล้ว ${res.reduce((a, x) => a + (x.meta?.changes || 0), 0)} รายการ` });
};
A.settings = async ({ env }) => {
  const c = cfg(env);
  return json({ lat: c.officeLat, lng: c.officeLng, radius: c.officeR, start: min2hm(c.start), end: min2hm(c.end), lunch: c.lunch, workdays: c.workdays, punchFace: c.punchFace, saved: !!env.SITE_SET });
};
A.saveSettings = async ({ env, body }) => {
  const lat = num(body.lat), lng = num(body.lng), radius = num(body.radius), lunch = num(body.lunch);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) bad('ใส่พิกัดบริษัทให้ถูกต้อง เช่น 13.7563, 100.5018');
  if (radius === null || radius < 30 || radius > 5000) bad('รัศมีต้องอยู่ระหว่าง 30 ถึง 5,000 เมตร');
  if (lunch === null || lunch < 0 || lunch > 180) bad('เวลาพักต้องอยู่ระหว่าง 0 ถึง 180 นาที');
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!hm.test(body.start || '') || !hm.test(body.end || '') || hm2min(body.end) <= hm2min(body.start)) bad('เวลาเลิกงานต้องอยู่หลังเวลาเข้างาน');
  const wd = [...new Set((Array.isArray(body.workdays) ? body.workdays : []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (!wd.length) bad('เลือกวันทำงานอย่างน้อย 1 วัน');
  await run(env, "INSERT OR REPLACE INTO settings (key, value) VALUES ('company', ?)", JSON.stringify({
    OFFICE_LAT: String(lat), OFFICE_LNG: String(lng), OFFICE_RADIUS_M: String(Math.round(radius)),
    WORK_START: body.start, WORK_END: body.end, LUNCH_MIN: String(Math.round(lunch)), WORKDAYS: wd.join(','), PUNCH_FACE: body.punchFace ? '1' : '0',
  }));
  return json({ ok: true, message: 'บันทึกการตั้งค่าแล้ว' });
};

A.stats = async ({ env, me, url }) => {
  const c = cfg(env), now = Date.now(), today = dayOf(now);
  const empId = me.role === 'manager' && url.searchParams.get('employee_id') ? +url.searchParams.get('employee_id') : me.id;
  const month = today.slice(0, 7), year = today.slice(0, 4);
  const [[emp], ins, lv] = await multi(env, ['SELECT created_at FROM employees WHERE id = ?', empId],
    ["SELECT day, at FROM punches WHERE employee_id = ? AND kind = 'in' AND day >= ?", empId, month + '-01'],
    ["SELECT * FROM leaves WHERE employee_id = ? AND status = 'approved' AND date_to >= ?", empId, year + '-01-01']);
  let late = 0, lateMin = 0;
  for (const p of ins) { const m = minOf(p.at); if (m > c.start) { late++; lateMin += m - c.start; } }
  const used = Object.fromEntries(Object.keys(LEAVE_BAL).map((k) => [k, 0]));
  for (const l of lv) if (used[l.type] !== undefined) used[l.type] += l.days;
  // ขาดงาน = วันทำงานตั้งแต่ต้นเดือนถึงเมื่อวาน ที่ไม่มีสแกนเข้าและไม่มีใบลาอนุมัติ
  const inDays = new Set(ins.map((p) => p.day));
  const startDay = [month + '-01', dayOf(emp?.created_at || now)].sort().pop();
  let absent = 0;
  for (let t = Date.parse(startDay + 'T00:00:00Z'); t < Date.parse(today + 'T00:00:00Z'); t += DAY_MS) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (!c.workdays.includes(new Date(t).getUTCDay()) || inDays.has(d)) continue;
    if (lv.some((l) => l.date_from <= d && l.date_to >= d)) continue;
    absent++;
  }
  return json({ late, lateMin, absent, used, balance: LEAVE_BAL });
};

// ---------- stops & OT ----------
A.stops = async ({ env, me, url }) => {
  const day = isDay(url.searchParams.get('day')) ? url.searchParams.get('day') : dayOf(Date.now());
  const driver = me.role === 'manager' ? +url.searchParams.get('driver_id') || 0 : me.id;
  const rows = await all(env, 'SELECT * FROM stops WHERE driver_id = ? AND day = ? ORDER BY seq', driver, day);
  return json({ day, stops: rows });
};
A.addStop = async (ctx) => {
  const { env, me, body } = ctx;
  const driver = await one(env, "SELECT id FROM employees WHERE id = ? AND (role = 'driver' OR id = ?) AND active = 1", +body.driver_id, me.id);
  if (!driver) bad('เลือกพนักงานขับรถ');
  const day = isDay(body.day) ? body.day : dayOf(Date.now());
  const name = str(body.name, 120); if (!name) bad('ใส่ชื่อจุดส่งของ');
  const plan = /^\d{2}:\d{2}$/.test(body.plan_time || '') ? body.plan_time : null;
  const seq = ((await one(env, 'SELECT MAX(seq) AS m FROM stops WHERE driver_id = ? AND day = ?', driver.id, day))?.m || 0) + 1;
  await run(env, 'INSERT INTO stops (driver_id, day, seq, name, doc_no, plan_time, lat, lng, return_min) VALUES (?,?,?,?,?,?,?,?,?)',
    driver.id, day, seq, name, str(body.doc_no, 40), plan, num(body.lat), num(body.lng), Math.min(600, Math.max(0, +body.return_min || 30)));
  later(ctx, notify(env, [driver.id], { title: 'มีใบงานใหม่', body: `${name}${plan ? ' · นัด ' + plan : ''} (${fDay(day)})`, url: '/#route' }));
  return json({ ok: true });
};
A.delStop = async ({ env, params }) => {
  const s = await one(env, 'SELECT * FROM stops WHERE id = ?', +params[0]);
  if (!s) bad('ไม่พบจุดส่ง'); if (s.arr_at) bad('คนขับเช็คอินจุดนี้แล้ว ลบไม่ได้');
  await run(env, 'DELETE FROM stops WHERE id = ?', s.id);
  return json({ ok: true });
};
async function ownStop(env, me, id) {
  const s = await one(env, 'SELECT * FROM stops WHERE id = ? AND driver_id = ?', +id, me.id);
  if (!s) bad('ไม่พบจุดส่ง');
  if (s.day !== dayOf(Date.now())) bad('จุดส่งนี้ไม่ใช่ของวันนี้');
  return s;
}
A.arrive = async ({ env, me, params, body }) => {
  phoneOnly(me);
  const s = await ownStop(env, me, params[0]);
  if (s.arr_at) bad('เช็คอินจุดนี้แล้ว');
  if (!(await one(env, "SELECT 1 FROM punches WHERE employee_id = ? AND day = ? AND kind = 'in'", me.id, s.day))) bad('กรุณาสแกนเข้างานก่อน');
  const pending = await one(env, 'SELECT name FROM stops WHERE driver_id = ? AND day = ? AND seq < ? AND done_at IS NULL', me.id, s.day, s.seq);
  if (pending) bad(`ส่งของที่ ${pending.name} ให้เสร็จก่อน`);
  const lat = num(body.lat), lng = num(body.lng), d = distM(lat, lng, s.lat, s.lng);
  await run(env, 'UPDATE stops SET arr_at = ?, arr_lat = ?, arr_lng = ?, arr_dist = ? WHERE id = ?', Date.now(), lat, lng, d, s.id);
  const c = cfg(env);
  return json({ ok: true, message: d === null ? `เช็คอินถึง ${s.name} แล้ว` : d <= c.stopR ? `เช็คอินถึง ${s.name} · อยู่ในรัศมี ${d} ม.` : `เช็คอินแล้ว แต่ห่างจุดส่ง ${d} ม. ระบบติดธงให้ผู้จัดการ` });
};
A.stopDone = async ({ env, me, params, body }) => {
  phoneOnly(me);
  const s = await ownStop(env, me, params[0]);
  if (!s.arr_at) bad('เช็คอินถึงจุดก่อน'); if (s.done_at) bad('ส่งของจุดนี้แล้ว');
  if (!body.photo) bad('ถ่ายรูปใบส่งของที่ลูกค้าลงนามก่อน');
  const key = await putPhoto(env, 'delivery', me.id, body.photo);
  const now = Date.now();
  await run(env, 'UPDATE stops SET done_at = ?, photo_key = ? WHERE id = ?', now, key, s.id);
  return json({ ok: true, message: `ส่งของ ${s.doc_no || s.name} เสร็จ ${min2hm(minOf(now))} น.` });
};
A.ot = async ({ env, me }) => {
  const rows = me.role === 'manager'
    ? await all(env, `SELECT o.*, e.name FROM ot_requests o JOIN employees e ON e.id = o.driver_id
        WHERE o.status = 'pending' OR o.decided_at > ? ORDER BY o.status = 'pending' DESC, o.day DESC LIMIT 60`, Date.now() - 14 * DAY_MS)
    : await all(env, 'SELECT o.*, ? AS name FROM ot_requests o WHERE driver_id = ? ORDER BY day DESC LIMIT 30', me.name, me.id);
  return json({ ot: rows.map((o) => ({ ...o, flags: JSON.parse(o.flags || '[]') })) });
};
A.decideOT = async (ctx) => {
  const { env, me, params, body } = ctx;
  const st = body.status === 'approved' ? 'approved' : 'rejected';
  const r = await run(env, "UPDATE ot_requests SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND status = 'pending'", st, me.id, Date.now(), +params[0]);
  const o = r.meta.changes ? await one(env, 'SELECT driver_id, day, cert_min FROM ot_requests WHERE id = ?', +params[0]) : null;
  if (o) later(ctx, notify(env, [o.driver_id], { title: st === 'approved' ? 'OT อนุมัติแล้ว' : 'OT ไม่ได้รับอนุมัติ', body: `วันที่ ${fDay(o.day)}${st === 'approved' ? ' · ' + durTH(o.cert_min) : ''}`, url: '/#route' }));
  return json({ ok: true });
};

// ---------- sales: contacts, visits, daily report ----------
A.contacts = async ({ env, url }) => {
  const t = url.searchParams.get('type'), q = '%' + str(url.searchParams.get('q'), 60) + '%';
  const rows = await all(env, `SELECT c.*, e.name AS owner FROM contacts c LEFT JOIN employees e ON e.id = c.owner_id
    WHERE (? IS NULL OR c.org_type = ?) AND (c.org || ' ' || IFNULL(c.dept,'') || ' ' || c.first_name || ' ' || IFNULL(c.last_name,'') || ' ' || IFNULL(c.phone,'')) LIKE ?
    ORDER BY c.last_visit DESC NULLS LAST, c.id DESC LIMIT 300`, ORG_TYPES.includes(t) ? t : null, ORG_TYPES.includes(t) ? t : null, q);
  const counts = await all(env, 'SELECT org_type, COUNT(*) AS n FROM contacts GROUP BY org_type');
  return json({ contacts: rows, counts: Object.fromEntries(counts.map((r) => [r.org_type, r.n])) });
};
A.transferContacts = async ({ env, body }) => {
  const to = await one(env, "SELECT id FROM employees WHERE id = ? AND role = 'sales' AND active = 1", +body.to_id);
  if (!to) bad('เลือก Sales ผู้รับโอน');
  const r = await run(env, 'UPDATE contacts SET owner_id = ? WHERE owner_id = ?', to.id, +body.from_id);
  return json({ ok: true, moved: r.meta.changes });
};
A.visits = async ({ env, me, url }) => {
  const day = isDay(url.searchParams.get('day')) ? url.searchParams.get('day') : dayOf(Date.now());
  const [rows, [rep]] = await multi(env, me.role === 'manager'
    ? ['SELECT v.*, e.name AS sales FROM visits v JOIN employees e ON e.id = v.sales_id WHERE v.day = ? ORDER BY v.at', day]
    : ['SELECT * FROM visits WHERE sales_id = ? AND day = ? ORDER BY at', me.id, day],
  ["SELECT at FROM reports WHERE employee_id = ? AND day = ? AND type = 'daily'", me.id, day]);
  return json({ day, visits: rows, reportAt: rep?.at || null });
};
A.addVisit = async (ctx) => {
  const { env, me, body } = ctx;
  const type = ORG_TYPES.includes(body.org_type) ? body.org_type : bad('เลือกประเภทหน่วยงาน');
  const org = str(body.org, 120), fn = str(body.first_name, 60), ln = str(body.last_name, 60), phone = str(body.phone, 30), dept = str(body.dept, 80);
  if (!org || !fn || !phone) bad('กรอกหน่วยงาน ชื่อ และเบอร์โทรให้ครบ');
  const result = RESULTS.includes(body.result) ? body.result : 'สนใจ', topic = str(body.topic, 300);
  const now = Date.now(), day = dayOf(now);
  let c = await one(env, "SELECT * FROM contacts WHERE org = ? AND first_name = ? AND IFNULL(last_name,'') = ?", org, fn, ln);
  if (c) await run(env, 'UPDATE contacts SET org_type = ?, dept = ?, phone = ?, last_visit = ?, owner_id = IFNULL(owner_id, ?) WHERE id = ?', type, dept, phone, now, me.id, c.id);
  else {
    const r = await run(env, 'INSERT INTO contacts (org_type, org, dept, first_name, last_name, phone, owner_id, last_visit, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      type, org, dept, fn, ln, phone, me.id, now, now);
    c = { id: r.meta.last_row_id };
  }
  await run(env, 'INSERT INTO visits (sales_id, contact_id, at, day, org_type, org, dept, person, topic, result, lat, lng) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    me.id, c.id, now, day, type, org, dept, `${fn} ${ln}`.trim(), topic, result, num(body.lat), num(body.lng));
  let quote = null;
  if (result === 'ขอใบเสนอราคา') {
    quote = await newQuote(env, me.id, c.id, type, `${org}${dept ? ' · ' + dept : ''}`, topic || 'ตามที่คุยกับลูกค้า', 'ภายในวันนี้');
    later(ctx, quoteAlert(env, quote, me.name, org));
  }
  return json({ ok: true, message: quote ? `เช็คอินแล้ว · ส่งคำขอใบเสนอราคา ${quote} ถึง Office แล้ว` : 'บันทึกการเช็คอินแล้ว' });
};
async function visitSummary(env, empId, day) {
  const v = await all(env, 'SELECT org_type, org, result FROM visits WHERE sales_id = ? AND day = ? ORDER BY at', empId, day);
  const by = ORG_TYPES.map((t) => `${ORG_TH[t]} ${v.filter((x) => x.org_type === t).length}`).join(' · ');
  return { count: v.length, byType: by, list: v.map((x) => `${x.org} (${x.result})`) };
}
A.dailyReport = async ({ env, me, body }) => {
  const now = Date.now(), day = dayOf(now);
  const s = await visitSummary(env, me.id, day);
  await run(env, 'INSERT OR REPLACE INTO reports (employee_id, day, type, body, auto, at) VALUES (?,?,?,?,0,?)', me.id, day, 'daily', JSON.stringify({ ...s, note: str(body.note, 1000) }), now);
  return json({ ok: true, message: 'ส่งรายงานประจำวันถึงผู้จัดการแล้ว' });
};

// ---------- quotes ----------
async function quoteAlert(env, code, sales, org) {
  return notify(env, await idsByRole(env, 'office', 'manager'), { title: 'คำขอใบเสนอราคาใหม่', body: `${code} · ${org} (ขอโดย ${sales})`, url: '/#quotes' });
}
async function newQuote(env, salesId, contactId, type, customer, items, need) {
  const r = await run(env, 'INSERT INTO quotes (sales_id, contact_id, org_type, customer, items, need, requested_at) VALUES (?,?,?,?,?,?,?)',
    salesId, contactId, type, customer, items, need, Date.now());
  const code = 'QR-' + (1000 + r.meta.last_row_id);
  await run(env, 'UPDATE quotes SET code = ? WHERE id = ?', code, r.meta.last_row_id);
  return code;
}
A.quotes = async ({ env, me, url }) => {
  const f = url.searchParams.get('f') || 'open';
  const cond = f === 'open' ? 'q.status < 3' : f === 'done' ? 'q.status = 3' : '1=1';
  const mine = me.role === 'sales' ? 'AND q.sales_id = ' + me.id : '';
  const [rows, [kpi]] = await multi(env, [`SELECT q.*, s.name AS sales, t.name AS taker, d.name AS sender FROM quotes q
    JOIN employees s ON s.id = q.sales_id LEFT JOIN employees t ON t.id = q.taken_by LEFT JOIN employees d ON d.id = q.sent_by
    WHERE ${cond} ${mine} ORDER BY q.requested_at DESC LIMIT 200`],
  [`SELECT SUM(status < 2) AS open, SUM(status < 2 AND requested_at < ?) AS over,
    AVG(CASE WHEN sent_at IS NOT NULL AND requested_at > ? THEN sent_at - requested_at END) AS avg FROM quotes q WHERE 1=1 ${mine}`,
  Date.now() - cfg(env).slaMs, Date.now() - 30 * DAY_MS]);
  return json({ quotes: rows, kpi, slaMs: cfg(env).slaMs });
};
A.addQuote = async (ctx) => {
  const { env, me, body } = ctx;
  const c = await one(env, 'SELECT * FROM contacts WHERE id = ?', +body.contact_id);
  if (!c) bad('เลือกลูกค้า');
  const items = str(body.items, 1000); if (!items) bad('ระบุรายการสินค้า');
  const code = await newQuote(env, me.id, c.id, c.org_type, `${c.org}${c.dept ? ' · ' + c.dept : ''}`, items, str(body.need, 40) || 'ภายในวันนี้');
  later(ctx, quoteAlert(env, code, me.name, c.org));
  return json({ ok: true, message: `ส่งคำขอ ${code} แล้ว · เริ่มนับเวลา` });
};
A.takeQuote = async ({ env, me, params }) => {
  const r = await run(env, 'UPDATE quotes SET status = 1, taken_by = ?, taken_at = ? WHERE id = ? AND status = 0', me.id, Date.now(), +params[0]);
  if (!r.meta.changes) bad('มีคนรับเรื่องนี้แล้ว');
  return json({ ok: true, message: 'รับเรื่องแล้ว' });
};
A.sendQuote = async (ctx) => {
  const { env, me, params, body } = ctx;
  const no = str(body.quote_no, 40); if (!no) bad('ใส่เลขที่ใบเสนอราคาก่อนส่ง');
  const r = await run(env, 'UPDATE quotes SET status = 2, quote_no = ?, sent_by = ?, sent_at = ? WHERE id = ? AND status = 1', no, me.id, Date.now(), +params[0]);
  if (!r.meta.changes) bad('สถานะเปลี่ยนไปแล้ว กรุณารีเฟรช');
  const q = await one(env, 'SELECT sales_id, code, customer FROM quotes WHERE id = ?', +params[0]);
  later(ctx, notify(env, [q.sales_id], { title: 'ใบเสนอราคาพร้อมแล้ว', body: `${no} · ${q.customer} — แตะเพื่อยืนยันรับ`, url: '/#quotes' }));
  return json({ ok: true, message: `ส่ง ${no} ให้ Sales แล้ว` });
};
A.confirmQuote = async ({ env, me, params }) => {
  const r = await run(env, 'UPDATE quotes SET status = 3, confirmed_at = ? WHERE id = ? AND status = 2 AND sales_id = ?', Date.now(), +params[0], me.id);
  if (!r.meta.changes) bad('ยืนยันไม่ได้');
  return json({ ok: true, message: 'ยืนยันรับใบเสนอราคาแล้ว · ปิดงาน' });
};

// ---------- workload ----------
A.workload = async ({ env, me }) => {
  const day = dayOf(Date.now());
  const [[row], hist] = await multi(env, ['SELECT * FROM workload WHERE employee_id = ? AND day = ?', me.id, day],
    ['SELECT day, counts FROM workload WHERE employee_id = ? AND day >= ? ORDER BY day', me.id, dayOf(Date.now() - 6 * DAY_MS)]);
  return json({
    day, counts: row ? JSON.parse(row.counts) : {}, sentAt: row?.sent_at || null,
    history: hist.map((h) => ({ day: h.day, total: Object.values(JSON.parse(h.counts)).reduce((a, b) => a + b, 0) })),
  });
};
function cleanCounts(c) { return Object.fromEntries(WL_KEYS.map((k) => [k, Math.max(0, Math.min(999, Math.floor(+c?.[k] || 0)))])); }
A.saveWorkload = async ({ env, me, body }) => {
  const day = dayOf(Date.now()), counts = JSON.stringify(cleanCounts(body.counts));
  await run(env, 'INSERT INTO workload (employee_id, day, counts) VALUES (?,?,?) ON CONFLICT(employee_id, day) DO UPDATE SET counts = excluded.counts', me.id, day, counts);
  return json({ ok: true });
};
A.sendWorkload = async ({ env, me, body }) => {
  const now = Date.now(), day = dayOf(now), counts = cleanCounts(body.counts);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO workload (employee_id, day, counts, sent_at) VALUES (?,?,?,?) ON CONFLICT(employee_id, day) DO UPDATE SET counts = excluded.counts, sent_at = excluded.sent_at, auto = 0')
      .bind(me.id, day, JSON.stringify(counts), now),
    env.DB.prepare('INSERT OR REPLACE INTO reports (employee_id, day, type, body, auto, at) VALUES (?,?,?,?,0,?)').bind(me.id, day, 'wl', JSON.stringify({ counts }), now),
  ]);
  return json({ ok: true, message: 'ส่ง Workload ถึงผู้จัดการแล้ว' });
};

// ---------- leaves ----------
A.leaves = async ({ env, me, url }) => {
  const rows = me.role === 'manager' && url.searchParams.get('all')
    ? await all(env, `SELECT l.*, e.name FROM leaves l JOIN employees e ON e.id = l.employee_id
        WHERE l.status = 'pending' OR l.decided_at > ? ORDER BY l.status = 'pending' DESC, l.created_at DESC LIMIT 100`, Date.now() - 30 * DAY_MS)
    : await all(env, 'SELECT * FROM leaves WHERE employee_id = ? ORDER BY created_at DESC LIMIT 50', me.id);
  return json({ leaves: rows });
};
A.addLeave = async (ctx) => {
  const { env, me, body } = ctx;
  const c = cfg(env);
  if (!LEAVE_BAL[body.type]) bad('เลือกประเภทการลา');
  if (!isDay(body.from) || !isDay(body.to) || body.to < body.from) bad('ตรวจสอบวันที่ลาอีกครั้ง');
  const half = ['เต็มวัน', 'ครึ่งวันเช้า', 'ครึ่งวันบ่าย'].includes(body.half) ? body.half : 'เต็มวัน';
  const to = half === 'เต็มวัน' ? body.to : body.from;
  const days = half === 'เต็มวัน' ? workdaysBetween(body.from, to, c.workdays) : 0.5;
  if (!days) bad('ช่วงวันที่เลือกไม่มีวันทำงาน');
  const used = (await one(env, "SELECT IFNULL(SUM(days),0) AS d FROM leaves WHERE employee_id = ? AND type = ? AND status != 'rejected' AND substr(date_from,1,4) = ?", me.id, body.type, body.from.slice(0, 4))).d;
  if (used + days > LEAVE_BAL[body.type]) bad(`${body.type}คงเหลือไม่พอ (เหลือ ${LEAVE_BAL[body.type] - used} วัน)`);
  const key = body.photo ? await putPhoto(env, 'leave', me.id, body.photo) : null;
  await run(env, 'INSERT INTO leaves (employee_id, type, date_from, date_to, half, days, reason, attach_key, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    me.id, body.type, body.from, to, half, days, str(body.reason, 500) || half, key, Date.now());
  later(ctx, toManagers(env, { title: 'ใบลาใหม่', body: `${me.name} · ${body.type} ${days} วัน (${fDay(body.from)})`, url: '/#approve' }));
  return json({ ok: true, message: 'ส่งใบลาถึงผู้จัดการแล้ว' });
};
A.decideLeave = async (ctx) => {
  const { env, me, params, body } = ctx;
  const st = body.status === 'approved' ? 'approved' : 'rejected';
  const r = await run(env, "UPDATE leaves SET status = ?, decided_by = ?, decided_at = ? WHERE id = ? AND status = 'pending'", st, me.id, Date.now(), +params[0]);
  const l = r.meta.changes ? await one(env, 'SELECT employee_id, type, days, date_from FROM leaves WHERE id = ?', +params[0]) : null;
  if (l) later(ctx, notify(env, [l.employee_id], { title: st === 'approved' ? 'ใบลาได้รับอนุมัติ' : 'ใบลาไม่ได้รับอนุมัติ', body: `${l.type} ${l.days} วัน (${fDay(l.date_from)})`, url: '/#leave' }));
  return json({ ok: true });
};

// ---------- audits, photos, devices ----------
A.audits = async ({ env }) => {
  const rows = await all(env, `SELECT a.*, e.name FROM audits a JOIN employees e ON e.id = a.employee_id
    WHERE a.status = 'pending' OR a.reviewed_at > ? ORDER BY a.status = 'pending' DESC, a.at DESC LIMIT 60`, Date.now() - 7 * DAY_MS);
  return json({ audits: rows });
};
A.decideAudit = async ({ env, me, params, body }) => {
  const st = body.status === 'ok' ? 'ok' : 'bad';
  await run(env, 'UPDATE audits SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?', st, me.id, Date.now(), +params[0]);
  return json({ ok: true });
};
A.photo = async ({ env, me, params }) => {
  const key = decodeURIComponent(params[0]);
  if (!/^(selfie|delivery|leave)\/\d{4}-\d{2}-\d{2}\/\d+-[\w-]+\.(jpg|png|webp)$/.test(key)) bad('key');
  const owner = +key.split('/')[2].split('-')[0];
  if (me.role !== 'manager' && owner !== me.id) throw new HttpError(403, 'ไม่มีสิทธิ์ดูรูปนี้');
  const o = await blobGet(env, key);
  if (!o) throw new HttpError(404, 'ไม่พบรูป (อาจถูกลบตามระยะเวลาเก็บข้อมูล)');
  return new Response(o.body, { headers: { 'content-type': o.mime, 'cache-control': 'private, max-age=3600' } });
};
A.requestDevice = async (ctx) => {
  const { env, me, body } = ctx;
  if (me.real) bad('โหมดทดลองขอเปลี่ยนเครื่องไม่ได้');
  if (await one(env, "SELECT 1 FROM device_requests WHERE employee_id = ? AND status = 'pending'", me.id)) bad('ส่งคำขอไปแล้ว รอผู้จัดการอนุมัติ');
  await run(env, 'INSERT INTO device_requests (employee_id, note, created_at) VALUES (?,?,?)', me.id, str(body.note, 200), Date.now());
  later(ctx, toManagers(env, { title: 'คำขอเปลี่ยนเครื่อง', body: `${me.name} ขอเปลี่ยนเครื่องที่ใช้สแกน`, url: '/#approve' }));
  return json({ ok: true, message: 'ส่งคำขอเปลี่ยนเครื่องถึงผู้จัดการแล้ว' });
};
A.deviceRequests = async ({ env }) => {
  const rows = await all(env, `SELECT d.*, e.name, c.device_label FROM device_requests d JOIN employees e ON e.id = d.employee_id
    LEFT JOIN credentials c ON c.employee_id = d.employee_id AND c.revoked = 0 WHERE d.status = 'pending' ORDER BY d.created_at`);
  return json({ requests: rows });
};
async function issueInvite(env, empId) {
  const code = inviteCode();
  await env.DB.batch([
    env.DB.prepare('UPDATE employees SET invite_code = ?, invite_expires = ? WHERE id = ?').bind(code, Date.now() + 7 * DAY_MS, empId),
    env.DB.prepare('UPDATE credentials SET revoked = 1 WHERE employee_id = ?').bind(empId),
    env.DB.prepare('DELETE FROM sessions WHERE employee_id = ?').bind(empId),
  ]);
  return code;
}
A.decideDevice = async ({ env, params, body }) => {
  const d = await one(env, "SELECT * FROM device_requests WHERE id = ? AND status = 'pending'", +params[0]);
  if (!d) bad('ไม่พบคำขอ');
  if (body.status !== 'approved') { await run(env, "UPDATE device_requests SET status = 'rejected', decided_at = ? WHERE id = ?", Date.now(), d.id); return json({ ok: true }); }
  const code = await issueInvite(env, d.employee_id);
  await run(env, "UPDATE device_requests SET status = 'approved', decided_at = ? WHERE id = ?", Date.now(), d.id);
  return json({ ok: true, code });
};

// ---------- employees (manager) ----------
const ROLE_NAME = { office: ' Office ', driver: 'พนักงานขับรถ', sales: ' Sales ', manager: 'ผู้จัดการ' };
A.employees = async ({ env }) => {
  const rows = await all(env, `SELECT e.id, e.name, e.role, e.position, e.phone, e.active, e.invite_code, e.invite_expires,
    c.device_label, c.created_at AS device_since, c.last_used, c.id LIKE 'pin:%' AS pin, d.last_day,
    (SELECT COUNT(*) FROM quotes q WHERE q.sales_id = e.id AND q.status < 3) AS quotes,
    (SELECT COUNT(*) FROM stops s WHERE s.driver_id = e.id AND s.arr_at IS NULL AND s.day >= ?1) AS stops, (SELECT COUNT(*) FROM contacts k WHERE k.owner_id = e.id) AS contacts,
    (SELECT COUNT(*) FROM push_subscriptions p WHERE p.employee_id = e.id AND p.fails = 0) AS push FROM employees e
    LEFT JOIN credentials c ON c.employee_id = e.id AND c.revoked = 0 LEFT JOIN departures d ON d.employee_id = e.id ORDER BY e.active DESC, e.role, e.name`, dayOf(Date.now()));
  const [[sg], [ac]] = await multi(env, ["SELECT value FROM settings WHERE key = 'signup'"], ["SELECT COUNT(*) AS n FROM access_requests WHERE status = 'pending'"]);
  return json({ signup: sg?.value === '1', access: ac.n, employees: rows.map((r) => ({ ...r, invite_code: r.invite_expires > Date.now() ? r.invite_code : null })) });
};
A.addEmployee = async ({ env, body }) => {
  const name = str(body.name, 80); if (!name) bad('ใส่ชื่อพนักงาน');
  if (!STEPS[body.role]) bad('เลือกตำแหน่ง');
  const code = inviteCode();
  await run(env, 'INSERT INTO employees (name, role, position, phone, invite_code, invite_expires, created_at) VALUES (?,?,?,?,?,?,?)',
    name, body.role, str(body.position, 80), str(body.phone, 30), code, Date.now() + 7 * DAY_MS, Date.now());
  return json({ ok: true, code });
};
A.setRole = async (ctx) => {
  const { env, me, params, body } = ctx, id = +params[0];
  if (id === me.id) bad('เปลี่ยนตำแหน่งของตัวเองไม่ได้ ให้ผู้จัดการคนอื่นเปลี่ยนให้');
  if (!STEPS[body.role]) bad('เลือกตำแหน่ง');
  const e = await one(env, 'SELECT name, role, position FROM employees WHERE id = ?', id);
  if (!e) bad('ไม่พบพนักงาน');
  if (e.role === body.role) bad('อยู่ในตำแหน่งนี้แล้ว');
  await env.DB.batch([
    env.DB.prepare('UPDATE employees SET role = ?, position = ? WHERE id = ?').bind(body.role, str(body.position, 80), id),
    env.DB.prepare('DELETE FROM sessions WHERE employee_id = ?').bind(id), // เข้าสู่ระบบใหม่เพื่อเห็นเมนูของตำแหน่งใหม่
    // เคยทำงานจริงในตำแหน่งอื่น: ห้ามใช้ปุ่มล้างข้อมูลทดสอบ เพราะจะลบประวัติจริง
    ...(e.role !== 'manager' ? [env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, '1')").bind('hist:' + id)] : []),
  ]);
  later(ctx, notify(env, [id], { title: 'ตำแหน่งของคุณเปลี่ยนแล้ว', body: `ตำแหน่งใหม่: ${ROLE_NAME[body.role]} กรุณาเข้าสู่ระบบใหม่`, url: '/' }));
  return json({ ok: true, message: `เปลี่ยน ${e.name} เป็น${ROLE_NAME[body.role]}แล้ว` });
};
A.reinvite = async ({ env, params }) => json({ ok: true, code: await issueInvite(env, +params[0]) });
// ลาออก: ปิดบัญชีทันที ตัดทุกเครื่อง ส่งต่องานค้าง เก็บประวัติเดิมครบ
A.resign = async (ctx) => {
  const { env, me, params, body } = ctx, id = +params[0], now = Date.now(), today = dayOf(now);
  if (id === me.id) bad('ปิดบัญชีตัวเองไม่ได้ ให้ผู้จัดการคนอื่นทำให้');
  const e = await one(env, 'SELECT id, name FROM employees WHERE id = ? AND active = 1', id);
  if (!e) bad('ไม่พบพนักงาน หรือปิดบัญชีไปแล้ว');
  const last = /^\d{4}-\d{2}-\d{2}$/.test(body.last_day || '') ? body.last_day : today;
  if (last > today) bad('วันทำงานวันสุดท้ายต้องไม่เกินวันนี้ เพราะบัญชีจะปิดทันที');
  let to = null;
  if (body.to_id) { to = await one(env, "SELECT id, name FROM employees WHERE id = ? AND role = 'sales' AND active = 1 AND id != ?", +body.to_id, id); if (!to) bad('เลือก Sales ที่รับช่วงต่อ'); }
  const q = (sql, ...b) => env.DB.prepare(sql).bind(...b);
  await env.DB.batch([
    q('UPDATE employees SET active = 0, invite_code = NULL, invite_expires = NULL WHERE id = ?', id),
    q('DELETE FROM sessions WHERE employee_id = ?', id), q('UPDATE credentials SET revoked = 1 WHERE employee_id = ?', id), q('DELETE FROM push_subscriptions WHERE employee_id = ?', id),
    q("UPDATE leaves SET status = 'rejected', decided_by = ?, decided_at = ? WHERE employee_id = ? AND status = 'pending'", me.id, now, id),
    q("UPDATE device_requests SET status = 'rejected', decided_at = ? WHERE employee_id = ? AND status = 'pending'", now, id),
    q('UPDATE quotes SET status = 0, taken_by = NULL, taken_at = NULL WHERE taken_by = ? AND status = 1', id), // ใบที่ทำค้าง กลับเข้าคิว Office
    q('INSERT OR REPLACE INTO departures (employee_id, last_day, by_id, at) VALUES (?,?,?,?)', id, last, me.id, now),
    ...(to ? [q('UPDATE contacts SET owner_id = ? WHERE owner_id = ?', to.id, id), q('UPDATE quotes SET sales_id = ? WHERE sales_id = ? AND status < 3', to.id, id)] : []),
  ]);
  if (to) later(ctx, notify(env, [to.id], { title: 'รับช่วงลูกค้าต่อ', body: `รายชื่อลูกค้าและใบเสนอราคาที่ค้างของ ${e.name} โอนให้คุณแล้ว`, url: '/#visits' }));
  return json({ ok: true, message: `ปิดบัญชีของ ${e.name} แล้ว` });
};
A.setActive = async ({ env, me, params, body }) => {
  if (+params[0] === me.id) bad('ปิดบัญชีตัวเองไม่ได้');
  await run(env, 'UPDATE employees SET active = ? WHERE id = ?', body.active ? 1 : 0, +params[0]);
  await run(env, body.active ? 'DELETE FROM departures WHERE employee_id = ?' : 'DELETE FROM sessions WHERE employee_id = ?', +params[0]);
  return json({ ok: true });
};

// ---------- manager dashboard & reports ----------
A.dashboard = async ({ env }) => {
  const c = cfg(env), now = Date.now(), day = dayOf(now), nowMin = minOf(now);
  const [emps, p, lv, [q], [pend], fl, wl, vis] = await multi(env,
    ["SELECT id, name, role, position FROM employees WHERE active = 1 AND role != 'manager' ORDER BY role, name"],
    ['SELECT employee_id, kind, at, in_zone FROM punches WHERE day = ?', day],
    ["SELECT employee_id FROM leaves WHERE status = 'approved' AND date_from <= ? AND date_to >= ?", day, day],
    ['SELECT SUM(status < 2) AS open, SUM(status < 2 AND requested_at < ?) AS over FROM quotes', now - c.slaMs],
    [`SELECT (SELECT COUNT(*) FROM ot_requests WHERE status='pending') AS ot,
    (SELECT COUNT(*) FROM leaves WHERE status='pending') AS leaves, (SELECT COUNT(*) FROM audits WHERE status='pending') AS audits,
    (SELECT COUNT(*) FROM device_requests WHERE status='pending') AS devices, (SELECT COUNT(*) FROM access_requests WHERE status='pending') AS access`],
    ["SELECT flags FROM ot_requests WHERE status='pending'"],
    ["SELECT body FROM reports WHERE day = ? AND type = 'wl'", day],
    ['SELECT org_type, COUNT(*) AS n FROM visits WHERE day = ? GROUP BY org_type', day]);
  const rows = emps.map((e) => {
    const mine = p.filter((x) => x.employee_id === e.id), pin = mine.find((x) => x.kind === 'in'), pout = mine.find((x) => x.kind === 'out');
    let st, cls;
    if (lv.some((l) => l.employee_id === e.id)) { st = 'ลา'; cls = 'c-info'; }
    else if (!pin) {
      const off = !c.workdays.includes(new Date(now + BKK).getUTCDay());
      if (off) { st = 'วันหยุด'; cls = 'c-idle'; } else if (nowMin > c.start) { st = 'ยังไม่ลงเวลา'; cls = 'c-bad'; } else { st = 'รอเข้างาน'; cls = 'c-idle'; }
    }
    else if (minOf(pin.at) > c.start) { st = `มาสาย ${durTH(minOf(pin.at) - c.start)}`; cls = 'c-warn'; }
    else { st = pout ? 'ออกงานแล้ว' : e.role === 'driver' ? 'ปฏิบัติงานนอกสถานที่' : 'ตรงเวลา'; cls = 'c-ok'; }
    return { ...e, in: pin?.at || null, out: pout?.at || null, inZone: pin?.in_zone, status: st, cls };
  });
  const flagged = fl.filter((o) => JSON.parse(o.flags || '[]').length).length;
  const sum = Object.fromEntries(WL_KEYS.map((k) => [k, 0]));
  for (const r of wl) { const cc = JSON.parse(r.body).counts || {}; for (const k of WL_KEYS) sum[k] += cc[k] || 0; }
  return json({ day, rows, quotes: q, pending: { ...pend, otFlagged: flagged }, workload: sum, wlReports: wl.length, visits: Object.fromEntries(vis.map((v) => [v.org_type, v.n])) });
};
A.reports = async ({ env }) => {
  const rows = await all(env, `SELECT r.*, e.name FROM reports r JOIN employees e ON e.id = r.employee_id WHERE r.day >= ? ORDER BY r.at DESC LIMIT 200`, dayOf(Date.now() - 6 * DAY_MS));
  return json({ reports: rows.map((r) => ({ ...r, body: JSON.parse(r.body) })) });
};
A.people = async ({ env, url }) => {
  const role = url.searchParams.get('role');
  return json({ people: await all(env, 'SELECT id, name, role FROM employees WHERE active = 1 AND (? IS NULL OR role = ?) ORDER BY name', role || null, role || null) });
};

// ---------- cron 17:00 ----------
async function daily(env) {
  const c = cfg(env), now = Date.now(), day = dayOf(now);
  if (c.workdays.includes(new Date(now + BKK).getUTCDay())) {
    for (const e of await all(env, "SELECT id FROM employees WHERE active = 1 AND role = 'office'")) {
      if (await one(env, "SELECT 1 FROM reports WHERE employee_id = ? AND day = ? AND type = 'wl'", e.id, day)) continue;
      const w = await one(env, 'SELECT counts FROM workload WHERE employee_id = ? AND day = ?', e.id, day);
      const counts = cleanCounts(w ? JSON.parse(w.counts) : {});
      await run(env, 'INSERT OR REPLACE INTO reports (employee_id, day, type, body, auto, at) VALUES (?,?,?,?,1,?)', e.id, day, 'wl', JSON.stringify({ counts, missing: !w }), now);
      if (w) await run(env, 'UPDATE workload SET sent_at = ?, auto = 1 WHERE employee_id = ? AND day = ?', now, e.id, day);
    }
    for (const e of await all(env, "SELECT id FROM employees WHERE active = 1 AND role = 'sales'")) {
      if (await one(env, "SELECT 1 FROM reports WHERE employee_id = ? AND day = ? AND type = 'daily'", e.id, day)) continue;
      const s = await visitSummary(env, e.id, day);
      await run(env, 'INSERT INTO reports (employee_id, day, type, body, auto, at) VALUES (?,?,?,?,1,?)', e.id, day, 'daily', JSON.stringify({ ...s, note: '' }), now);
    }
  }
  // ลบเซลฟี่เกินระยะเวลาเก็บ (PDPA) และข้อมูลชั่วคราว
  const cutoff = dayOf(now - c.retention * DAY_MS);
  await blobDeleteSelfiesBefore(env, cutoff);
  await env.DB.batch([
    env.DB.prepare('UPDATE audits SET photo_key = NULL WHERE photo_key < ?').bind('selfie/' + cutoff),
    env.DB.prepare('UPDATE punches SET selfie_key = NULL WHERE selfie_key < ?').bind('selfie/' + cutoff),
    env.DB.prepare('DELETE FROM challenges WHERE expires < ?').bind(now - DAY_MS),
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
    env.DB.prepare('DELETE FROM access_requests WHERE created_at < ?').bind(now - 30 * DAY_MS),
  ]);
}

// ---------- notifications (in-app + Web Push) ----------
const fDay = (d) => { const [, m, dd] = d.split('-').map(Number); return `${dd}/${m}`; };
async function idsByRole(env, ...roles) {
  return (await all(env, `SELECT id FROM employees WHERE active = 1 AND role IN (${roles.map(() => '?').join(',')})`, ...roles)).map((r) => r.id);
}
async function notify(env, ids, msg) {
  const fresh = [];
  for (const id of [...new Set(ids)]) {
    const r = await run(env, 'INSERT OR IGNORE INTO notifications (employee_id, title, body, url, tag, at) VALUES (?,?,?,?,?,?)',
      id, msg.title, msg.body || '', msg.url || '/', msg.tag || null, Date.now());
    if (r.meta.changes) fresh.push(id);
  }
  if (fresh.length) await pushTo(env, fresh, msg);
  return fresh.length;
}
// กุญแจ Web Push: ใช้ค่าจาก secret ถ้ามี ไม่เช่นนั้นสร้างอัตโนมัติครั้งแรกแล้วเก็บใน D1
let vapidCache = null;
async function getVapid(env) {
  if (vapidCache) return vapidCache;
  if (env.VAPID_PRIVATE_JWK && env.VAPID_PUBLIC_KEY) return (vapidCache = { privateJwk: env.VAPID_PRIVATE_JWK, publicKey: env.VAPID_PUBLIC_KEY });
  let row = await one(env, "SELECT value FROM settings WHERE key = 'vapid'");
  if (!row) {
    await run(env, "INSERT OR IGNORE INTO settings (key, value) VALUES ('vapid', ?)", JSON.stringify(await generateVapid()));
    row = await one(env, "SELECT value FROM settings WHERE key = 'vapid'");
  }
  return (vapidCache = JSON.parse(row.value));
}
async function pushTo(env, ids, msg) {
  if (!ids.length) return;
  const vapid = await getVapid(env);
  const subs = await all(env, `SELECT * FROM push_subscriptions WHERE employee_id IN (${ids.map(() => '?').join(',')})`, ...ids);
  await Promise.all(subs.map(async (s) => {
    let st = 0;
    try { st = await sendPush(s, { title: msg.title, body: msg.body || '', url: msg.url || '/', tag: msg.tag || undefined }, { jwk: vapid.privateJwk, subject: env.VAPID_SUBJECT || 'mailto:admin@example.com' }); } catch (e) { console.error('push', e); }
    if (st === 404 || st === 410) await run(env, 'DELETE FROM push_subscriptions WHERE id = ?', s.id);
    else if (st >= 200 && st < 300) await run(env, 'UPDATE push_subscriptions SET last_ok = ?, fails = 0 WHERE id = ?', Date.now(), s.id);
    else { console.error('push status', st, new URL(s.endpoint).host); await run(env, 'UPDATE push_subscriptions SET fails = fails + 1 WHERE id = ?', s.id); }
  }));
}
const later = (ctx, p) => ctx.exec.waitUntil(p.catch((e) => console.error('notify', e)));
const toManagers = async (env, msg) => notify(env, await idsByRole(env, 'manager'), msg);

A.subscribe = async ({ env, me, body }) => {
  const ep = str(body.endpoint, 1000), p = str(body.keys?.p256dh, 200), a = str(body.keys?.auth, 100);
  const okUrl = /^https:\/\//.test(ep) || (env.DEV_PUSH === '1' && /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(ep));
  if (!okUrl || !p || !a) bad('ข้อมูลการแจ้งเตือนไม่ถูกต้อง');
  await run(env, `INSERT INTO push_subscriptions (employee_id, endpoint, p256dh, auth, device, created_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(endpoint) DO UPDATE SET employee_id = excluded.employee_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device, fails = 0`,
  me.id, ep, p, a, str(body.device, 60), Date.now());
  return json({ ok: true });
};
A.unsubscribe = async ({ env, me, body }) => {
  await run(env, 'DELETE FROM push_subscriptions WHERE endpoint = ? AND employee_id = ?', str(body.endpoint, 1000), me.id);
  return json({ ok: true });
};
A.pushTest = async ({ env, me }) => {
  const n = (await one(env, 'SELECT COUNT(*) AS n FROM push_subscriptions WHERE employee_id = ?', me.id)).n;
  if (!n) bad('เครื่องนี้ยังไม่ได้เปิดการแจ้งเตือน');
  const t0 = Date.now();
  await notify(env, [me.id], { title: 'ทดสอบการแจ้งเตือน', body: `สวัสดีคุณ${me.name.split(' ')[0]} การแจ้งเตือนของ LBP Workforce ใช้งานได้แล้ว`, url: '/' });
  // รายงานผลจริงจากผู้ให้บริการ push ไม่ใช่แค่ว่าสั่งส่งแล้ว
  const okN = (await one(env, 'SELECT COUNT(*) AS n FROM push_subscriptions WHERE employee_id = ? AND last_ok >= ?', me.id, t0)).n;
  if (!okN) bad('ส่งไม่ถึงเครื่องนี้ ปิดแอปแล้วเปิดใหม่ จากนั้นลองอีกครั้ง');
  return json({ ok: true, message: 'ส่งถึงเครื่องแล้ว ควรเห็นแจ้งเตือนภายในไม่กี่วินาที' });
};
A.notifications = async ({ env, me }) => {
  const rows = await all(env, 'SELECT id, title, body, url, at, read_at FROM notifications WHERE employee_id = ? ORDER BY at DESC LIMIT 50', me.id);
  return json({ notifications: rows });
};
A.readNotifications = async ({ env, me }) => {
  await run(env, 'UPDATE notifications SET read_at = ? WHERE employee_id = ? AND read_at IS NULL', Date.now(), me.id);
  return json({ ok: true });
};

// ---------- งานตั้งเวลา (cron ทุก 5 นาที) ----------
async function once(env, name, day) {
  return (await run(env, 'INSERT OR IGNORE INTO jobs (name, day, at) VALUES (?,?,?)', name, day, Date.now())).meta.changes > 0;
}
async function cronTick(env, now = Date.now()) {
  const c = cfg(env), day = dayOf(now), m = minOf(now);
  const workday = c.workdays.includes(new Date(now + BKK).getUTCDay());
  const done = [];
  if (workday && m >= c.start + 5 && m < c.start + 120 && (await once(env, 'remind-in', day))) {
    const rows = await all(env, `SELECT e.id FROM employees e WHERE e.active = 1 AND e.role != 'manager'
      AND NOT EXISTS (SELECT 1 FROM punches p WHERE p.employee_id = e.id AND p.day = ? AND p.kind = 'in')
      AND NOT EXISTS (SELECT 1 FROM leaves l WHERE l.employee_id = e.id AND l.status = 'approved' AND l.date_from <= ? AND l.date_to >= ?)
      AND EXISTS (SELECT 1 FROM credentials c WHERE c.employee_id = e.id AND c.revoked = 0)`, day, day, day);
    await notify(env, rows.map((r) => r.id), { title: 'ยังไม่สแกนเข้างาน', body: `เลยเวลา ${min2hm(c.start)} แล้ว แตะเพื่อสแกนเข้างาน`, url: '/#clock', tag: 'remind-in-' + day });
    done.push('remind-in:' + rows.length);
  }
  // พักเที่ยงเกินเวลา
  const brk = await all(env, `SELECT p.employee_id FROM punches p WHERE p.day = ? AND p.kind = 'brk' AND p.at < ?
    AND NOT EXISTS (SELECT 1 FROM punches b WHERE b.employee_id = p.employee_id AND b.day = p.day AND b.kind = 'back')`, day, now - c.lunch * 60e3);
  for (const r of brk) await notify(env, [r.employee_id], { title: 'พักเที่ยงครบเวลาแล้ว', body: `ครบ ${c.lunch} นาที อย่าลืมสแกนกลับเข้างาน`, url: '/#clock', tag: 'lunch-' + day });
  // ใบเสนอราคาใกล้ / เกินเวลา
  const qs = await all(env, 'SELECT id, code, customer, requested_at FROM quotes WHERE status < 2 AND requested_at < ?', now - c.slaMs * 0.75);
  if (qs.length) {
    const office = await idsByRole(env, 'office'), mgr = await idsByRole(env, 'manager');
    for (const q of qs) {
      await notify(env, office, { title: 'ใบเสนอราคาใกล้เกินเวลา', body: `${q.code} · ${q.customer}`, url: '/#quotes', tag: 'qsla-' + q.id });
      if (now - q.requested_at > c.slaMs) await notify(env, mgr, { title: 'ใบเสนอราคาเกินเวลา', body: `${q.code} · ${q.customer} รอมาแล้วเกิน ${c.slaMs / 3600e3} ชม.`, url: '/#quotes', tag: 'qover-' + q.id });
    }
  }
  if (m >= c.end && (await once(env, 'daily', day))) { await daily(env); done.push('daily'); }
  if (workday && m >= c.end + 30 && m < c.end + 180 && (await once(env, 'remind-out', day))) {
    const rows = await all(env, `SELECT DISTINCT p.employee_id FROM punches p WHERE p.day = ? AND p.kind = 'in'
      AND NOT EXISTS (SELECT 1 FROM punches o WHERE o.employee_id = p.employee_id AND o.day = p.day AND o.kind = 'out')`, day);
    await notify(env, rows.map((r) => r.employee_id), { title: 'ยังไม่สแกนออกงาน', body: 'ถ้าเลิกงานแล้ว แตะเพื่อสแกนออกงาน', url: '/#clock', tag: 'remind-out-' + day });
    done.push('remind-out:' + rows.length);
  }
  return done;
}

// ---------- router ----------
const M = ['manager'], STAFF = ['office', 'manager'];
const routes = [
  ['GET', /^\/api\/setup$/, A.setupStatus, false],
  ['POST', /^\/api\/setup$/, A.setup, false],
  ['POST', /^\/api\/auth\/invite$/, A.inviteOptions, false],
  ['POST', /^\/api\/auth\/register$/, A.register, false],
  ['POST', /^\/api\/auth\/login-options$/, A.loginOptions, false],
  ['POST', /^\/api\/auth\/login$/, A.login, false],
  ['POST', /^\/api\/auth\/logout$/, A.logout, false],
  ['POST', /^\/api\/auth\/pin$/, A.pinLogin, false],
  ['POST', /^\/api\/access\/start$/, A.accessStart, false],
  ['POST', /^\/api\/access\/finish$/, A.accessFinish, false],
  ['POST', /^\/api\/access\/clear$/, A.accessClear, false],
  ['GET', /^\/api\/access$/, A.accessList, M],
  ['POST', /^\/api\/access\/(\d+)\/decide$/, A.decideAccess, M],
  ['POST', /^\/api\/signup$/, A.setSignup, M],
  ['POST', /^\/api\/auth\/link-options$/, A.linkOptions, true],
  ['POST', /^\/api\/auth\/link-code$/, A.linkCode, true],
  ['POST', /^\/api\/auth\/link$/, A.linkLogin, false],
  ['GET', /^\/api\/me$/, A.me, true],
  ['GET', /^\/api\/stats$/, A.stats, true],
  ['POST', /^\/api\/punch\/options$/, A.punchOptions, true],
  ['POST', /^\/api\/punch$/, A.punch, true],
  ['GET', /^\/api\/stops$/, A.stops, ['driver', 'manager']],
  ['POST', /^\/api\/stops$/, A.addStop, M],
  ['POST', /^\/api\/stops\/(\d+)\/delete$/, A.delStop, M],
  ['POST', /^\/api\/stops\/(\d+)\/arrive$/, A.arrive, ['driver']],
  ['POST', /^\/api\/stops\/(\d+)\/done$/, A.stopDone, ['driver']],
  ['GET', /^\/api\/ot$/, A.ot, ['driver', 'manager']],
  ['POST', /^\/api\/ot\/(\d+)\/decide$/, A.decideOT, M],
  ['GET', /^\/api\/contacts$/, A.contacts, ['sales', 'office', 'manager']],
  ['POST', /^\/api\/contacts\/transfer$/, A.transferContacts, M],
  ['GET', /^\/api\/visits$/, A.visits, ['sales', 'manager']],
  ['POST', /^\/api\/visits$/, A.addVisit, ['sales']],
  ['POST', /^\/api\/reports\/daily$/, A.dailyReport, ['sales']],
  ['GET', /^\/api\/quotes$/, A.quotes, ['sales', 'office', 'manager']],
  ['POST', /^\/api\/quotes$/, A.addQuote, ['sales']],
  ['POST', /^\/api\/quotes\/(\d+)\/take$/, A.takeQuote, STAFF],
  ['POST', /^\/api\/quotes\/(\d+)\/send$/, A.sendQuote, STAFF],
  ['POST', /^\/api\/quotes\/(\d+)\/confirm$/, A.confirmQuote, ['sales']],
  ['GET', /^\/api\/workload$/, A.workload, ['office']],
  ['POST', /^\/api\/workload$/, A.saveWorkload, ['office']],
  ['POST', /^\/api\/workload\/send$/, A.sendWorkload, ['office']],
  ['GET', /^\/api\/leaves$/, A.leaves, true],
  ['POST', /^\/api\/leaves$/, A.addLeave, ['office', 'driver', 'sales']],
  ['POST', /^\/api\/leaves\/(\d+)\/decide$/, A.decideLeave, M],
  ['GET', /^\/api\/audits$/, A.audits, M],
  ['POST', /^\/api\/audits\/(\d+)\/decide$/, A.decideAudit, M],
  ['GET', /^\/api\/photo\/(.+)$/, A.photo, true],
  ['POST', /^\/api\/device-requests$/, A.requestDevice, ['office', 'driver', 'sales']],
  ['GET', /^\/api\/device-requests$/, A.deviceRequests, M],
  ['POST', /^\/api\/device-requests\/(\d+)\/decide$/, A.decideDevice, M],
  ['GET', /^\/api\/employees$/, A.employees, M],
  ['POST', /^\/api\/employees$/, A.addEmployee, M],
  ['POST', /^\/api\/employees\/(\d+)\/invite$/, A.reinvite, M],
  ['POST', /^\/api\/employees\/(\d+)\/active$/, A.setActive, M],
  ['POST', /^\/api\/employees\/(\d+)\/resign$/, A.resign, M],
  ['POST', /^\/api\/employees\/(\d+)\/role$/, A.setRole, M],
  ['GET', /^\/api\/people$/, A.people, true],
  ['POST', /^\/api\/push\/subscribe$/, A.subscribe, true],
  ['POST', /^\/api\/push\/unsubscribe$/, A.unsubscribe, true],
  ['POST', /^\/api\/push\/test$/, A.pushTest, true],
  ['GET', /^\/api\/notifications$/, A.notifications, true],
  ['POST', /^\/api\/notifications\/read$/, A.readNotifications, true],
  ['POST', /^\/api\/test\/clear$/, A.clearTest, M],
  ['GET', /^\/api\/settings$/, A.settings, M],
  ['POST', /^\/api\/settings$/, A.saveSettings, M],
  ['GET', /^\/api\/dashboard$/, A.dashboard, M],
  ['GET', /^\/api\/reports$/, A.reports, M],
];

export default {
  async fetch(req, env, exec) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      await ensureSchema(env);
      if (req.method !== 'GET') {
        const o = req.headers.get('origin');
        if (!o || o !== url.origin) throw new HttpError(403, 'คำขอไม่ได้มาจากหน้าเว็บของระบบ');
      }
      for (const [method, re, handler, roles] of routes) {
        if (method !== req.method) continue;
        const mt = url.pathname.match(re);
        if (!mt) continue;
        const cx = await context(req, env);
        const ctx = { req, env: cx.env, exec, url, params: mt.slice(1), body: {} };
        if (req.method !== 'GET') {
          if (+(req.headers.get('content-length') || 0) > 4_000_000) throw new HttpError(413, 'ข้อมูลใหญ่เกินไป');
          ctx.body = await req.json().catch(() => ({})) || {};
        }
        if (roles !== false) {
          ctx.me = cx.me;
          // ผู้จัดการทดลองใช้ในบทบาทอื่น: ได้สิทธิ์เท่าบทบาทนั้น ใช้ข้อมูลในชื่อผู้จัดการเอง (ล้างได้ที่ /api/test/clear)
          const as = req.headers.get('x-act-as');
          if (ctx.me?.role === 'manager' && as && as !== 'manager' && STEPS[as]) ctx.me = { ...ctx.me, role: as, real: 'manager' };
          if (!ctx.me) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
          if (Array.isArray(roles) && !roles.includes(ctx.me.role)) throw new HttpError(403, 'ไม่มีสิทธิ์ใช้งานส่วนนี้');
        }
        return await handler(ctx);
      }
      throw new HttpError(404, 'ไม่พบ API');
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่' }, 500);
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(ensureSchema(env).then(() => withSettings(env)).then((e) => cronTick(e, event.scheduledTime || Date.now()))); },
};
