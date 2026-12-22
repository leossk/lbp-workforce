'use strict';
// LBP Workforce — frontend (vanilla JS) เชื่อมกับ Worker API
{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const WA = window.SimpleWebAuthnBrowser;
const TZ = 'Asia/Bangkok';
const MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const hmOf = (ms) => (ms ? new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }) : '--:--');
const minOf = (ms) => { const [h, m] = hmOf(ms).split(':'); return +h * 60 + +m; };
const min2hm = (m) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
const dayISO = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const fD = (s) => { const [, m, d] = s.split('-').map(Number); return d + ' ' + MS[m - 1]; };
const whenOf = (ms) => (dayISO(ms) === dayISO() ? hmOf(ms) : fD(dayISO(ms)) + ' ' + hmOf(ms));
const thDate = () => new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
const dur = (m) => { m = Math.round(m); if (m < 60) return m + ' นาที'; return Math.floor(m / 60) + ' ชม.' + (m % 60 ? ' ' + (m % 60) + ' นาที' : ''); };
const el = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); if (m < 60) return m + ' นาที'; const h = Math.floor(m / 60); if (h < 24) return h + ' ชม. ' + (m % 60) + ' นาที'; return Math.floor(h / 24) + ' วัน ' + (h % 24) + ' ชม.'; };
const photoUrl = (k) => '/api/photo/' + encodeURIComponent(k);

const P = { clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', truck: '<path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.7 2.6 3 5.2"/>', file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', check: '<path d="M20 6L9 17l-5-5"/>', inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>', face: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 15c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>', dev: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>', srv: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>', send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>', finger: '<path d="M12 10a2 2 0 0 0-2 2c0 1-.1 2.5-.3 4M14 13.1c0 2.4 0 6.4-1 8.9M17.3 21c.1-.6.4-2.3.5-3M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .1-5.4 0-6M5 19.5c.5-1.5 1-4.5 1-7.5a6 6 0 0 1 .3-2M8.6 22c.2-.7.5-1.3.6-2M9 6.8a6 6 0 0 1 9 5.2v2"/>', hosp: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v6M9 10h6M10 21v-4h4v4"/>', gov: '<path d="M3 10l9-6 9 6M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18"/>', city: '<path d="M3 21V9l6-3v15M9 21V4l8 4v13M21 21V12l-4-2M13 9v.01M13 13v.01M13 17v.01M2 21h20"/>', out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>', pinpad: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 8h.01M12 8h.01M15.5 8h.01M8.5 12h.01M12 12h.01M15.5 12h.01M12 16h.01"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', mark: '<path d="M12 22s-8-7-8-12.5a8 8 0 0 1 16 0C20 15 12 22 12 22z" fill="currentColor"/><circle cx="12" cy="9.5" r="2.6" fill="#fff" stroke="none"/>', aim: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', next: '<path d="M9 5l7 7-7 7"/>', share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>' };
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

const ROLE_VIEWS = { office: ['clock', 'workload', 'quotes', 'leave'], driver: ['clock', 'route', 'leave'], sales: ['clock', 'visits', 'quotes', 'leave'], manager: ['dash', 'approve', 'quotes', 'reports', 'staff'] };
const VIEWS = { clock: ['ลงเวลา', 'clock'], route: ['จุดส่งของ', 'truck'], visits: ['เยี่ยมลูกค้า', 'users'], quotes: ['เสนอราคา', 'file'], workload: ['Workload', 'chart'], leave: ['การลา', 'cal'], dash: ['ภาพรวม', 'home'], approve: ['อนุมัติ', 'check'], reports: ['รายงาน', 'inbox'], staff: ['พนักงาน', 'users'] };
const ROLE_TH = { office: 'Office', driver: 'พนักงานขับรถ', sales: 'Sales', manager: 'ผู้จัดการ' };
const KIND_TH = { in: 'เข้างาน', brk: 'พักเที่ยง', back: 'กลับเข้างาน', out: 'ออกงาน' };
const ORG = { hosp: { n: 'โรงพยาบาล', ic: 'hosp', c: 'c-info', ph: 'เช่น รพ.ชุมชน, รพ.สต.', dp: ['ห้องปฏิบัติการ (Lab)', 'เภสัชกรรม', 'พัสดุ', 'กลุ่มการพยาบาล', 'ผู้อำนวยการ'] }, sao: { n: 'อบต.', ic: 'gov', c: 'c-ok', ph: 'เช่น อบต.หนองบัว', dp: ['สำนักปลัด', 'กองคลัง (งานพัสดุ)', 'กองสาธารณสุขและสิ่งแวดล้อม', 'กองการศึกษา (ศูนย์พัฒนาเด็กเล็ก)', 'นายก อบต.'] }, muni: { n: 'เทศบาล', ic: 'city', c: 'c-warn', ph: 'เช่น เทศบาลเมือง', dp: ['กองสาธารณสุขและสิ่งแวดล้อม', 'กองคลัง (งานพัสดุ)', 'สำนักปลัดเทศบาล', 'กองการศึกษา', 'นายกเทศมนตรี'] } };
const WL = [['do', 'ออกใบส่งของ', 'รายการ'], ['inv', 'ออกใบกำกับภาษี / ใบแจ้งหนี้', 'รายการ'], ['po', 'ออกใบจัดซื้อ', 'รายการ'], ['acc', 'รายงานบัญชี', 'รายการ'], ['bid', 'Bidding / ยื่นประมูล', 'งาน'], ['bank', 'ธุรกรรมทางธนาคาร', 'ครั้ง'], ['field', 'ติดต่องานนอกสถานที่', 'ครั้ง'], ['cheque', 'เก็บเช็ค / ประสานงานลูกค้า', 'ครั้ง'], ['debt', 'ติดตามทวงถามหนี้', 'ครั้ง']];
const LEAVE_TYPES = ['ลาป่วย', 'ลากิจ', 'ลาพักร้อน'];

let ME = null, M = null, VIEW = null, RT = 0, QF = 'open', CF = 'all', CQ = '', VT = 'today', ST = 'people', PV = null, VD = { ty: 'hosp' }, WLC = null, wlTimer = 0, WLN = 0, wlWait = false;
const S = {}; // cache ของ view ปัจจุบัน

// ---------- infra ----------
// ผู้จัดการทดลองใช้ในบทบาทอื่น — จำไว้เฉพาะรอบที่เปิดแอปนี้
let ACT = null; try { ACT = sessionStorage.getItem('act'); } catch (e) { /* ignore */ }
function setAct(v) { ACT = v; try { if (v) sessionStorage.setItem('act', v); else sessionStorage.removeItem('act'); } catch (e) { /* ignore */ } CACHE = {}; ME_P = null; for (const k in DIRTY) delete DIRTY[k]; }
async function api(path, body, method) {
  let r;
  try { r = await fetch('/api' + path, {
    method: method || (body !== undefined ? 'POST' : 'GET'),
    headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(ACT && !path.startsWith('/test') ? { 'x-act-as': ACT } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  }); } catch (e) { throw new Error('เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
  if (body !== undefined) { ME_P = null; }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith('/auth') && !path.startsWith('/punch')) { const was = !!ME; if ($('#login').hidden) showLogin(); if (was) $('#lgmsg').textContent = 'หมดเวลาใช้งานแล้ว กรุณาเข้าสู่ระบบอีกครั้ง'; throw new Error(j.error || 'กรุณาเข้าสู่ระบบ'); }
  if (!r.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')');
  return j;
}
function toast(m, bad) {
  const t = $('#toast');
  t.innerHTML = (bad ? ic('alert', 20) : '') + `<span>${esc(m)}</span>`; delete t.dataset.seen;
  t.classList.toggle('bad', !!bad); t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), bad ? 5500 : 3200);
}
const waErr = (e) => (e && e.name === 'NotAllowedError' ? 'ยกเลิกการยืนยันตัวตน หรือหมดเวลา' : e && e.name === 'InvalidStateError' ? 'เครื่องนี้ลงทะเบียนไว้แล้ว' : (e && e.message) || 'เกิดข้อผิดพลาด');
function getPos() {
  return new Promise((res) => {
    if (!navigator.geolocation) return res({});
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
      () => res({}), { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 });
  });
}
function shrink(file, max, q = 0.75) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const z = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * z); c.height = Math.round(im.height * z);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', q));
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('เปิดรูปไม่ได้')); };
    im.src = u;
  });
}
const devLabel = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(u) ? 'iPad' : /Android/.test(u) ? 'มือถือ Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows PC' : 'อุปกรณ์'; };
const stChip = (s) => ({ pending: '<span class="chip c-warn">รออนุมัติ</span>', approved: '<span class="chip c-ok">อนุมัติ</span>', rejected: '<span class="chip c-bad">ไม่อนุมัติ</span>', ok: '<span class="chip c-ok">ถูกคน</span>', bad: '<span class="chip c-bad">ผิดปกติ</span>' }[s] || '');

// ---------- login ----------
function showLogin() {
  ME = null; ME_P = null; CACHE = {}; $('#view').dataset.view = $('#view').dataset.html = ''; closeMap(); $('#app').hidden = true; $('#login').hidden = false; closeSheet();
  const ok = !!window.PublicKeyCredential;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('#pc').open = true;
  $('#btn-login').innerHTML = `${ic('finger', 22)} เข้าสู่ระบบ`;
  $('#lgmsg').textContent = ok ? '' : 'เบราว์เซอร์นี้ไม่รองรับ passkey กรุณาใช้ Safari (iPhone) หรือ Chrome (Android) รุ่นล่าสุด';
  loadLogin();
}
// หน้าเข้าสู่ระบบปรับตามเครื่อง: มี PIN, รออนุมัติ, เปิดรับสมัคร หรือมาจากลิงก์/QR
let LG = null;
const inApp = () => /\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
async function loadLogin(poll) {
  let r; try { r = await api('/setup'); } catch (e) { return; }
  if (ME) return;
  const was = LG?.access?.status; LG = r;
  $('#firstrun').hidden = !r.needed; $('#normal').hidden = r.needed;
  $('#pinbox').hidden = !r.pin; if (r.pin) $('#pinhi').textContent = `สวัสดี คุณ${r.pin.split(' ')[0]}`;
  $('#btn-login').hidden = !!r.pin || r.access?.status === 'pending' || (r.access?.status === 'approved' && r.access.method === 'pin'); $('#btn-signup').hidden = !r.signup || !!r.access;
  const a = r.access, box = $('#accbox'); box.hidden = !a;
  if (a) box.innerHTML = a.status === 'pending' ? `<h2>รอผู้จัดการอนุมัติ</h2><p>ส่งคำขอของ ${esc(a.name)} แล้ว หน้านี้จะเปลี่ยนเองเมื่ออนุมัติ</p><button class="btn sec" data-act="accclear">ยกเลิกคำขอ</button>`
    : a.status === 'approved' ? `<h2>อนุมัติแล้ว</h2><p>${a.method === 'pin' ? 'ใส่ PIN ที่ตั้งไว้เพื่อเข้าใช้งาน' : 'แตะ เข้าสู่ระบบ ได้เลย'}</p>`
      : `<h2>คำขอไม่ได้รับอนุมัติ</h2><p>ติดต่อผู้จัดการ แล้วส่งคำขอใหม่ได้</p><button class="btn sec" data-act="accclear">รับทราบ</button>`;
  if (poll && was === 'pending' && a?.status === 'approved') toast('ผู้จัดการอนุมัติแล้ว');
  const q = new URLSearchParams(location.search), want = q.has('join') ? 'new' : q.get('access') === 'device' ? 'device' : null;
  if (want && !poll) {
    history.replaceState(null, '', location.pathname);
    if (a?.status === 'pending' || r.needed) return;
    if (want === 'new' && !r.signup) $('#lgmsg').textContent = 'ขณะนี้ปิดรับสมัคร ติดต่อผู้จัดการ'; else openAccess(want);
  }
}
setInterval(() => { if (!ME && !document.hidden && LG?.access?.status === 'pending') loadLogin(true); }, 8000);
let AF = { kind: 'new', method: 'passkey' };
async function openAccess(kind) {
  const face = !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
  AF = { kind, method: face ? 'passkey' : 'pin' };
  const mb = (v, i, t) => `<button type="button" data-act="afm" data-v="${v}" class="${AF.method === v ? 'on' : ''}" aria-pressed="${AF.method === v}" ${v === 'passkey' && !face ? 'disabled' : ''}>${ic(i, 22)}<span>${t}</span></button>`;
  openSheet(`${shHead(kind === 'new' ? 'สมัครเป็นพนักงานใหม่' : 'ขอใช้เครื่องนี้')}
  <p class="note">${kind === 'new' ? 'กรอกแล้วส่ง ผู้จัดการจะอนุมัติให้ ไม่ต้องใช้รหัส' : 'ใช้เมื่อเปลี่ยนมือถือ ลืม PIN หรือใช้ Face ID ไม่ได้ เมื่อผู้จัดการอนุมัติ เครื่องเดิมจะใช้ไม่ได้'}</p>
  <label class="f">ชื่อ–นามสกุล<input id="a-name" autocomplete="name"></label>
  <label class="f">เบอร์โทร<input id="a-phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="08xxxxxxxx"></label>
  ${kind === 'new' ? `<label class="f">ตำแหน่ง<select id="a-role"><option value="">เลือกตำแหน่ง</option><option value="office">Office</option><option value="driver">พนักงานขับรถ</option><option value="sales">Sales</option></select></label>` : ''}
  <div class="f"><span>วิธีเข้าใช้งาน</span><div class="roles">${mb('passkey', 'finger', 'Face ID หรือ<br>ลายนิ้วมือ')}${mb('pin', 'pinpad', 'PIN 6 หลัก')}</div>${face ? '' : `<small>${inApp() ? 'แอปแชทใช้ Face ID ไม่ได้ เปิดลิงก์นี้ใน Safari หรือ Chrome หรือใช้ PIN แทน' : 'เครื่องหรือเบราว์เซอร์นี้ใช้ Face ID ไม่ได้ ใช้ PIN แทนได้เลย'}</small>`}</div>
  <div id="a-pins" class="stack" ${AF.method === 'pin' ? '' : 'hidden'}><div class="f2"><label class="f">ตั้ง PIN<input id="a-pin" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off"></label><label class="f">ใส่ PIN อีกครั้ง<input id="a-pin2" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off"></label></div>
  <small>ใช้ได้เฉพาะเครื่องนี้ และต้องถ่ายเซลฟี่ทุกครั้งที่ลงเวลา</small>${isIOS() && !standalone() ? '<p class="note w">ถ้าจะใช้แอปจากหน้าจอโฮม ให้เพิ่มไปยังหน้าจอโฮมก่อน แล้วส่งคำขอจากแอปนั้น ไม่เช่นนั้นต้องขออนุมัติซ้ำ</p>' : ''}</div>
  <small>ระบบบันทึกตำแหน่ง GPS และอาจขอถ่ายเซลฟี่ตอนลงเวลา ผู้จัดการเท่านั้นที่เห็นรูป</small><button class="btn big" data-act="sv-access">ส่งคำขอ</button>`);
}
async function sendAccess() {
  const g = (id) => $('#' + id)?.value.trim(), p = $('#a-pin'), p2 = $('#a-pin2');
  if (!/^(0|\+?66)\d{8,9}$/.test(g('a-phone').replace(/[\s-]/g, ''))) { fieldErr($('#a-phone'), 'กรอกเบอร์ 9–10 หลัก'); $('#a-phone').focus(); return; }
  if (AF.method === 'pin') {
    if (!/^\d{6}$/.test(p.value)) { fieldErr(p, 'ต้องเป็นตัวเลข 6 หลัก'); p.focus(); return; }
    if (/^(\d)\1+$/.test(p.value) || '01234567890 09876543210'.includes(p.value)) { fieldErr(p, 'เดาง่ายเกินไป'); p.focus(); return; }
    if (p.value !== p2.value) { fieldErr(p2, 'PIN ไม่ตรงกัน'); p2.focus(); return; }
  }
  const r = await api('/access/start', { kind: AF.kind, method: AF.method, name: g('a-name'), phone: g('a-phone'), role: g('a-role'), pin: AF.method === 'pin' ? p.value : undefined, device: devLabel() });
  if (r.options) {
    let response;
    try { response = await WA.startRegistration({ optionsJSON: r.options }); } catch (e) { throw new Error(waErr(e) + ' ลองใหม่ หรือเลือก PIN แทน'); }
    await api('/access/finish', { challengeId: r.challengeId, response });
  }
  closeSheet(); await loadLogin(); toast('ส่งคำขอถึงผู้จัดการแล้ว'); scrollTo({ top: 0 });
}
async function pinLogin() {
  const i = $('#pin'); $('#lgmsg').textContent = '';
  if (pinLogin.busy) return;
  pinLogin.busy = true;
  try { await api('/auth/pin', { pin: i.value }); await afterLogin(); } catch (e) { $('#lgmsg').textContent = e.message; i.focus(); } finally { pinLogin.busy = false; i.value = ''; }
}
async function afterLogin() { if (LG?.access) await api('/access/clear', {}).catch(() => {}); LG = null; await boot(); }
async function doFirstRun() {
  $('#lgmsg').textContent = '';
  const name = $('#fr-name').value.trim(), code = $('#fr-code').value.trim();
  if (!name) { $('#lgmsg').textContent = 'กรอกชื่อผู้จัดการ'; return; }
  if (!code) { $('#lgmsg').textContent = 'กรอกรหัสตั้งค่า (SETUP_CODE) ที่ตั้งไว้ใน Cloudflare'; $('#fr-code').focus(); return; }
  try {
    const r = await api('/setup', { name, code });
    $('#invite').value = r.code; $('#firstrun').hidden = true; $('#normal').hidden = false; $('#join').open = true;
    await doRegister();
  } catch (e) { $('#lgmsg').textContent = e.message; }
}
async function doLogin() {
  $('#lgmsg').textContent = '';
  try {
    const { challengeId, options } = await api('/auth/login-options', {});
    const response = await WA.startAuthentication({ optionsJSON: options });
    await api('/auth/login', { challengeId, response });
    await afterLogin();
  } catch (e) { $('#lgmsg').textContent = waErr(e); }
}
async function doRegister() {
  const code = $('#invite').value.trim();
  if (!code) { $('#lgmsg').textContent = 'ใส่รหัสเชิญที่ได้รับจากผู้จัดการ'; return; }
  $('#lgmsg').textContent = '';
  try {
    const { challengeId, options, name } = await api('/auth/invite', { code });
    const response = await WA.startRegistration({ optionsJSON: options });
    await api('/auth/register', { challengeId, response, device: devLabel() });
    $('#invite').value = '';
    toast(`ลงทะเบียนเครื่องของ ${name} แล้ว`);
    await boot();
  } catch (e) { $('#lgmsg').textContent = waErr(e); }
}

async function pcLogin() {
  $('#lgmsg').textContent = '';
  try { await api('/auth/link', { code: $('#pccode').value, device: devLabel() }); $('#pccode').value = ''; await boot(); } catch (e) { $('#lgmsg').textContent = e.message; }
}
async function boot() {
  try { M = await getMe(); } catch (e) { return; }
  ME = M.me; $('#login').hidden = true; $('#app').hidden = false;
  const h = location.hash.slice(1);
  if (ROLE_VIEWS[ME.role].includes(h)) VIEW = h;
  if (!ROLE_VIEWS[ME.role].includes(VIEW)) VIEW = ROLE_VIEWS[ME.role][0];
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  render();
}

// ---------- shell ----------
const DIRTY = {}; // ข้อความที่พิมพ์ค้างไว้ในหน้า ไม่ให้หายเมื่อหน้ารีเฟรช
const nb = (v) => (v === 'approve' && M.pending ? `<span class="badge">${M.pending}</span>` : '');
function drawNav() {
  const views = ROLE_VIEWS[ME.role];
  for (const [id, s] of [['#snav', 21], ['#bnav', 23]]) $(id).innerHTML = views.map((v) => `<button class="${VIEW === v ? 'on' : ''}" data-go="${v}" ${VIEW === v ? 'aria-current="page"' : ''}>${ic(VIEWS[v][1], s)}<span>${VIEWS[v][0]}</span>${nb(v)}</button>`).join('');
  const t = ME.real === 'manager' && ME.role !== 'manager';
  $('#acting').hidden = !t;
  if (t) $('#acting').innerHTML = `<span>ทดลองเป็น <b>${ROLE_TH[ME.role]}</b></span><button class="link" data-role="manager">เลิกทดลอง</button>`;
  $('#who').innerHTML = bellBtn() + `<button class="icb av" data-act="me" aria-label="บัญชีของ ${esc(ME.name)}">${esc(ME.name[0])}</button>`;
}
async function render() {
  document.title = `${VIEWS[VIEW][0]} | LBP Workforce`;
  const my = ++RT;
  drawNav();
  if (location.hash.slice(1) !== VIEW) history.replaceState(null, '', '#' + VIEW);
  // แสดงข้อมูลล่าสุดที่เคยโหลดทันที แล้วค่อยแทนที่ด้วยข้อมูลใหม่
  const v = $('#view'), key = [VIEW, VT, ST, QF, CF, CQ, S.stDriver, S.stDay].join('|'), old = CACHE[key];
  const put = (html) => {
    v.innerHTML = html; v.dataset.html = key;
    for (const id in DIRTY) { const e = document.getElementById(id); if (e && v.contains(e)) e.value = DIRTY[id]; }
    tick(); drawPreview();
  };
  if (v.dataset.html !== key) { if (old) put(old); else if (v.dataset.view !== VIEW) v.innerHTML = '<div class="skel"></div><div class="skel"></div>'; }
  document.body.classList.add('busy');
  try {
    const html = await V[VIEW]();
    if (my !== RT) return;
    const k2 = [VIEW, VT, ST, QF, CF, CQ, S.stDriver, S.stDay].join('|');
    if (html !== CACHE[k2] || v.dataset.html !== k2) { CACHE[k2] = html; v.dataset.html = key; put(html); v.dataset.html = k2; }
    v.dataset.view = VIEW;
  } catch (e) { if (my === RT && ME) { if (old) toast(e.message); else { v.dataset.html = ''; v.innerHTML = `<div class="card empty"><b>โหลดข้อมูลไม่ได้</b>${esc(e.message)}<button class="btn sec" data-go="${VIEW}">ลองใหม่</button></div>`; } } }
  if (my === RT) document.body.classList.remove('busy');
}
let CACHE = {}, ME_P = null, ME_T = 0;
// /me ถูกใช้หลายที่: เรียกซ้ำภายใน 2 วินาทีใช้ผลเดิม
const getMe = () => { if (!ME_P || Date.now() - ME_T > 2000) { ME_T = Date.now(); ME_P = api('/me'); ME_P.catch(() => { ME_P = null; }); } return ME_P; };
function setMe2(m) { M = m; ME = m.me; VIEW = ROLE_VIEWS[ME.role][0]; $('#view').dataset.view = ''; render(); scrollTo({ top: 0 }); }
let lastMin = -1;
function tick() {
  const mn = Math.floor(Date.now() / 60000);
  const l = $('#lunch');
  if (l) { const m = Math.floor((Date.now() - +l.dataset.brk) / 60000), lim = M.config.lunch; l.textContent = m > lim ? `พักเกินเวลา ${m - lim} นาที` : `พักเที่ยงอยู่ เหลือ ${lim - m} นาที`; l.className = 'chip ' + (m > lim ? 'c-bad' : 'c-warn'); }
  if (mn !== lastMin && $('#arcs')) { $('#arcs').innerHTML = dayArcs().svg; $('#nowt').textContent = hmOf(Date.now()); }
  lastMin = mn;
  document.querySelectorAll('[data-since]').forEach((e) => { const end = +e.dataset.end; e.textContent = (end ? 'ใช้เวลา ' : 'รอ ') + el((end || Date.now()) - +e.dataset.since); });
}
setInterval(tick, 1000);
const bellBtn = () => `<button class="icb bell" data-act="bell" aria-label="การแจ้งเตือน ${M.unread || 0} รายการใหม่">${ic('bell', 21)}${M.unread ? `<span class="badge">${M.unread > 99 ? '99+' : M.unread}</span>` : ''}</button>`;
const setMe = (m) => { M = m; drawNav(); };
const refreshBell = drawNav;

// ชิ้นส่วนหน้าจอ
const hd = (t, sub, act = '') => `<div class="hd"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${act}</div>`;
const card = (t, body, right = '') => `<section class="card"><div class="ch"><h2>${t}</h2>${right}</div>${body}</section>`;
const lk = (attr, icon, t, sub, end = '') => `<li><button class="lk" ${attr}><span class="ico">${ic(icon)}</span><span class="m"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span>${end}${ic('next', 18)}</button></li>`;
const strip = (a) => `<div class="strip">${a.map((x) => `<div><b class="n ${x[2] || ''}">${x[0]}</b><small>${x[1]}</small></div>`).join('')}</div>`;
const empty = (t, sub = '') => `<div class="empty"><b>${t}</b>${sub}</div>`;
const segs = (attr, cur, a) => `<div class="seg">${a.map((x) => `<button class="${cur === x[0] ? 'on' : ''}" ${attr}="${x[0]}" aria-pressed="${cur === x[0]}">${x[1]}</button>`).join('')}</div>`;
const shHead = (t) => `<div class="ch"><h2>${t}</h2><button class="link" data-act="close">ปิด</button></div>`;

// ---------- Web Push ----------
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
let SYNC = 0;
async function pushState() {
  if (!M.vapidPublicKey) return 'off';
  if (isIOS() && !standalone()) return 'ios-install';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    let sub = reg && (await reg.pushManager.getSubscription());
    if (sub && Notification.permission === 'granted') {
      // ครั้งแรกของการเปิดแอปแต่ละรอบ: ส่งข้อมูลเครื่องให้เซิร์ฟเวอร์อีกครั้ง และสมัครใหม่ถ้ากุญแจไม่ตรง
      if (!M.pushCount || SYNC !== ME.id) {
        SYNC = ME.id;
        const k = sub.options?.applicationServerKey, want = unb64u(M.vapidPublicKey);
        if (k && String(new Uint8Array(k)) !== String(want)) { await sub.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want }); }
        await api('/push/subscribe', { ...sub.toJSON(), device: devLabel() }).catch(() => { SYNC = 0; });
      }
      return 'on';
    }
  } catch (e) { /* ignore */ }
  return 'ask';
}
function pushBanner(st) {
  if (st !== 'ask' && st !== 'ios-install') return '';
  return `<div class="banner">${ic('bell', 22)}<div><b>เปิดรับการแจ้งเตือน</b><small>${ME.role === 'manager' ? 'รู้ทันทีเมื่อมีรายการรออนุมัติ' : 'ระบบเตือนเมื่อลืมสแกนหรือมีงานใหม่'}</small></div><button class="btn sm" data-act="${st === 'ask' ? 'pushon' : 'pushhelp'}">เปิด</button></div>`;
}
const PUSH_TXT = {
  on: ['เปิดอยู่', '<button class="btn sm sec" data-act="pushtest">ส่งทดสอบ</button>'],
  ask: ['ยังไม่ได้เปิด', '<button class="btn sm" data-act="pushon">เปิด</button>'],
  'ios-install': ['ต้องเพิ่มแอปไว้หน้าจอโฮมก่อน', '<button class="btn sm" data-act="pushhelp">วิธีเปิด</button>'],
  denied: ['ถูกปิดไว้ในการตั้งค่าของเครื่อง', '<button class="btn sm sec" data-act="pushhelp">วิธีเปิด</button>'],
  unsupported: ['เบราว์เซอร์นี้ไม่รองรับ ใช้ Safari บน iPhone หรือ Chrome บน Android', ''], off: ['ระบบยังไม่พร้อม', ''],
};
async function pushHelp() {
  const st = await pushState();
  const li = (a) => `<ol class="stops">${a.map((x, i) => `<li><span class="k">${i + 1}</span><span>${x}</span></li>`).join('')}</ol>`;
  openSheet(shHead('เปิดการแจ้งเตือน') + (st === 'denied'
    ? li(isIOS() ? ['เปิดแอป <b>การตั้งค่า</b> ของ iPhone', 'แตะ <b>การแจ้งเตือน</b> แล้วเลือก <b>LBP</b>', 'เปิด <b>อนุญาตการแจ้งเตือน</b>'] : ['แตะไอคอนหน้าที่อยู่เว็บด้านบน', 'เลือก <b>สิทธิ์</b> แล้วเลือก <b>การแจ้งเตือน</b>', 'เลือก <b>อนุญาต</b> แล้วรีเฟรชหน้านี้'])
    : li([`แตะปุ่มแชร์ ${ic('share', 18)} ของ Safari`, 'เลือก <b>เพิ่มไปยังหน้าจอโฮม</b> แล้วแตะ เพิ่ม', 'เปิดแอป <b>LBP</b> จากหน้าจอโฮม เข้าสู่ระบบ แล้วแตะ <b>เปิด</b> ที่แถบแจ้งเตือน']) + '<small>ต้องใช้ iOS 16.4 ขึ้นไป</small>'));
}
async function showMe() {
  setMe(await getMe());
  const p = PUSH_TXT[await pushState()], c = M.config;
  openSheet(`${shHead(esc(ME.name))}<p style="color:var(--mute);margin-top:-14px">${esc(ME.position || ROLE_TH[ME.role])}</p>
  <ul class="rows"><li><span class="ico">${ic('bell')}</span><span class="m"><b>การแจ้งเตือน</b><small>${p[0]}</small></span>${p[1]}</li>
  <li><span class="ico">${ic('dev')}</span><span class="m"><b>เครื่องที่ใช้สแกน</b><small>${esc(M.device?.label || 'เครื่องนี้')}${ME.pin ? ' เข้าด้วย PIN' : ''}</small></span>${ME.linked || ME.real === 'manager' ? '' : M.deviceRequest === 'pending' ? '<span class="chip c-warn">รออนุมัติ</span>' : '<button class="btn sm sec" data-act="devreq">ขอเปลี่ยน</button>'}</li>
  ${ME.linked ? '' : `<li><span class="ico">${ic('srv')}</span><span class="m"><b>เข้าใช้บนคอมพิวเตอร์</b><small>รับรหัสไปพิมพ์บนคอม</small></span><button class="btn sm sec" data-act="pccode">ขอรหัส</button></li>`}</ul>
  ${ME.real !== 'manager' ? '' : `<div class="trybox"><b>ทดลองใช้ในบทบาทอื่น</b><div class="roles">${Object.keys(ROLE_VIEWS).map((k) => `<button class="${ME.role === k ? 'on' : ''}" data-role="${k}" aria-pressed="${ME.role === k}">${ic({ office: 'file', driver: 'truck', sales: 'pin', manager: 'home' }[k], 22)}<span>${ROLE_TH[k]}</span></button>`).join('')}</div>
  <small>ทำได้ทุกอย่างเหมือนพนักงานจริง ข้อมูลบันทึกในชื่อคุณ${M.me.canClear ? ' ล้างก่อนเริ่มใช้งานจริง' : ''}</small>${M.me.canClear ? '<button class="btn sm sec" data-act="cleartest">ล้างข้อมูลทดสอบของฉัน</button>' : ''}</div>`}
  <details><summary>ระบบยืนยันตัวตนอย่างไร</summary><ul><li>ตรวจตำแหน่ง GPS ทุกครั้งที่สแกน เขตบริษัทคือรัศมี ${c.officeR} เมตร</li><li>${ME.pin ? 'บัญชีนี้เข้าด้วย PIN จึงถ่ายเซลฟี่ทุกครั้งที่ลงเวลา' : c.punchFace ? 'ใช้ Face ID หรือลายนิ้วมือทุกครั้งที่ลงเวลา' : 'ใช้ Face ID หรือลายนิ้วมือตอนเข้าสู่ระบบ จากนั้นลงเวลาได้เลย ครบ ' + c.sessionH + ' ชั่วโมงระบบจะออกให้เอง'} บริษัทไม่ได้รับและไม่เก็บข้อมูลใบหน้า</li><li>สุ่มถ่ายเซลฟี่ประมาณ ${Math.round(c.selfieRate * 100)}% ของการสแกน และทุกครั้งที่อยู่นอกเขตหรือไม่มี GPS รูปลบอัตโนมัติเมื่อครบกำหนด</li><li>1 คนใช้ได้ 1 เครื่อง การเปลี่ยนเครื่องต้องให้ผู้จัดการอนุมัติ</li></ul></details>
  <button class="btn no full" data-act="logout">ออกจากระบบ</button>`);
}
async function enablePush() {
  const perm = await Notification.requestPermission(); // ต้องเรียกทันทีจากการแตะของผู้ใช้ (iOS)
  if (perm !== 'granted') { toast('ไม่ได้อนุญาตการแจ้งเตือน'); render(); return; }
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(M.vapidPublicKey) });
  await api('/push/subscribe', { ...sub.toJSON(), device: devLabel() });
  M.pushCount = 1; closeSheet(); toast('เปิดการแจ้งเตือนแล้ว'); render();
}
async function showNotifications() {
  const { notifications: n } = await api('/notifications');
  openSheet(`${shHead('การแจ้งเตือน')}${n.length ? `<ul class="rows">${n.map((x) => `<li class="${x.read_at ? '' : 'unread'}"><button class="lk" data-nurl="${esc(x.url || '/')}"><span class="m"><b>${esc(x.title)}</b><small>${esc(x.body || '')}</small></span><small class="end">${whenOf(x.at)}</small></button></li>`).join('')}</ul>` : empty('ยังไม่มีการแจ้งเตือน')}`);
  if (M.unread) { await api('/notifications/read', {}); M.unread = 0; refreshBell(); }
}
function openUrl(u) {
  const v = new URL(u, location.origin).hash.slice(1);
  closeSheet();
  if (ME && ROLE_VIEWS[ME.role].includes(v)) { VIEW = v; render(); scrollTo({ top: 0 }); }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', async (e) => {
  if (!ME) return;
  if (e.data?.type === 'open') openUrl(e.data.url);
  if (e.data?.type === 'push') { try { const m = await getMe(); M.unread = m.unread; refreshBell(); } catch (_) {} }
});
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (ME && v !== VIEW && ROLE_VIEWS[ME.role].includes(v)) { VIEW = v; render(); } });

// แผ่นเลื่อน: ย้ายโฟกัสเข้าไป กันแป้นพิมพ์หลุดไปหน้าหลัง และคืนโฟกัสเมื่อปิด
let OPENER = null, TOUCHED = false, ARMED = 0;
function openSheet(html) {
  const sh = $('#sheet'), was = $('#ov').classList.contains('on'), keep = was && sh.contains(document.activeElement) && document.activeElement.dataset.v;
  if (!was) OPENER = document.activeElement;
  TOUCHED = false;
  sh.innerHTML = html;
  if (!was) sh.scrollTop = 0;
  $('#ov').classList.add('on'); $('#app').inert = $('#login').inert = true;
  const h = sh.querySelector('h2');
  if (h) { h.id = 'shttl'; h.tabIndex = -1; }
  ((keep && sh.querySelector(`[data-v="${keep}"]`)) || h || sh).focus({ preventScroll: true });
}
function closeSheet() {
  const was = $('#ov').classList.contains('on'), act = OPENER?.dataset?.act;
  $('#ov').classList.remove('on'); $('#app').inert = $('#login').inert = false; PV = null; TOUCHED = false;
  if (was) (OPENER?.isConnected ? OPENER : act && document.querySelector(`#app [data-act="${act}"]`))?.focus({ preventScroll: true });
  OPENER = null;
}
// ปิดโดยผู้ใช้: ถ้าพิมพ์ค้างไว้ ให้แตะซ้ำก่อนทิ้ง
function dismiss() {
  if (PV && PV.step >= 2.5) return;
  if (TOUCHED && !PV && Date.now() - ARMED > 4000) { ARMED = Date.now(); toast('ข้อมูลยังไม่ได้บันทึก แตะอีกครั้งเพื่อทิ้ง', 1); return; }
  if (ARMED) $('#toast').classList.remove('on');
  ARMED = 0; closeSheet();
}
// ตรวจช่องที่ต้องกรอก บอกตรงช่องที่ผิดแล้วพาไปที่ช่องแรก
const NEED = {
  'sv-visit': [['v-org', 'กรอกชื่อหน่วยงาน'], ['v-fn', 'กรอกชื่อผู้ติดต่อ'], ['v-ph', 'กรอกเบอร์โทร']],
  'sv-quote': [['q-items', 'กรอกรายการสินค้าและจำนวน']],
  'sv-emp': [['e-name', 'กรอกชื่อ–นามสกุล']], addstop: [['s-name', 'กรอกชื่อลูกค้าหรือสถานที่']],
  'sv-leave': [['l-from', 'เลือกวันที่'], ['l-to', 'เลือกวันที่']],
  'sv-access': () => [['a-name', 'กรอกชื่อ–นามสกุล'], ['a-phone', 'กรอกเบอร์โทร'], ['a-role', 'เลือกตำแหน่ง']],
  'ok-access': () => [['k-role', 'เลือกตำแหน่ง'], ['k-emp', 'เลือกพนักงาน']],
  qsend: (b) => [['qn-' + b.dataset.id, 'กรอกเลขที่ใบเสนอราคา']],
};
function fieldErr(i, msg) {
  i.setAttribute('aria-invalid', 'true');
  let e = i.parentNode.querySelector('.er');
  if (!e) { e = document.createElement('small'); e.className = 'er'; i.after(e); }
  e.textContent = msg;
}
function clearErr(i) { if (i.getAttribute?.('aria-invalid')) { i.removeAttribute('aria-invalid'); i.parentNode.querySelector('.er')?.remove(); } }
function valid(b) {
  const n = NEED[b.dataset.act], bad = [];
  if (!n) return true;
  for (const [id, msg] of typeof n === 'function' ? n(b) : n) { const i = document.getElementById(id); if (i) { clearErr(i); if (!i.value.trim()) { fieldErr(i, msg); bad.push(i); } } }
  const f = $('#l-from'), t = $('#l-to');
  if (b.dataset.act === 'sv-leave' && !bad.length && t.value < f.value) { fieldErr(t, 'ต้องไม่ก่อนวันเริ่มลา'); bad.push(t); }
  bad[0]?.focus();
  return !bad.length;
}

const V = {};

// ---------- clock ----------
// วงแหวน = วันทำงานตั้งแต่เวลาเข้าถึงเวลาเลิก: น้ำเงิน = ทำงาน, แดง = สาย, ช่องว่าง = พัก
function dayArcs() {
  const p = M.punches, c = M.config, now = minOf(Date.now()), m = (k) => (p[k] ? minOf(p[k].at) : null);
  const i = m('in'), o = m('out'), b = m('brk'), k = m('back'), end = o ?? now;
  const A = Math.min(c.start, i ?? c.start), Z = Math.max(c.end, i !== null ? end : c.end);
  const pt = (d) => [140 + 124 * Math.sin((d * Math.PI) / 180), 140 - 124 * Math.cos((d * Math.PI) / 180)].map((x) => x.toFixed(1)).join(' ');
  const P0 = `M${pt(-140)}A124 124 0 1 1 ${pt(140)}`, f = (x) => ((Math.min(Z, Math.max(A, x)) - A) / (Z - A)) * 100;
  const seg = (x, y, col) => { const s = f(x), l = f(y) - s; return l < 0.4 ? '' : `<path d="${P0}" pathLength="100" stroke="${col}" stroke-dasharray="${l} 200" stroke-dashoffset="${-s}"/>`; };
  let s = `<path d="${P0}" stroke="var(--line)"/>`, w = 0;
  if (i === null) { if (M.workday && now > c.start) s += seg(c.start, now, 'var(--red)'); }
  else {
    if (i > c.start) s += seg(c.start, i, 'var(--red)');
    s += seg(i, b ?? end, 'var(--brand)'); w = (b ?? end) - i;
    if (k !== null) { s += seg(k, end, 'var(--brand)'); w += end - k; }
  }
  return { svg: s + `<text x="60" y="260">${min2hm(A)}</text><text x="220" y="260">${min2hm(Z)}</text>`, worked: Math.max(0, w) };
}
V.clock = async () => {
  const r = ME.role, today = r === 'office' ? [api('/workload'), api('/quotes?f=open')] : r === 'driver' ? [api('/stops')] : [api('/visits'), api('/quotes?f=open')];
  const [m, st, x, q] = await Promise.all([getMe(), api('/stats'), ...today]);
  setMe(m);
  const ps = await pushState(), p = m.punches, c = m.config, nx = m.steps.find((k) => !p[k]);
  const inMin = p.in ? minOf(p.in.at) : 0, late = p.in && inMin > c.start ? inMin - c.start : 0, a = dayArcs();
  const work = [];
  if (r === 'office') {
    const w = x, t = Object.values(w.counts).reduce((x, y) => x + y, 0);
    work.push(lk('data-go="quotes"', 'file', 'ใบเสนอราคา', q.kpi.open ? `รอจัดทำ ${q.kpi.open} ใบ` : 'ไม่มีใบค้าง', q.kpi.over ? `<span class="chip c-bad">เกินเวลา ${q.kpi.over}</span>` : ''));
    work.push(lk('data-go="workload"', 'chart', 'Workload วันนี้', t ? `บันทึกแล้ว ${t} รายการ` : 'ยังไม่ได้บันทึก', w.sentAt ? '<span class="chip c-ok">ส่งแล้ว</span>' : ''));
  }
  if (r === 'driver') {
    const s = x.stops, d = s.filter((y) => y.done_at).length, n = s.find((y) => !y.done_at);
    work.push(lk('data-go="route"', 'truck', !s.length ? 'ยังไม่มีใบงานวันนี้' : n ? esc(n.name) : 'ส่งของครบทุกจุดแล้ว', !s.length ? 'จะแจ้งเตือนเมื่อผู้จัดการเพิ่มจุดส่ง' : n ? `จุดถัดไป${n.plan_time ? ' นัด ' + n.plan_time + ' น.' : ''}` : '', s.length ? `<span class="chip">${d}/${s.length} จุด</span>` : ''));
  }
  if (r === 'sales') {
    const v = x, rdy = q.quotes.filter((x) => x.status === 2).length;
    work.push(lk('data-go="visits"', 'pin', 'เยี่ยมลูกค้า', v.visits.length ? `วันนี้ ${v.visits.length} ราย` : 'ยังไม่มีการเช็คอินวันนี้'));
    work.push(lk('data-go="quotes"', 'file', 'ใบเสนอราคา', `กำลังดำเนินการ ${q.quotes.length} ใบ`, rdy ? `<span class="chip c-ok">พร้อมรับ ${rdy}</span>` : ''));
  }
  const used = Object.values(st.used).reduce((x, y) => x + y, 0);
  return `<section class="day"><h1>สวัสดี คุณ${esc(ME.name.split(' ')[0])}</h1><small>${thDate()} <time id="nowt">${hmOf(Date.now())}</time> น.</small>
  <div class="ring"><svg class="g" viewBox="0 0 280 264" role="img" aria-label="ทำงานแล้ว ${dur(a.worked)}"><g id="arcs">${a.svg}</g></svg>
  ${nx && ME.linked ? `<div class="go fin"><span>ลงเวลาบนมือถือ</span><small>คอมใช้ดูข้อมูลและทำงานอื่น</small></div>` : nx ? `<button class="go ${nx === 'out' && minOf(Date.now()) < c.end ? 'early' : ''}" data-act="punch" data-k="${nx}">${ic('finger', 54)}<span>${nx === 'in' ? 'สแกนเข้างาน' : nx === 'out' ? 'สแกนออกงาน' : nx === 'brk' ? 'สแกนพักเที่ยง' : 'สแกนกลับเข้างาน'}</span></button>` : `<div class="go fin">${ic('check', 40)}<span>ครบแล้ววันนี้</span><small>ทำงาน ${dur(a.worked)}</small></div>`}</div>
  ${p.brk && !p.back ? `<p class="chip c-warn" id="lunch" data-brk="${p.brk.at}"></p>` : ''}
  <div class="marks">${m.steps.map((k) => `<div class="${p[k] ? '' : 'z'}"><span>${k === 'back' ? 'กลับเข้า' : KIND_TH[k]}</span><b>${p[k] ? hmOf(p[k].at) : '–'}</b>${k === 'in' && late ? `<em>สาย ${dur(late)}</em>` : p[k]?.inZone === 0 && r !== 'sales' ? '<em>นอกเขต</em>' : ''}</div>`).join('')}</div></section>
  ${pushBanner(ps)}
  <div class="cols2">${card('งานวันนี้', `<ul class="rows">${work.join('')}</ul>`)}
  ${card('เดือนนี้', strip([[st.late, st.late ? `มาสาย รวม ${dur(st.lateMin)}` : 'มาสาย', st.late ? 'a' : ''], [st.absent, 'ขาดงาน', st.absent ? 'r' : ''], [used, 'วันลาที่ใช้ปีนี้']]))}</div>`;
};

function drawVerify() {
  if (!PV) return;
  const st = PV.step, lbl = KIND_TH[PV.kind];
  const zone = PV.distance === null || PV.distance === undefined ? 'ไม่พบสัญญาณ GPS' : PV.inZone ? 'อยู่ในเขตบริษัท' : PV.zoneRequired ? `อยู่นอกเขตบริษัท ห่าง ${PV.distance.toLocaleString()} เมตร` : 'บันทึกตำแหน่งแล้ว';
  const body = st === 0 ? `<div class="vring scan">${ic('pin', 54)}</div><h2>กำลังตรวจตำแหน่ง</h2><small>ถ้าเครื่องถาม ให้แตะ อนุญาต</small>`
    : st === 1 ? `<div class="vring">${ic('finger', 58)}</div><h2>ยืนยันว่าเป็นคุณ</h2><small>${esc(zone)}</small>${PV.err ? `<p class="chip c-bad" style="white-space:normal">${esc(PV.err)}</p>` : ''}<button class="btn big full" data-act="vpk">ใช้ Face ID หรือลายนิ้วมือ</button>`
      : st === 1.5 ? `<div class="vring scan">${ic('face', 58)}</div><h2>กำลังยืนยันตัวตน</h2><small>${esc(zone)}</small>`
        : st === 2 ? `<div class="vring">${ic('cam', 54)}</div><h2>ถ่ายเซลฟี่ 1 รูป</h2><small>${PV.reason === 'สุ่มตรวจ' ? 'ครั้งนี้ระบบสุ่มตรวจ' : esc(PV.reason)} รูปให้ผู้จัดการดูเท่านั้น</small><label class="btn big full filebtn">${ic('cam', 20)} เปิดกล้องหน้า<input type="file" accept="image/*" capture="user" data-selfie aria-label="ถ่ายเซลฟี่"></label>`
          : st === 2.5 ? `<div class="vring scan">${ic('srv', 54)}</div><h2>กำลังบันทึก</h2>`
            : `<div class="vring ok">${ic('check', 58)}</div><h2>บันทึก${lbl}แล้ว</h2>`;
  openSheet(`<div class="ch"><h2>สแกน${lbl}</h2>${st < 2.5 ? '<button class="link" data-act="close">ยกเลิก</button>' : ''}</div><div class="vf">${body}</div>`);
}
async function startPunch(kind) {
  const my = { kind, step: 0 }; PV = my; drawVerify();
  const pos = await getPos();
  if (PV !== my) return;
  try { Object.assign(my, await api('/punch/options', { kind, ...pos })); } catch (e) { if (PV === my) closeSheet(); toast(e.message, 1); render(); return; }
  if (PV !== my) return;
  if (!my.options) { if (my.selfie) { my.step = 2; drawVerify(); } else await finishPunch(); return; }
  verifyPasskey(true); // เรียก Face ID ต่อทันที ไม่ต้องแตะซ้ำ ถ้าเครื่องไม่ยอมจะแสดงปุ่มแทน
}
async function verifyPasskey(auto) {
  const my = PV; my.step = 1.5; my.err = null; drawVerify();
  try {
    const res = await WA.startAuthentication({ optionsJSON: my.options });
    if (PV !== my) return;
    my.response = res;
    if (my.selfie) { my.step = 2; drawVerify(); } else await finishPunch();
  } catch (e) { if (PV === my) { my.step = 1; my.err = auto === true ? null : waErr(e); drawVerify(); } }
}
async function finishPunch() {
  PV.step = 2.5; drawVerify();
  try {
    const r = await api('/punch', { challengeId: PV.challengeId, response: PV.response, photo: PV.photo || null });
    PV.step = 3; drawVerify();
    setTimeout(() => { closeSheet(); toast(r.message); render(); }, 700);
  } catch (e) { closeSheet(); toast(e.message, 1); render(); }
}

// ---------- map ----------
let leaf = null, MP = null, PRE = null;
function loadLeaflet() {
  return (leaf ||= new Promise((ok, no) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'leaflet/leaflet.css'; document.head.append(c);
    const j = document.createElement('script'); j.src = 'leaflet/leaflet.js'; j.onload = () => ok(window.L); j.onerror = () => { leaf = null; j.remove(); no(new Error('โหลดแผนที่ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่')); }; document.head.append(j);
  }));
}
const parseLL = (v) => { const a = String(v || '').split(','), y = parseFloat(a[0]), x = parseFloat(a[1]); return a.length === 2 && isFinite(y) && isFinite(x) && Math.abs(y) <= 85 && Math.abs(x) <= 180 ? [y, x] : null; };
const tiles = (L, m) => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(m);
const zoneStyle = { color: '#1a30bd', weight: 2, fillColor: '#1a30bd', fillOpacity: 0.14, interactive: false };
const radiusOf = () => Math.max(0, +$('#cf-r')?.value || 0);
// ภาพแผนที่ย่อในหน้าตั้งค่า
async function drawPreview() {
  const box = $('#premap'); if (!box) return;
  const L = await loadLeaflet().catch(() => null);
  if (!box.isConnected) return;
  const p = parseLL($('#cf-ll').value);
  if (!L) { box.textContent = 'โหลดแผนที่ไม่ได้'; return; }
  if (!p) return;
  if (!PRE || PRE.box !== box) {
    PRE?.m.remove();
    const m = L.map(box, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, zoomAnimation: false });
    m.attributionControl.setPrefix(false); m.setView(p, 17); tiles(L, m);
    PRE = { box, m, c: L.circle(p, { radius: radiusOf(), ...zoneStyle }).addTo(m) };
  }
  PRE.c.setLatLng(p).setRadius(radiusOf());
  PRE.m.fitBounds(PRE.c.getLatLng().toBounds(Math.max(120, radiusOf() * 2.6)), { animate: false });
}
async function openMap(id, title) {
  const L = await loadLeaflet();
  let p = parseLL($('#' + id).value), z = 18;
  if (!p) { const c = await api('/settings'); p = [c.lat, c.lng]; z = 13; }
  $('#mapttl').textContent = title; $('#mpin').innerHTML = ic('mark', 46); $('#mme').innerHTML = ic('aim', 22);
  $('#mapov').hidden = false; $('#ov').inert = $('#app').inert = true; $('#mapov .link').focus();
  const m = L.map('map', { zoomControl: false }).setView(p, z); m.attributionControl.setPrefix(false); tiles(L, m);
  const c = id === 'cf-ll' && radiusOf() ? L.circle(p, { radius: radiusOf(), ...zoneStyle }).addTo(m) : null;
  m.on('move', () => c && c.setLatLng(m.getCenter()));
  MP = { m, id };
}
function closeMap() { if (MP) { MP.m.remove(); MP = null; } $('#mapov').hidden = true; $('#ov').inert = false; $('#app').inert = $('#ov').classList.contains('on'); }

// ---------- driver ----------
const durS = (m) => (m < 60 ? m + ' นาที' : `${Math.floor(m / 60)}:${pad(m % 60)} ชม.`);
function otCard(o, mgr) {
  return `<article class="card"><div class="ch"><div><h3>${mgr ? esc(o.name) : fD(o.day)}</h3><small>${mgr ? fD(o.day) + ' ' : ''}ส่งของ ${o.stops_done} จุด</small></div>${mgr && o.status === 'pending' ? '' : stChip(o.status)}</div>
  <div class="ot"><div><small>ตามเวลาสแกนออก</small><b>${durS(o.claim_min)}</b></div><div class="y"><small>ระบบรับรอง</small><b>${durS(o.cert_min)}</b></div></div>
  ${o.flags.length ? `<ul class="flags">${o.flags.map((f) => `<li>${ic('alert', 17)}<span>${esc(f)}</span></li>`).join('')}</ul>` : ''}
  <details><summary>วิธีคำนวณ</summary><ul><li>${o.last_done ? `ส่งจุดสุดท้าย ${hmOf(o.last_done)} บวกเดินทางกลับ ${o.return_min} นาที และเผื่อ 15 นาที รับรองถึง ${min2hm(o.cert_end_min)}` : 'ไม่มีจุดส่งที่ส่งเสร็จ จึงไม่มีเวลาที่รับรองได้'}</li><li>สแกนออก ${hmOf(o.out_at)}</li></ul></details>
  ${mgr && o.status === 'pending' ? `<div class="acts"><button class="btn ok" data-act="otok" data-id="${o.id}">อนุมัติ ${durS(o.cert_min)}</button><button class="btn no" data-act="otno" data-id="${o.id}">ไม่อนุมัติ</button></div>` : ''}</article>`;
}
V.route = async () => {
  const [{ stops: s }, { ot }] = await Promise.all([api('/stops'), api('/ot')]);
  const c = M.config, d = s.filter((x) => x.done_at).length, nx = s.find((x) => !x.done_at);
  let est = '';
  if (s.length) {
    const last = s[s.length - 1], ld = !nx ? Math.max(...s.map((x) => minOf(x.done_at))) : last.plan_time ? +last.plan_time.slice(0, 2) * 60 + +last.plan_time.slice(3) + 30 : null;
    if (ld !== null) { const ce = ld + last.return_min + 15, x = Math.max(0, ce - c.end); est = `<p>${x ? `ระบบรับรองได้สูงสุด <b>${dur(x)}</b> ถึงเวลา ${min2hm(ce)} น.` : `งานวันนี้จบก่อน ${min2hm(c.end)} น. จึงไม่มี OT`}</p>${nx ? '<small>ประมาณจากเวลานัดของจุดสุดท้าย</small>' : ''}`; }
  }
  const nav = nx && nx.lat !== null && nx.lng !== null ? `<a class="btn sec" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${nx.lat},${nx.lng}">นำทาง</a>` : '';
  return `${hd('จุดส่งของ', s.length ? `ส่งแล้ว ${d} จาก ${s.length} จุด` : '')}
  <div class="cols2"><div class="stack">
  ${nx ? `<section class="card now"><div><small>${nx.arr_at ? `ถึงแล้ว ${hmOf(nx.arr_at)} น.` : 'จุดถัดไป'}</small><h2>${esc(nx.name)}</h2><small>${nx.plan_time ? `นัดส่ง ${nx.plan_time} น. ` : ''}${nx.doc_no ? 'ใบส่งของ ' + esc(nx.doc_no) : ''}</small></div>
  ${nx.arr_at ? `<label class="btn big ok filebtn">${ic('cam')} ถ่ายใบส่งของที่เซ็นแล้ว<input type="file" accept="image/*" capture="environment" data-stopphoto="${nx.id}"></label><small>ถ่ายเสร็จ ระบบบันทึกว่าส่งของจุดนี้แล้ว</small>` : `<div class="acts"><button class="btn big" data-act="arr" data-id="${nx.id}">${ic('pin')} เช็คอิน</button>${nav.replace('btn sec', 'btn big sec')}</div>`}</section>` : ''}
  ${s.length ? card('ใบงานวันนี้', `<ol class="stops">${s.map((x, i) => `<li class="${x.done_at ? 'd' : x === nx ? 'x' : ''}"><span class="k">${x.done_at ? ic('check', 17) : i + 1}</span><div><b>${esc(x.name)}</b><small>${x.done_at ? `ถึง ${hmOf(x.arr_at)} ส่งเสร็จ ${hmOf(x.done_at)}` : x.plan_time ? `นัด ${x.plan_time} น.` : 'ไม่ระบุเวลานัด'}</small>${x.arr_dist !== null && x.arr_dist > c.stopR ? `<span class="chip c-bad">เช็คอินห่างจุด ${x.arr_dist.toLocaleString()} ม.</span>` : ''}</div></li>`).join('')}</ol>`) : `<section class="card">${empty('ยังไม่มีใบงานวันนี้', 'ระบบจะแจ้งเตือนเมื่อผู้จัดการเพิ่มจุดส่ง')}</section>`}</div>
  <div class="stack">${card('OT วันนี้', `${est || '<p>คำนวณเมื่อมีใบงาน</p>'}<details><summary>OT คิดอย่างไร</summary><ul><li>เวลาส่งของจุดสุดท้าย บวกเวลาเดินทางกลับ และเผื่อ 15 นาที ไม่ได้ใช้เวลาที่กดออกงาน</li><li>เช็คอินต้องอยู่ในรัศมี ${c.stopR} เมตรของลูกค้า และมีรูปใบส่งของที่เซ็นแล้ว</li><li>สแกนออกงานที่บริษัท ถ้าอยู่นอกเขตต้องถ่ายเซลฟี่</li><li>ระบบส่งคำขอให้เองเมื่อสแกนออก ผู้จัดการอนุมัติก่อนจ่าย</li></ul></details>`)}
  ${ot.length ? `<h2>OT ที่ผ่านมา</h2>${ot.map((o) => otCard(o, false)).join('')}` : ''}</div></div>`;
};

// ---------- sales ----------
const ctItem = (c) => `<li><span class="ini">${esc(c.first_name[0])}</span><div class="m"><b>${esc(c.first_name + ' ' + (c.last_name || ''))}</b><small>${esc(c.org)}${c.dept ? ', ' + esc(c.dept) : ''}</small><small>${esc(c.phone || '')} ผู้ดูแล ${esc(c.owner || '-')}</small></div>${c.phone ? `<a class="icb" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}" aria-label="โทรหา ${esc(c.first_name)}">${ic('phone')}</a>` : ''}</li>`;
const ctList = (a) => a.map(ctItem).join('') || empty('ไม่พบรายชื่อ', 'รายชื่อเพิ่มเองเมื่อเช็คอินเยี่ยมลูกค้า');
async function loadContacts() { const r = await api(`/contacts?type=${CF === 'all' ? '' : CF}&q=${encodeURIComponent(CQ)}`); S.contacts = r; return r; }
V.visits = async () => {
  const [{ visits: v, reportAt }, ct] = await Promise.all([api('/visits'), loadContacts()]);
  const vc = (t) => v.filter((x) => x.org_type === t).length;
  const top = hd('เยี่ยมลูกค้า', '', `<button class="btn big" data-act="visit">${ic('pin')} เช็คอินที่ลูกค้า</button>`) + segs('data-vt', VT, [['today', 'วันนี้'], ['book', 'รายชื่อลูกค้า']]);
  if (VT === 'book') return `${top}<input class="in" id="csearch" type="search" placeholder="ค้นหาชื่อ หน่วยงาน เบอร์โทร" value="${esc(CQ)}" aria-label="ค้นหาลูกค้า">
  ${segs('data-cf', CF, [['all', 'ทั้งหมด'], ...Object.entries(ORG).map(([k, o]) => [k, `${o.n} ${ct.counts[k] || 0}`])])}<section class="card"><ul class="rows" id="clist">${ctList(ct.contacts)}</ul></section>`;
  return `${top}<div class="cols2">
  ${card(`เช็คอินแล้ว ${v.length} ราย`, v.length ? `<ul class="rows">${v.map((x) => `<li><time>${hmOf(x.at)}</time><div class="m"><b>${esc(x.org)}</b><small>${esc(x.person)}${x.topic ? ', ' + esc(x.topic) : ''}</small></div><span class="chip ${x.result === 'ไม่สนใจ' ? '' : x.result === 'ขอใบเสนอราคา' ? 'c-info' : 'c-ok'}">${esc(x.result)}</span></li>`).join('')}</ul>` : empty('ยังไม่มีการเช็คอินวันนี้', 'แตะ เช็คอินที่ลูกค้า เมื่อถึงหน่วยงาน'))}
  ${card('รายงานประจำวัน', `${strip(Object.entries(ORG).map(([k, o]) => [vc(k), o.n]))}<label class="f">เพิ่มเติม หรือแผนพรุ่งนี้<textarea id="dr-note" placeholder="เช่น นัดสาธิตสินค้าพรุ่งนี้ 10:00"></textarea></label><button class="btn sec" data-act="report">${reportAt ? 'ส่งรายงานอีกครั้ง' : 'ส่งรายงาน'}</button>`, reportAt ? `<span class="chip c-ok">ส่งแล้ว ${hmOf(reportAt)}</span>` : '<small>ส่งเอง 17:00</small>')}</div>`;
};
function drawVisit() {
  const vt = VD.ty, o = ORG[vt];
  openSheet(`${shHead('เช็คอินเยี่ยมลูกค้า')}
  <div class="f"><span>ประเภทหน่วยงาน</span><div class="tyseg">${Object.entries(ORG).map(([k, x]) => `<button type="button" class="${vt === k ? 'on' : ''}" data-act="vty" data-v="${k}" aria-pressed="${vt === k}">${ic(x.ic, 22)}<span>${x.n}</span></button>`).join('')}</div></div>
  <label class="f">ชื่อหน่วยงาน<input id="v-org" list="orgs" value="${esc(VD.org)}" placeholder="${o.ph}"></label>
  <datalist id="orgs">${[...new Set((S.contacts?.contacts || []).filter((c) => c.org_type === vt).map((c) => c.org))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
  <datalist id="depts">${o.dp.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
  <div class="f2"><label class="f">ชื่อ<input id="v-fn" value="${esc(VD.fn)}" autocomplete="off"></label><label class="f">นามสกุล<input id="v-ln" value="${esc(VD.ln)}" autocomplete="off"></label></div>
  <div class="f2"><label class="f">เบอร์โทร<input id="v-ph" type="tel" inputmode="tel" value="${esc(VD.ph)}" placeholder="08x-xxx-xxxx"></label><label class="f">แผนก<input id="v-dept" list="depts" value="${esc(VD.dept)}" placeholder="เช่น ${esc([...o.dp].sort((a, b) => a.length - b.length)[0])}" autocomplete="off"></label></div>
  <label class="f">สินค้า / เรื่องที่เสนอ<input id="v-topic" value="${esc(VD.topic)}"></label>
  <label class="f">ผลการเข้าพบ<select id="v-res">${['สนใจ', 'ขอใบเสนอราคา', 'นัดครั้งถัดไป', 'ไม่สนใจ'].map((x) => `<option ${VD.res === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
  <small>ถ้าเลือก ขอใบเสนอราคา ระบบส่งคำขอให้ Office ทันที</small>
  <button class="btn big" data-act="sv-visit">บันทึกเช็คอิน</button>`);
}
const readVisit = () => { for (const [k, id] of [['org', 'v-org'], ['fn', 'v-fn'], ['ln', 'v-ln'], ['ph', 'v-ph'], ['dept', 'v-dept'], ['topic', 'v-topic'], ['res', 'v-res']]) { const e = document.getElementById(id); if (e) VD[k] = e.value; } };

// ---------- quotes ----------
function qCard(q, slaMs) {
  const end = q.sent_at || 0, e = (end || Date.now()) - q.requested_at, cls = e > slaMs ? 'c-bad' : e > slaMs * 0.5 ? 'c-warn' : 'c-ok';
  const staff = ME.role === 'office' || ME.role === 'manager', fn = (n) => esc(String(n || '').split(' ')[0]);
  const now = [`รอ Office รับเรื่อง`, `${fn(q.taker)} กำลังจัดทำ`, `ส่งแล้ว รอ ${fn(q.sales)} ยืนยันรับ`, 'ปิดงานแล้ว'][q.status];
  const log = [['ขอโดย', q.sales, q.requested_at], ['รับเรื่องโดย', q.taker, q.taken_at], ['ส่งโดย', q.sender, q.sent_at], ['ยืนยันรับโดย', q.sales, q.confirmed_at]].filter((x) => x[2]);
  let act = '';
  if (staff && q.status === 0) act = `<button class="btn" data-act="qtake" data-id="${q.id}">รับเรื่อง</button>`;
  if (staff && q.status === 1) act = `<label class="f">เลขที่ใบเสนอราคา<input id="qn-${q.id}" autocomplete="off"></label><button class="btn" data-act="qsend" data-id="${q.id}">ส่งให้ ${fn(q.sales)}</button>`;
  if (ME.role === 'sales' && q.status === 2) act = `<button class="btn ok" data-act="qconf" data-id="${q.id}">ยืนยันว่าได้รับแล้ว</button>`;
  return `<article class="card"><div class="ch"><b>${now}</b><span class="chip ${cls}" data-since="${q.requested_at}" data-end="${end}"></span></div>
  <div class="trk ${q.status === 3 ? 'e' : ''}" role="img" aria-label="ขั้นที่ ${q.status + 1} จาก 4">${[0, 1, 2, 3].map((i) => `<i class="${i <= q.status ? 'on' : ''}"></i>`).join('')}</div>
  <div><h2>${esc(q.customer)}</h2><p>${esc(q.items)}</p><small>ต้องการ${esc(q.need || '-')} เลขที่ ${esc(q.code)}${q.quote_no ? ' / ' + esc(q.quote_no) : ''}</small></div>${act}
  <details><summary>ประวัติ</summary><ul class="log">${log.map((x) => `<li><span>${x[0]} ${esc(x[1] || '')}</span><time>${whenOf(x[2])}</time></li>`).join('')}</ul></details></article>`;
}
V.quotes = async () => {
  const { quotes, kpi, slaMs } = await api('/quotes?f=' + QF), h = slaMs / 3600e3;
  return `${hd('ใบเสนอราคา', '', ME.role === 'sales' ? `<button class="btn big" data-act="newquote">${ic('plus')} ขอใบเสนอราคา</button>` : '')}
  <section class="card">${strip([[kpi.open || 0, 'รอจัดทำ'], [kpi.over || 0, `เกิน ${h} ชม.`, kpi.over ? 'r' : ''], [!kpi.avg ? '–' : kpi.avg < 3600e3 ? Math.max(1, Math.round(kpi.avg / 60e3)) : (kpi.avg / 3600e3).toFixed(1), kpi.avg && kpi.avg < 3600e3 ? 'นาทีต่อใบ' : 'ชม. ต่อใบ']])}</section>
  ${segs('data-qf', QF, [['open', 'กำลังทำ'], ['done', 'ปิดแล้ว'], ['all', 'ทั้งหมด']])}
  <div class="grid">${quotes.map((q) => qCard(q, slaMs)).join('') || `<section class="card">${empty('ไม่มีใบเสนอราคาในหมวดนี้')}</section>`}</div>`;
};

// ---------- workload ----------
V.workload = async () => {
  const n0 = WLN, w = await api('/workload');
  if (WLN === n0 && !wlWait) WLC = { ...w.counts }; // ถ้ากดระหว่างโหลด ให้ยึดตัวเลขบนจอ
  S.wl = w;
  const tot = WL.reduce((a, x) => a + (WLC[x[0]] || 0), 0);
  const hist = []; for (let i = 6; i >= 0; i--) { const d = dayISO(Date.now() - i * 864e5), h = w.history.find((x) => x.day === d); hist.push([d, i === 0 ? tot : h ? h.total : 0]); }
  const mx = Math.max(...hist.map((h) => h[1]), 1);
  return `${hd('Workload วันนี้', 'แตะ + ทุกครั้งที่ทำงานเสร็จ ระบบบันทึกให้ทันที')}
  <section class="card"><ul class="rows">${WL.map((x) => { const n = WLC[x[0]] || 0; return `<li class="stp"><div class="m"><b>${x[1]}</b></div><button class="${n ? '' : 'z'}" data-act="wl" data-k="${x[0]}" data-d="-1" aria-label="ลด ${x[1]}">−</button><span class="v ${n ? '' : 'z'}" id="wl-${x[0]}">${n}</span><button data-act="wl" data-k="${x[0]}" data-d="1" aria-label="เพิ่ม ${x[1]}">+</button></li>`; }).join('')}</ul></section>
  <div class="sendbar"><div><b><span id="wltot">${tot}</span> รายการ</b><small>${w.sentAt ? `ส่งแล้ว ${hmOf(w.sentAt)}` : 'ส่งเอง 17:00'}</small></div><button class="btn" data-act="wlsend">${w.sentAt ? 'ส่งอีกครั้ง' : 'ส่งผู้จัดการ'}</button></div>
  ${card('7 วันล่าสุด', `<div class="week">${hist.map((h, i) => `<div class="${i === 6 ? 't' : ''}"><b>${h[1]}</b><i style="--h:${(h[1] / mx) * 65}%"></i><span>${i === 6 ? 'วันนี้' : new Date(h[0] + 'T12:00:00+07:00').toLocaleDateString('th-TH', { weekday: 'short', timeZone: TZ })}</span></div>`).join('')}</div>`)}`;
};

// ---------- leave ----------
const span = (l) => fD(l.date_from) + (l.date_to !== l.date_from ? ' – ' + fD(l.date_to) : '');
V.leave = async () => {
  const [st, { leaves }] = await Promise.all([api('/stats'), api('/leaves')]);
  return `${hd('การลา', '', `<button class="btn big" data-act="newleave">${ic('plus')} ยื่นใบลา</button>`)}
  <div class="cols2">${card('วันลาคงเหลือปีนี้', strip(LEAVE_TYPES.map((k) => [st.balance[k] - st.used[k], `${k}<br>จาก ${st.balance[k]} วัน`])))}
  ${card('เดือนนี้', strip([[st.late, st.late ? `มาสาย รวม ${dur(st.lateMin)}` : 'มาสาย', st.late ? 'a' : ''], [st.absent, 'ขาดงาน', st.absent ? 'r' : '']]))}</div>
  ${card('ใบลาของฉัน', leaves.length ? `<ul class="rows">${leaves.map((l) => `<li><div class="m"><b>${esc(l.type)} ${l.days} วัน</b><small>${span(l)}, ${esc(l.reason)}</small></div>${stChip(l.status)}</li>`).join('')}</ul>` : empty('ยังไม่มีใบลา'))}`;
};
function drawLeave() {
  const t = dayISO();
  openSheet(`${shHead('ยื่นใบลา')}
  <label class="f">ประเภทการลา<select id="l-type">${LEAVE_TYPES.map((x) => `<option>${x}</option>`).join('')}</select></label>
  <div class="f2"><label class="f">ตั้งแต่วันที่<input id="l-from" type="date" value="${t}"></label><label class="f">ถึงวันที่<input id="l-to" type="date" value="${t}"></label></div>
  <label class="f">ช่วงเวลา<select id="l-half"><option>เต็มวัน</option><option>ครึ่งวันเช้า</option><option>ครึ่งวันบ่าย</option></select></label>
  <label class="f">เหตุผล<textarea id="l-reason"></textarea></label>
  <label class="f">แนบรูปเอกสาร (เช่น ใบรับรองแพทย์)<input id="l-file" type="file" accept="image/*"></label>
  <button class="btn big" data-act="sv-leave">ส่งใบลา</button>`);
}

// ---------- manager ----------
V.dash = async () => {
  const [d, m] = await Promise.all([api('/dashboard'), getMe()]);
  setMe(m);
  const ps = await pushState(), pe = d.pending, q = d.quotes, cnt = (k) => d.rows.filter((r) => r.cls === k).length;
  const todo = [], chip = (n, c = 'c-warn') => `<span class="chip ${c}">${n}</span>`;
  if (!m.siteSet) todo.push(lk('data-act="toset"', 'pin', 'ตั้งตำแหน่งบริษัท', 'ตอนนี้ยังเป็นตำแหน่งตัวอย่าง ทุกคนจะถูกนับว่าอยู่นอกเขต', chip('ต้องทำ', 'c-bad')));
  if (!d.rows.length) todo.push(lk('data-go="staff"', 'users', 'เพิ่มพนักงานคนแรก', 'ออกรหัสเชิญให้พนักงานลงทะเบียนมือถือ'));
  if (q.over) todo.push(lk('data-go="quotes"', 'file', 'ใบเสนอราคาเกินเวลา', 'ดูว่าค้างที่ใคร', chip(q.over, 'c-bad')));
  if (pe.ot) todo.push(lk('data-go="approve"', 'truck', 'OT พนักงานขับรถ', pe.otFlagged ? `${pe.otFlagged} รายการมีข้อสังเกต` : 'ไม่พบความผิดปกติ', chip(pe.ot)));
  if (pe.leaves) todo.push(lk('data-go="approve"', 'cal', 'ใบลา', '', chip(pe.leaves)));
  if (pe.audits) todo.push(lk('data-go="approve"', 'cam', 'ตรวจรูปเซลฟี่', '', chip(pe.audits)));
  if (pe.access) todo.push(lk('data-go="approve"', 'users', 'ขอเข้าใช้งาน', 'พนักงานใหม่หรือเครื่องใหม่', chip(pe.access)));
  if (pe.devices) todo.push(lk('data-go="approve"', 'dev', 'ขอเปลี่ยนเครื่อง', '', chip(pe.devices)));
  const ord = { 'c-bad': 0, 'c-warn': 1, 'c-info': 2, 'c-ok': 3, 'c-idle': 4 }, rows = [...d.rows].sort((a, b) => ord[a.cls] - ord[b.cls]);
  const grp = [['c-ok', 'ตรงเวลา', 'var(--green)'], ['c-warn', 'มาสาย', '#f2a62b'], ['c-info', 'ลา', 'var(--brand)'], ['c-bad', 'ยังไม่ลงเวลา', 'var(--red)'], ['c-idle', 'ยังไม่ถึงเวลา', 'var(--line)']].filter((g) => cnt(g[0]));
  const wl = WL.filter((w) => d.workload[w[0]]).sort((a, b) => d.workload[b[0]] - d.workload[a[0]]), mx = Math.max(...Object.values(d.workload), 1), vt = Object.values(d.visits).reduce((a, b) => a + b, 0);
  return `${hd('วันนี้', thDate())}${pushBanner(ps)}
  <div class="cols2"><div class="stack">${card('รอคุณตัดสินใจ', todo.length ? `<ul class="rows">${todo.join('')}</ul>` : empty('ไม่มีรายการค้าง', 'ระบบจะแจ้งเตือนเมื่อมีเรื่องใหม่'))}
  ${card('งานของทีม', `${strip([[Object.values(d.workload).reduce((a, b) => a + b, 0), 'รายการงาน Office'], [vt, 'เยี่ยมลูกค้า'], [q.open || 0, 'ใบเสนอราคารอ']])}${wl.map((w) => `<div><div class="ch"><span>${w[1]}</span><b>${d.workload[w[0]]}</b></div><div class="bar"><i style="--w:${(d.workload[w[0]] / mx) * 100}%"></i></div></div>`).join('')}${wl.length ? '' : '<small>Workload จะแสดงเมื่อพนักงานส่งรายงาน</small>'}`, '<button class="link" data-go="reports">รายงาน</button>')}</div>
  ${d.rows.length ? card('การลงเวลา', `<div class="bar" style="height:14px">${grp.map((g) => `<i style="--w:${(cnt(g[0]) / rows.length) * 100}%;--c:${g[2]}"></i>`).join('')}</div><small>${grp.map((g) => `${g[1]} ${cnt(g[0])}`).join('  ')}</small>
  <ul class="rows">${rows.map((r) => `<li><span class="ini">${esc(r.name[0])}</span><div class="m"><b>${esc(r.name)}</b><small>${esc(r.position || ROLE_TH[r.role])}${r.in && r.inZone === 0 && r.role !== 'sales' ? ', สแกนนอกเขต' : ''}</small></div><div class="end">${r.in ? `<b>${hmOf(r.in)}${r.out ? '–' + hmOf(r.out) : ''}</b><br>` : ''}<span class="chip ${r.cls}">${esc(r.status)}</span></div></li>`).join('')}</ul>`) : ''}</div>`;
};
V.approve = async () => {
  const [{ ot }, { audits }, { requests }, { leaves }, m, acc] = await Promise.all([api('/ot'), api('/audits'), api('/device-requests'), api('/leaves?all=1'), getMe(), api('/access')]);
  S.acc = acc;
  setMe(m);
  const pend = (a) => a.filter((x) => x.status === 'pending'), pot = pend(ot), pau = pend(audits), plv = pend(leaves), done = leaves.filter((l) => l.status !== 'pending');
  const sec = (t, a, f) => (a.length ? `<h2>${t} ${a.length}</h2><div class="grid">${a.map(f).join('')}</div>` : '');
  const two = (y, n, id, yt, nt) => `<div class="acts"><button class="btn ok" data-act="${y}" data-id="${id}">${yt}</button><button class="btn no" data-act="${n}" data-id="${id}">${nt}</button></div>`;
  const body = sec('ขอเข้าใช้งาน', acc.requests, (q) => `<article class="card"><div class="ch"><div><h3>${esc(q.name)}</h3><small>${q.kind === 'new' ? `สมัครเป็น ${ROLE_TH[q.role]}` : 'ขอใช้เครื่องใหม่'} ${whenOf(q.created_at)}</small></div><a class="icb" href="tel:${esc(q.phone)}" aria-label="โทรหา ${esc(q.name)}">${ic('phone')}</a></div>
    <small>โทร ${esc(q.phone)}, ${esc(q.device_label || 'อุปกรณ์')}, ${q.method === 'pin' ? 'ใช้ PIN' : 'ใช้ Face ID หรือลายนิ้วมือ'}</small>${q.kind === 'new' && q.known ? `<p class="note w">เบอร์นี้เป็นของ ${esc(q.known)} ที่มีบัญชีอยู่แล้ว</p>` : q.kind === 'new' && q.former ? `<p class="note">เบอร์นี้เคยเป็นของ ${esc(q.former)} ที่ลาออกแล้ว</p>` : ''}${two('chkacc', 'noacc', q.id, 'ตรวจและอนุมัติ', 'ไม่อนุมัติ')}</article>`)
    + sec('OT', pot, (o) => otCard(o, true))
    + sec('ใบลา', plv, (l) => `<article class="card"><div><h3>${esc(l.name)}</h3><p>${esc(l.type)} ${l.days} วัน, ${span(l)}${l.half && l.half !== 'เต็มวัน' ? ', ' + esc(l.half) : ''}</p><small>${esc(l.reason)}</small></div>${l.attach_key ? `<a class="link" href="${photoUrl(l.attach_key)}" target="_blank" rel="noopener">ดูเอกสารแนบ</a>` : ''}${two('lvok', 'lvno', l.id, 'อนุมัติ', 'ไม่อนุมัติ')}</article>`)
    + sec('ตรวจรูปเซลฟี่', pau, (a) => `<article class="card"><div class="aud">${a.photo_key ? `<a href="${photoUrl(a.photo_key)}" target="_blank" rel="noopener"><img src="${photoUrl(a.photo_key)}" alt="เซลฟี่ของ ${esc(a.name)}" loading="lazy"></a>` : '<span class="ph">ไม่มีรูป</span>'}<div><h3>${esc(a.name)}</h3><small>${KIND_TH[a.kind] || ''} ${whenOf(a.at)}</small><span class="chip ${a.reason === 'สุ่มตรวจ' || a.reason === 'ลงเวลาด้วย PIN' ? '' : 'c-bad'}" style="white-space:normal">${esc(a.reason)}</span></div></div>${two('auok', 'aubad', a.id, 'ใช่คนนี้', 'ไม่ใช่')}</article>`)
    + sec('ขอเปลี่ยนเครื่อง', requests, (r) => `<article class="card"><div><h3>${esc(r.name)}</h3><small>เครื่องเดิม ${esc(r.device_label || '-')} ขอเมื่อ ${whenOf(r.created_at)}</small></div><p class="note">เมื่ออนุมัติ เครื่องเดิมจะใช้ไม่ได้ทันที และคุณจะได้รหัสเชิญไปให้พนักงาน</p>${two('dvok', 'dvno', r.id, 'อนุมัติ', 'ไม่อนุมัติ')}</article>`);
  return `${hd('รออนุมัติ')}${body || `<section class="card">${empty('ไม่มีรายการรออนุมัติ', 'OT ใบลา รูปเซลฟี่ และคำขอเปลี่ยนเครื่องจะมาอยู่ที่นี่')}</section>`}
  ${done.length ? `<details class="card"><summary>ใบลาที่พิจารณาแล้วใน 30 วัน</summary><div class="rows">${done.map((l) => `<div class="ch" style="padding:10px 0"><div><b>${esc(l.name)}</b><small>${esc(l.type)} ${l.days} วัน, ${span(l)}</small></div>${stChip(l.status)}</div>`).join('')}</div></details>` : ''}`;
};
V.reports = async () => {
  const { reports } = await api('/reports'), days = [...new Set(reports.map((r) => r.day))];
  const one = (r) => `<article class="card"><div class="ch"><div><h3>${esc(r.name)}</h3><small>${r.type === 'wl' ? 'Workload' : 'เยี่ยมลูกค้า'} ${hmOf(r.at)}${r.auto ? ' ส่งอัตโนมัติ' : ''}</small></div>${r.type === 'wl' && r.body.missing ? '<span class="chip c-bad">ไม่ได้บันทึก</span>' : `<b class="n">${r.type === 'wl' ? Object.values(r.body.counts).reduce((a, b) => a + b, 0) : r.body.count}</b>`}</div>
  ${r.type === 'wl' ? (r.body.missing ? '' : `<ul class="log">${WL.filter((w) => r.body.counts[w[0]]).map((w) => `<li><span>${w[1]}</span><b>${r.body.counts[w[0]]}</b></li>`).join('')}</ul>`) : `${r.body.list.length ? `<ul class="log">${r.body.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${r.body.note ? `<p class="note">${esc(r.body.note)}</p>` : ''}`}</article>`;
  return `${hd('รายงาน', '7 วันล่าสุด')}${days.map((d) => `<h2>${d === dayISO() ? 'วันนี้' : fD(d)}</h2><div class="grid">${reports.filter((r) => r.day === d).map(one).join('')}</div>`).join('') || `<section class="card">${empty('ยังไม่มีรายงาน', 'Office และ Sales ส่งให้อัตโนมัติทุกวัน 17:00')}</section>`}`;
};
V.staff = async () => {
  const top = hd('พนักงาน') + segs('data-st', ST, [['people', 'รายชื่อ'], ['jobs', 'ใบงานคนขับ'], ['set', 'ตั้งค่า']]);
  if (ST === 'set') {
    const c = await api('/settings');
    return `${top}${card('ตำแหน่งบริษัท', `${c.saved ? '' : '<p class="note w">ยังไม่ได้ตั้ง เลือกจุดบนแผนที่ หรือใช้ตำแหน่งที่คุณอยู่ตอนนี้</p>'}<div class="pre"><div id="premap"></div><button class="btn sm" data-act="mapsite">เลือกบนแผนที่</button></div><button class="btn sec" data-act="here">${ic('pin')} ใช้ตำแหน่งที่ฉันอยู่ตอนนี้</button>
    <label class="f">พิกัด<input id="cf-ll" value="${c.lat}, ${c.lng}" autocomplete="off"><small>หรือคัดลอกจาก Google Maps มาวาง</small></label><label class="f">รัศมีที่นับว่าอยู่ในบริษัท (เมตร)<input id="cf-r" type="number" inputmode="numeric" value="${c.radius}"></label>`)}
    ${card('เวลาทำงาน', `<div class="f2"><label class="f">เข้างาน<input id="cf-s" type="time" value="${c.start}"></label><label class="f">เลิกงาน<input id="cf-e" type="time" value="${c.end}"></label></div><label class="f">พักเที่ยง (นาที)<input id="cf-l" type="number" inputmode="numeric" value="${c.lunch}"></label>
    <div class="f">วันทำงาน<div class="days">${[[1, 'จ'], [2, 'อ'], [3, 'พ'], [4, 'พฤ'], [5, 'ศ'], [6, 'ส'], [0, 'อา']].map((d) => `<label><input type="checkbox" data-wd="${d[0]}" ${c.workdays.includes(d[0]) ? 'checked' : ''}>${d[1]}</label>`).join('')}</div></div>`)}
    ${card('การยืนยันตัวตน', `<label class="sw"><span><b>สแกน Face ID ทุกครั้งที่ลงเวลา</b><small>ปิดไว้: แตะครั้งเดียวจบ ใช้ GPS กับสุ่มเซลฟี่ตรวจแทน</small></span><input type="checkbox" role="switch" data-cfface ${c.punchFace ? 'checked' : ''}></label>`)}
    <button class="btn big" data-act="saveset">บันทึกการตั้งค่า</button>`;
  }
  if (ST === 'jobs') {
    const drivers = [...(await api('/people?role=driver')).people, { id: ME.id, name: 'ตัวฉันเอง (ทดลอง)' }];
    S.stDriver = drivers.some((d) => d.id === S.stDriver) ? S.stDriver : drivers[0].id; S.stDay = S.stDay || dayISO();
    const { stops } = await api(`/stops?driver_id=${S.stDriver}&day=${S.stDay}`);
    return `${top}<div class="f2"><label class="f">คนขับ<select id="st-driver">${drivers.map((d) => `<option value="${d.id}" ${d.id === S.stDriver ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label><label class="f">วันที่<input id="st-day" type="date" value="${S.stDay}"></label></div>
    <section class="card">${stops.length ? `<ol class="stops">${stops.map((s) => `<li class="${s.done_at ? 'd' : s.arr_at ? 'x' : ''}"><span class="k">${s.done_at ? ic('check', 17) : s.seq}</span><div style="flex:1"><b>${esc(s.name)}</b><small>${s.done_at ? `ถึง ${hmOf(s.arr_at)} ส่งเสร็จ ${hmOf(s.done_at)}` : s.arr_at ? `ถึง ${hmOf(s.arr_at)}` : s.plan_time ? `นัด ${s.plan_time} น.` : 'ไม่ระบุเวลานัด'}${s.doc_no ? ', ' + esc(s.doc_no) : ''}</small>${s.lat === null ? '<small>ไม่มีพิกัด จึงตรวจระยะไม่ได้</small>' : ''}${s.photo_key ? `<a class="link photo-link" href="${photoUrl(s.photo_key)}" target="_blank" rel="noopener">ดูใบส่งของ</a>` : ''}</div>${s.arr_at ? '' : `<button class="link" style="color:var(--red)" data-act="delstop" data-id="${s.id}">ลบ</button>`}</li>`).join('')}</ol>` : empty('ยังไม่มีจุดส่งในวันนี้')}<button class="btn" data-act="newstop">${ic('plus')} เพิ่มจุดส่ง</button></section>`;
  }
  const { employees, signup, access } = await api('/employees'); S.emps = employees;
  const on = employees.filter((e) => e.active), off = employees.filter((e) => !e.active);
  const row = (e) => `<li><button class="lk" data-act="emp" data-id="${e.id}"><span class="ini">${esc(e.name[0])}</span><span class="m"><b>${esc(e.name)}</b><small>${esc(e.position || ROLE_TH[e.role])}${!e.active && e.last_day ? ` ถึง ${fD(e.last_day)}` : e.active && e.device_label && !e.push ? ' (ยังไม่เปิดแจ้งเตือน)' : ''}</small></span>${!e.active ? '' : e.device_label ? '' : '<span class="chip c-warn">รอลงทะเบียน</span>'}${ic('next', 18)}</button></li>`;
  return `${top}<div class="cols2"><div class="stack"><section class="card"><label class="sw"><span><b>เปิดรับสมัครพนักงาน</b><small>${signup ? 'พนักงานสมัครเองได้ คุณอนุมัติก่อนใช้งานทุกคน' : 'ปิดอยู่ คนที่มีลิงก์สมัครไม่ได้'}</small></span><input type="checkbox" role="switch" data-signup ${signup ? 'checked' : ''}></label>
  ${signup ? `<div class="acts"><button class="btn" data-act="sharejoin">${ic('send')} ส่งลิงก์</button><button class="btn sec" data-act="qrjoin">แสดง QR</button></div>` : ''}${access ? `<ul class="rows">${lk('data-go="approve"', 'users', 'รออนุมัติเข้าใช้งาน', '', `<span class="chip c-warn">${access}</span>`)}</ul>` : ''}</section>
  <button class="btn sec" data-act="newemp">${ic('plus')} เพิ่มเองด้วยรหัสเชิญ</button></div>
  <div class="stack">${card(`พนักงาน ${on.length} คน`, `<ul class="rows">${on.map(row).join('')}</ul>`)}${off.length ? `<details class="card"><summary>ลาออกแล้ว ${off.length} คน</summary><ul class="rows">${off.map(row).join('')}</ul></details>` : ''}</div></div>`;
};
function showEmp(id) {
  const e = S.emps.find((x) => x.id === id), others = S.emps.filter((x) => x.role === 'sales' && x.active && x.id !== id);
  openSheet(`${shHead(esc(e.name))}<p style="color:var(--mute);margin-top:-14px">${esc(ROLE_TH[e.role])}${e.position && e.position !== ROLE_TH[e.role] ? ', ' + esc(e.position) : ''}${e.phone ? ', ' + esc(e.phone) : ''}</p>
  ${!e.active ? `<p class="note">${e.last_day ? `ลาออก วันทำงานสุดท้าย ${fD(e.last_day)}` : 'ปิดใช้งานอยู่'} ประวัติเดิมยังอยู่ครบ</p>` : e.device_label ? `<p class="note">ใช้ ${esc(e.device_label)}${e.pin ? ' เข้าด้วย PIN' : ''} ตั้งแต่ ${whenOf(e.device_since)}<br>${e.push ? 'เปิดรับการแจ้งเตือนแล้ว' : 'ยังไม่เปิดการแจ้งเตือน ให้เจ้าตัวแตะวงกลมชื่อมุมขวาบน แล้วเปิดการแจ้งเตือน'}</p>` : e.invite_code ? `<div class="code">${esc(e.invite_code)}</div><button class="btn" data-act="copycode" data-code="${esc(e.invite_code)}">คัดลอกรหัสเชิญ</button>` : '<p class="note w">ยังไม่มีเครื่องที่ใช้ได้ ให้เจ้าตัวเปิดแอป แตะ เปลี่ยนเครื่อง แล้วรออนุมัติ</p>'}
  ${e.id !== ME.id && e.active ? `<button class="btn sec" data-act="chrole" data-id="${e.id}" data-r="${e.role}" data-name="${esc(e.name)}" data-pos="${esc(e.position || '')}" data-n="${e.contacts}">เปลี่ยนตำแหน่ง</button>` : ''}
  ${e.contacts && others.length ? `<label class="f">โอนรายชื่อลูกค้าให้<select id="tr-to">${others.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label><button class="btn sec" data-act="transfer" data-id="${e.id}">โอนรายชื่อทั้งหมด</button>` : ''}
  ${e.id === ME.id ? '' : e.active ? `<button class="btn no" data-act="resign" data-id="${e.id}">พนักงานลาออก</button>` : `<button class="btn sec" data-act="active" data-id="${e.id}" data-v="1">กลับมาทำงาน</button>`}
  ${e.active && e.id !== ME.id ? `<details><summary>เครื่องหาย หรือใช้รหัสเชิญ</summary><p>ตัดเครื่องเดิมออกจากระบบทันที แล้วได้รหัสเชิญสำหรับเครื่องใหม่</p><button class="btn sec full" style="margin-top:10px" data-act="reinvite" data-id="${e.id}" data-name="${esc(e.name)}">ตัดเครื่องเดิมและออกรหัส</button></details>` : ''}`);
}
function showPc(code) {
  openSheet(`${shHead('รหัสเข้าใช้บนคอมพิวเตอร์')}<div class="code">${esc(code)}</div>
    <ol class="stops"><li><span class="k">1</span><span>บนคอม เปิด <b>${esc(location.host)}</b></span></li><li><span class="k">2</span><span>ที่หัวข้อ <b>ใช้คอมพิวเตอร์</b> พิมพ์รหัสนี้</span></li></ol>
    <p class="note w">ใช้ได้ครั้งเดียวภายใน 5 นาที อย่าส่งรหัสให้ใคร คนที่ได้รหัสจะเข้าบัญชีคุณได้</p>`);
}
let qrp = null;
async function qrSvg(text) {
  await (qrp ||= new Promise((ok, no) => { const j = document.createElement('script'); j.src = 'qrcode.js'; j.onload = ok; j.onerror = () => { qrp = null; no(new Error('โหลด QR ไม่ได้ ลองใหม่')); }; document.head.append(j); }));
  const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 12, scalable: true, alt: 'QR' });
}
function showCode(name, code) {
  openSheet(`${shHead('รหัสเชิญของ ' + esc(name))}<div class="code">${esc(code)}</div><button class="btn big" data-act="copycode" data-code="${esc(code)}">คัดลอกรหัสและลิงก์</button><p class="note">ส่งให้พนักงานเปิดในมือถือของตัวเอง แตะ มีรหัสเชิญจากผู้จัดการ แล้วใส่รหัส ใช้ได้ครั้งเดียวภายใน 7 วัน</p>`);
}

// ---------- actions ----------
const confirmTap = (b, label) => { if (b.dataset.armed) return true; b.dataset.armed = 1; const t = b.textContent; b.textContent = label; setTimeout(() => { delete b.dataset.armed; b.textContent = t; }, 3000); return false; };
const Act = {
  login: doLogin, register: doRegister, firstrun: doFirstRun,
  async logout() { setAct(null); for (const k in DIRTY) delete DIRTY[k]; await api('/auth/logout', {}).catch(() => {}); showLogin(); },
  close: dismiss,
  punch(b) {
    const e = M.config.end;
    if (b.dataset.k === 'out' && !b.dataset.sure && minOf(Date.now()) < e) return openSheet(`${shHead('ออกงานก่อนเวลา?')}<p>ตอนนี้ ${hmOf(Date.now())} น. เวลาเลิกงานคือ ${min2hm(e)} น. สแกนออกแล้ววันนี้จะสแกนเข้าอีกไม่ได้</p><div class="acts"><button class="btn sec" data-act="close">ยังไม่ออก</button><button class="btn no" style="flex:1" data-act="punch" data-k="out" data-sure="1">ออกงานเลย</button></div>`);
    return startPunch(b.dataset.k);
  },
  vpk: verifyPasskey,
  pclogin: pcLogin,
  async pccode() {
    if (ME.pin) { openSheet(`${shHead('เข้าใช้บนคอมพิวเตอร์')}<label class="f">ใส่ PIN เพื่อรับรหัส<input id="pp" class="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label><button class="btn big" data-act="pcpin">รับรหัส</button>`); return; }
    let r;
    try {
      const { challengeId, options } = await api('/auth/link-options', {});
      r = await api('/auth/link-code', { challengeId, response: await WA.startAuthentication({ optionsJSON: options }) });
    } catch (e) { toast(waErr(e), 1); return; }
    showPc(r.code);
  },
  pushon: enablePush,
  async pushtest() { toast((await api('/push/test', {})).message); },
  bell: showNotifications, me: showMe, pushhelp: pushHelp,
  mapsite: () => openMap('cf-ll', 'ตำแหน่งบริษัท'),
  mapstop: () => openMap('s-ll', 'ตำแหน่งลูกค้า'),
  mapclose: closeMap,
  async mapme(b) {
    b.disabled = true; const p = await getPos(); b.disabled = false;
    if (p.lat === undefined) return toast('หาตำแหน่งไม่ได้ เปิดสิทธิ์ตำแหน่งให้เบราว์เซอร์แล้วลองใหม่', 1);
    MP?.m.setView([p.lat, p.lng], 18);
  },
  mapok() {
    const { m, id } = MP, c = m.getCenter().wrap(), i = $('#' + id); closeMap();
    if (!i) return;
    i.value = `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`;
    if (id === 'cf-ll') { DIRTY[id] = i.value; drawPreview(); toast('เลือกจุดแล้ว อย่าลืมแตะบันทึก'); }
  },
  async cleartest(b) {
    if (!confirmTap(b, 'แตะอีกครั้งเพื่อล้าง')) return;
    const r = await api('/test/clear', {}); CACHE = {}; WLC = null; closeSheet(); toast(r.message); render();
  },
  toset() { ST = 'set'; VIEW = 'staff'; render(); scrollTo({ top: 0 }); },
  emp: (b) => showEmp(+b.dataset.id),
  async here(b) {
    b.disabled = true; const p = await getPos(); b.disabled = false;
    if (p.lat === undefined) return toast('หาตำแหน่งไม่ได้ เปิดสิทธิ์ตำแหน่งให้เบราว์เซอร์แล้วลองใหม่', 1);
    const i = $('#cf-ll'); i.value = DIRTY['cf-ll'] = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`; drawPreview();
    toast(p.acc > 60 ? `ตำแหน่งคลาดเคลื่อน ${p.acc} เมตร ลองอีกครั้งนอกอาคาร` : 'ใส่ตำแหน่งแล้ว อย่าลืมแตะบันทึก');
  },
  async saveset() {
    const ll = $('#cf-ll').value.split(',').map((x) => x.trim());
    const r = await api('/settings', { lat: ll[0], lng: ll[1], radius: $('#cf-r').value, start: $('#cf-s').value, end: $('#cf-e').value, lunch: $('#cf-l').value, workdays: [...document.querySelectorAll('[data-wd]:checked')].map((x) => +x.dataset.wd), punchFace: $('[data-cfface]').checked });
    for (const k in DIRTY) if (k.startsWith('cf-')) delete DIRTY[k];
    toast(r.message); render();
  },
  newstop() {
    openSheet(`${shHead('เพิ่มจุดส่ง')}<label class="f">ชื่อลูกค้าหรือสถานที่<input id="s-name"></label>
    <div class="f2"><label class="f">เลขที่ใบส่งของ<input id="s-doc"></label><label class="f">เวลานัด<input id="s-plan" type="time"></label></div>
    <label class="f">เวลาเดินทางกลับบริษัท (นาที)<input id="s-ret" type="number" inputmode="numeric" value="30" min="0" max="600"><small>ใช้คำนวณ OT ถ้าเป็นจุดสุดท้าย</small></label>
    <label class="f">พิกัดลูกค้า<input id="s-ll" placeholder="13.7563, 100.5018" autocomplete="off"><small>ใส่แล้วระบบตรวจว่าคนขับไปถึงจริง และมีปุ่มนำทาง</small></label><button class="btn sec" data-act="mapstop">${ic('pin')} เลือกบนแผนที่</button>
    <button class="btn big" data-act="addstop">เพิ่มจุดส่ง</button>`);
  },
  async devreq() {
    const u = `${location.origin}/?access=device&openExternalBrowser=1`;
    openSheet(`${shHead('เปลี่ยนไปใช้เครื่องใหม่')}<div class="qr">${await qrSvg(u)}</div><p>ใช้กล้องของเครื่องใหม่ส่อง QR นี้ กรอกชื่อกับเบอร์โทร แล้วรอผู้จัดการอนุมัติ</p><p class="note">เครื่องนี้ใช้ได้ตามปกติจนกว่าจะอนุมัติ</p>`);
  },
  signup: () => openAccess('new'), newdev: () => openAccess('device'), pinlogin: pinLogin, 'sv-access': sendAccess,
  afm(b) {
    AF.method = b.dataset.v; $('#a-pins').hidden = AF.method !== 'pin';
    for (const x of document.querySelectorAll('[data-act=afm]')) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }
  },
  async accclear() { await api('/access/clear', {}); await loadLogin(); },
  async sharejoin() {
    const url = `${location.origin}/?join=1&openExternalBrowser=1`, text = 'สมัครใช้งาน LBP Workforce กดลิงก์ กรอกข้อมูล แล้วรอผู้จัดการอนุมัติ';
    if (navigator.share) { try { await navigator.share({ title: 'LBP Workforce', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('คัดลอกลิงก์แล้ว ส่งให้พนักงานได้เลย'); } catch (e) { openSheet(`${shHead('ลิงก์สมัคร')}<p class="note" style="user-select:all;overflow-wrap:anywhere">${esc(url)}</p>`); }
  },
  async qrjoin() { openSheet(`${shHead('QR สมัครพนักงาน')}<div class="qr">${await qrSvg(`${location.origin}/?join=1&openExternalBrowser=1`)}</div><p>ให้พนักงานใช้กล้องมือถือส่อง กรอกข้อมูลแล้วส่ง คุณจะได้รับแจ้งเตือนให้อนุมัติ</p>`); },
  async chkacc(b) {
    const { requests, people } = S.acc, q = requests.find((x) => x.id === +b.dataset.id);
    openSheet(`${shHead(q.kind === 'new' ? 'อนุมัติพนักงานใหม่' : 'อนุมัติเครื่องใหม่')}
    ${q.kind === 'new' ? `<label class="f">ชื่อ–นามสกุล<input id="k-name" value="${esc(q.name)}"></label>
    <label class="f">ตำแหน่งในระบบ<select id="k-role">${Object.keys(ROLE_TH).map((k) => `<option value="${k}" ${k === q.role ? 'selected' : ''}>${ROLE_TH[k]}</option>`).join('')}</select></label>
    <label class="f">ชื่อตำแหน่ง<input id="k-pos" placeholder="เช่น ธุรการ"></label>`
    : `<p>ผู้ขอแจ้งชื่อ <b>${esc(q.name)}</b></p><label class="f">เป็นเครื่องของพนักงาน<select id="k-emp"><option value="">เลือกพนักงาน</option>${people.map((p) => `<option value="${p.id}" ${p.id === q.match ? 'selected' : ''}>${esc(p.name)} (${ROLE_TH[p.role]})</option>`).join('')}</select>${q.match ? '<small>เบอร์โทรตรงกับพนักงานคนนี้</small>' : '<small>เบอร์นี้ไม่ตรงกับใครในระบบ ตรวจให้แน่ใจก่อนเลือก</small>'}</label>`}
    <p class="note w">${q.kind === 'new' ? 'อนุมัติเฉพาะคนที่คุณรู้จัก' : 'โทรถามเจ้าตัวก่อน คนที่ได้รับอนุมัติจะเข้าบัญชีนี้ได้ และเครื่องเดิมจะใช้ไม่ได้'} <a href="tel:${esc(q.phone)}">โทร ${esc(q.phone)}</a></p>
    <button class="btn big" data-act="ok-access" data-id="${q.id}">อนุมัติ</button>`);
  },
  async 'ok-access'(b) {
    const v = (id) => $('#' + id)?.value;
    const r = await api(`/access/${b.dataset.id}/decide`, { status: 'approved', name: v('k-name'), role: v('k-role'), position: v('k-pos'), employee_id: v('k-emp') });
    closeSheet(); toast(r.message); render();
  },
  async noacc(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; toast((await api(`/access/${b.dataset.id}/decide`, { status: 'rejected' })).message); render(); },
  resign(b) {
    const e = S.emps.find((x) => x.id === +b.dataset.id), others = S.emps.filter((x) => x.role === 'sales' && x.active && x.id !== e.id), work = e.contacts || e.quotes;
    openSheet(`${shHead('พนักงานลาออก')}<p><b>${esc(e.name)}</b> จะเข้าระบบไม่ได้ทันที ประวัติลงเวลาและงานเดิมยังอยู่ครบ</p>
    <label class="f">วันทำงานวันสุดท้าย<input id="g-day" type="date" value="${dayISO()}" max="${dayISO()}"></label>
    ${work && others.length ? `<label class="f">ส่งต่อลูกค้า ${e.contacts} ราย และใบเสนอราคาค้าง ${e.quotes} ใบ ให้<select id="g-to">${others.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}<option value="">ยังไม่ส่งต่อ</option></select></label>` : work ? `<p class="note w">ดูแลลูกค้า ${e.contacts} ราย และใบเสนอราคาค้าง ${e.quotes} ใบ แต่ยังไม่มี Sales คนอื่นให้รับช่วง โอนภายหลังได้</p>` : ''}
    ${e.stops ? `<p class="note w">มีจุดส่งของที่ยังไม่ได้ไป ${e.stops} จุด ย้ายให้คนขับคนอื่นที่แท็บ ใบงานคนขับ</p>` : ''}
    <button class="btn big danger" data-act="sv-resign" data-id="${e.id}">ปิดบัญชีทันที</button>`);
  },
  async 'sv-resign'(b) {
    if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return;
    const r = await api(`/employees/${b.dataset.id}/resign`, { last_day: $('#g-day').value, to_id: +$('#g-to')?.value || null });
    closeSheet(); toast(r.message); render();
  },
  async pcpin() { const r = await api('/auth/link-code', { pin: $('#pp').value }); showPc(r.code); },
  async arr(b) { b.disabled = true; const pos = await getPos(); toast((await api(`/stops/${b.dataset.id}/arrive`, pos)).message); render(); },
  visit() { VD = { ty: VD.ty || 'hosp', res: 'สนใจ' }; drawVisit(); },
  vty(b) { const t = TOUCHED; readVisit(); VD.ty = b.dataset.v; drawVisit(); TOUCHED = t; },
  async 'sv-visit'(b) {
    readVisit();
    b.disabled = true; const pos = await getPos();
    try { const r = await api('/visits', { org_type: VD.ty, org: VD.org, first_name: VD.fn, last_name: VD.ln, phone: VD.ph, dept: VD.dept, topic: VD.topic, result: VD.res, ...pos }); closeSheet(); toast(r.message); render(); } finally { b.disabled = false; }
  },
  async report() { toast((await api('/reports/daily', { note: $('#dr-note').value })).message); delete DIRTY['dr-note']; render(); },
  async newquote() {
    const { contacts } = await api('/contacts');
    if (!contacts.length) return toast('ยังไม่มีลูกค้าในระบบ เช็คอินเยี่ยมลูกค้าก่อน');
    openSheet(`${shHead('ขอใบเสนอราคา')}
    <label class="f">ลูกค้า<select id="q-cust">${Object.entries(ORG).map(([k, o]) => `<optgroup label="${o.n}">${contacts.filter((c) => c.org_type === k).map((c) => `<option value="${c.id}">${esc(c.org)}${c.dept ? ' · ' + esc(c.dept) : ''} (${esc(c.first_name)})</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label class="f">รายการสินค้าและจำนวน<textarea id="q-items" placeholder="เช่น ชุดตรวจ HbA1c 20 กล่อง"></textarea></label>
    <label class="f">ต้องการภายใน<select id="q-need"><option>ด่วน 2 ชม.</option><option selected>ภายในวันนี้</option><option>พรุ่งนี้</option><option>ภายในสัปดาห์นี้</option></select></label>
    <button class="btn big" data-act="sv-quote">ส่งคำขอ</button>`);
  },
  async 'sv-quote'() { const r = await api('/quotes', { contact_id: +$('#q-cust').value, items: $('#q-items').value, need: $('#q-need').value }); closeSheet(); QF = 'open'; toast(r.message); render(); },
  async qtake(b) { toast((await api(`/quotes/${b.dataset.id}/take`, {})).message); render(); },
  async qsend(b) { toast((await api(`/quotes/${b.dataset.id}/send`, { quote_no: $('#qn-' + b.dataset.id).value })).message); delete DIRTY['qn-' + b.dataset.id]; render(); },
  async qconf(b) { toast((await api(`/quotes/${b.dataset.id}/confirm`, {})).message); render(); },
  wl(b) {
    const k = b.dataset.k; WLC[k] = Math.max(0, (WLC[k] || 0) + +b.dataset.d);
    const n = $('#wl-' + k); n.textContent = WLC[k]; n.classList.toggle('z', !WLC[k]); n.previousElementSibling.classList.toggle('z', !WLC[k]); $('#wltot').textContent = WL.reduce((a, x) => a + (WLC[x[0]] || 0), 0);
    WLN++; wlWait = true; clearTimeout(wlTimer); const seq = WLN;
    wlTimer = setTimeout(() => api('/workload', { counts: WLC }).then(() => { if (seq === WLN) wlWait = false; }).catch((e) => toast(e.message, 1)), 600);
  },
  async wlsend() { clearTimeout(wlTimer); toast((await api('/workload/send', { counts: WLC })).message); wlWait = false; render(); },
  newleave: drawLeave,
  async 'sv-leave'(b) {
    b.disabled = true;
    try {
      const f = $('#l-file').files[0], photo = f ? await shrink(f, 1200, 0.7) : null;
      const r = await api('/leaves', { type: $('#l-type').value, from: $('#l-from').value, to: $('#l-to').value, half: $('#l-half').value, reason: $('#l-reason').value, photo });
      closeSheet(); toast(r.message); render();
    } finally { b.disabled = false; }
  },
  async otok(b) { await api(`/ot/${b.dataset.id}/decide`, { status: 'approved' }); toast('อนุมัติ OT แล้ว'); render(); },
  async otno(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; await api(`/ot/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติ OT'); render(); },
  async auok(b) { await api(`/audits/${b.dataset.id}/decide`, { status: 'ok' }); toast('ยืนยันว่าเป็นตัวพนักงานจริง'); render(); },
  async aubad(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; await api(`/audits/${b.dataset.id}/decide`, { status: 'bad' }); toast('บันทึกความผิดปกติแล้ว'); render(); },
  async lvok(b) { await api(`/leaves/${b.dataset.id}/decide`, { status: 'approved' }); toast('อนุมัติใบลาแล้ว'); render(); },
  async lvno(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; await api(`/leaves/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติใบลา'); render(); },
  async dvok(b) { const r = await api(`/device-requests/${b.dataset.id}/decide`, { status: 'approved' }); render(); showCode('พนักงาน', r.code); },
  async dvno(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; await api(`/device-requests/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติการเปลี่ยนเครื่อง'); render(); },
  newemp() {
    openSheet(`${shHead('เพิ่มพนักงาน')}
    <label class="f">ชื่อ–นามสกุล<input id="e-name"></label>
    <label class="f">ตำแหน่งในระบบ<select id="e-role"><option value="office">Office (ธุรการ / บัญชี / จนท.ดูแล Sales)</option><option value="driver">พนักงานขับรถ</option><option value="sales">Sales</option><option value="manager">ผู้จัดการ</option></select></label>
    <div class="f2"><label class="f">ชื่อตำแหน่ง<input id="e-pos" placeholder="เช่น ธุรการ"></label><label class="f">เบอร์โทร<input id="e-phone" type="tel"></label></div>
    <button class="btn big" data-act="sv-emp">เพิ่มและออกรหัสเชิญ</button>`);
  },
  async 'sv-emp'() { const name = $('#e-name').value; const r = await api('/employees', { name, role: $('#e-role').value, position: $('#e-pos').value, phone: $('#e-phone').value }); render(); showCode(name, r.code); },
  chrole(b) {
    const d = b.dataset;
    openSheet(`${shHead('เปลี่ยนตำแหน่ง')}<p>${esc(d.name)}</p>
    <label class="f">ตำแหน่งในระบบ<select id="r-role">${Object.keys(ROLE_TH).map((k) => `<option value="${k}" ${k === d.r ? 'selected' : ''}>${ROLE_TH[k]}</option>`).join('')}</select></label>
    <label class="f">ชื่อตำแหน่ง<input id="r-pos" value="${esc(d.pos)}" placeholder="เช่น รองผู้จัดการ"></label>
    <p class="note">ผู้จัดการทุกคนมีสิทธิ์เท่ากัน ทั้งอนุมัติ ตั้งค่า และเปลี่ยนตำแหน่งคนอื่น</p>
    ${+d.n ? `<p class="note w">ดูแลลูกค้าอยู่ ${+d.n} ราย ถ้าจะเลิกเป็น Sales ให้โอนรายชื่อก่อน</p>` : ''}
    <small>เจ้าตัวต้องเข้าสู่ระบบใหม่หนึ่งครั้ง ประวัติเดิมอยู่ครบ</small><button class="btn big" data-act="sv-role" data-id="${+d.id}">บันทึก</button>`);
  },
  async 'sv-role'(b) { const r = await api(`/employees/${b.dataset.id}/role`, { role: $('#r-role').value, position: $('#r-pos').value }); closeSheet(); toast(r.message); render(); },
  async reinvite(b) { if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; const r = await api(`/employees/${b.dataset.id}/invite`, {}); render(); showCode(b.dataset.name, r.code); },
  async active(b) { if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; await api(`/employees/${b.dataset.id}/active`, { active: +b.dataset.v }); closeSheet(); toast(+b.dataset.v ? 'เปิดใช้งานแล้ว' : 'ปิดใช้งานแล้ว'); render(); },
  async addstop() {
    const ll = $('#s-ll').value.split(',').map((x) => parseFloat(x));
    await api('/stops', { driver_id: S.stDriver, day: S.stDay, name: $('#s-name').value, doc_no: $('#s-doc').value, plan_time: $('#s-plan').value, return_min: +$('#s-ret').value, lat: isFinite(ll[0]) ? ll[0] : null, lng: isFinite(ll[1]) ? ll[1] : null });
    closeSheet(); toast('เพิ่มจุดส่งแล้ว'); render();
  },
  async delstop(b) { if (!confirmTap(b, 'แตะซ้ำยืนยัน')) return; await api(`/stops/${b.dataset.id}/delete`, {}); toast('ลบจุดส่งแล้ว'); render(); },
  async transfer(b) { if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; const r = await api('/contacts/transfer', { from_id: +b.dataset.id, to_id: +$('#tr-to').value }); toast(`โอนรายชื่อแล้ว ${r.moved} ราย`); },
  async copycode(b) { try { await navigator.clipboard.writeText(`รหัสเชิญ LBP Workforce: ${b.dataset.code}\nเปิด ${location.origin}/?openExternalBrowser=1`); toast('คัดลอกแล้ว'); } catch (e) { toast('คัดลอกไม่ได้ กรุณาจดรหัส'); } },
};

document.addEventListener('click', async (e) => {
  const n = e.target.closest('[data-nurl]');
  if (n) { openUrl(n.dataset.nurl); return; }
  const b = e.target.closest('[data-act],[data-go],[data-qf],[data-cf],[data-vt],[data-st],[data-role]');
  if (!b) return;
  if (b.dataset.go) { VIEW = b.dataset.go; render(); scrollTo({ top: 0 }); return; }
  if (b.dataset.qf) { QF = b.dataset.qf; render(); return; }
  if (b.dataset.cf) { CF = b.dataset.cf; render(); return; }
  if (b.dataset.role) {
    const k = b.dataset.role; closeSheet();
    if (k === ME.role) return;
    setAct(k === 'manager' ? null : k);
    try { setMe2(await getMe()); } catch (err) { toast(err.message); }
    return;
  }
  if (b.dataset.vt) { VT = b.dataset.vt; render(); return; }
  if (b.dataset.st) { ST = b.dataset.st; render(); return; }
  const f = Act[b.dataset.act];
  if (!f) return;
  if (b.getAttribute('aria-busy') || !valid(b)) return; // กันแตะซ้ำระหว่างกำลังบันทึก
  const own = !/^(wl|punch|vpk|close|vty)$/.test(b.dataset.act), h = own ? setTimeout(() => b.classList.add('load'), 180) : 0;
  if (own) b.setAttribute('aria-busy', 'true');
  try { await f(b); } catch (err) { toast(err.message || 'เกิดข้อผิดพลาด', 1); b.disabled = false; } finally { clearTimeout(h); b.classList.remove('load'); b.removeAttribute('aria-busy'); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.dataset.selfie !== undefined && t.files?.length && PV) { PV.photo = await shrink(t.files[0], 320, 0.75); await finishPunch(); }
    else if (t.dataset.stopphoto && t.files?.length) {
      const lbl = t.closest('label'); if (lbl) lbl.setAttribute('disabled', '');
      const photo = await shrink(t.files[0], 1100, 0.68);
      toast((await api(`/stops/${t.dataset.stopphoto}/done`, { photo })).message); render();
    } else if (t.dataset.signup !== undefined) { t.disabled = true; toast((await api('/signup', { open: t.checked })).message); render(); }
    else if (t.id === 'st-driver') { S.stDriver = +t.value; render(); }
    else if (t.id === 'st-day') { S.stDay = t.value; render(); }
  } catch (err) { toast(err.message, 1); render(); }
});
let searchT = 0;
document.addEventListener('input', (e) => {
  const t = e.target; clearErr(t);
  if (t.classList.contains('pin')) { t.value = t.value.replace(/\D/g, ''); if (t.id === 'pin' && t.value.length === 6) pinLogin(); }
  if (t.id && t.id !== 'csearch' && $('#view').contains(t) && t.type !== 'file' && t.tagName !== 'SELECT' && t.id !== 'st-day') DIRTY[t.id] = t.value;
  if (t.id === 'cf-ll' || t.id === 'cf-r') drawPreview();
  if (t.id !== 'csearch') return;
  CQ = e.target.value; clearTimeout(searchT);
  searchT = setTimeout(async () => { const r = await loadContacts().catch(() => null); if (r && $('#clist')) $('#clist').innerHTML = ctList(r.contacts); }, 300);
});
$('#ov').addEventListener('click', (e) => { if (e.target.id === 'ov') dismiss(); });
$('#sheet').addEventListener('input', (e) => { if (e.target.type !== 'file' && e.target.id !== 'tr-to') TOUCHED = true; });
addEventListener('beforeunload', (e) => { if (ME && (TOUCHED || Object.keys(DIRTY).length)) e.preventDefault(); });
addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'pccode') return pcLogin(); if (e.key === 'Enter' && e.target.id === 'pin') return pinLogin(); if (e.key === 'Escape' && MP) return closeMap(); if (e.key === 'Escape' && $('#ov').classList.contains('on')) dismiss(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ME && VIEW && !MP && !$('#ov').classList.contains('on')) render(); });

// เน็ตหลุด: บอกให้รู้ พอกลับมาส่ง workload ที่ค้างและโหลดใหม่
function net() { $('#net').hidden = navigator.onLine; }
addEventListener('offline', net);
addEventListener('online', async () => {
  net();
  if (!ME) return;
  if (wlWait && WLC) { const seq = WLN; try { await api('/workload', { counts: WLC }); if (seq === WLN) wlWait = false; } catch (e) { return; } }
  if (!MP && !$('#ov').classList.contains('on')) render();
});
net();

// เปิดแอปค้างไว้: ตรวจแจ้งเตือนใหม่ทุก 1 นาที เผื่อไม่ได้เปิด push
setInterval(async () => {
  if (document.hidden || !ME || !navigator.onLine) return;
  const was = M.unread, id = ME.id;
  try {
    const m = await getMe();
    if (!ME || ME.id !== id) return;
    setMe(m);
    if (m.unread > was) {
      toast(`มีแจ้งเตือนใหม่ ${m.unread - was} รายการ แตะกระดิ่งเพื่อดู`);
      if (!MP && !$('#ov').classList.contains('on') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) render();
    }
  } catch (e) { /* ลองใหม่รอบหน้า */ }
}, 60000);

// ลิงก์ที่เปิดในแชท LINE: ให้ LINE เปิดด้วยเบราว์เซอร์ของเครื่อง เพราะในแชทใช้ Face ID ไม่ได้
if (/\bLine\//.test(navigator.userAgent) && !new URLSearchParams(location.search).has('openExternalBrowser')) {
  const u = new URL(location.href); u.searchParams.set('openExternalBrowser', '1'); location.replace(u);
} else boot().then(() => { if (!ME) showLogin(); });
}
