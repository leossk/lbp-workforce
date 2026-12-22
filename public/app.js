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

const P = { clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', truck: '<path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.7 2.6 3 5.2"/>', file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>', chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', check: '<path d="M20 6L9 17l-5-5"/>', inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>', face: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 15c1 1 2.2 1.5 3.5 1.5s2.5-.5 3.5-1.5"/>', dev: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>', srv: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>', send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>', route: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H17a3.5 3.5 0 0 0 0-7H7a3.5 3.5 0 0 1 0-7h8.5"/>', finger: '<path d="M12 10a2 2 0 0 0-2 2c0 1-.1 2.5-.3 4M14 13.1c0 2.4 0 6.4-1 8.9M17.3 21c.1-.6.4-2.3.5-3M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .1-5.4 0-6M5 19.5c.5-1.5 1-4.5 1-7.5a6 6 0 0 1 .3-2M8.6 22c.2-.7.5-1.3.6-2M9 6.8a6 6 0 0 1 9 5.2v2"/>', hosp: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 7v6M9 10h6M10 21v-4h4v4"/>', gov: '<path d="M3 10l9-6 9 6M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18"/>', city: '<path d="M3 21V9l6-3v15M9 21V4l8 4v13M21 21V12l-4-2M13 9v.01M13 13v.01M13 17v.01M2 21h20"/>', out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>', bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>' };
const ic = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

const ROLE_VIEWS = { office: ['clock', 'workload', 'quotes', 'leave'], driver: ['clock', 'route', 'leave'], sales: ['clock', 'visits', 'quotes', 'leave'], manager: ['dash', 'approve', 'quotes', 'reports', 'staff'] };
const VIEWS = { clock: ['ลงเวลา', 'clock'], route: ['เส้นทาง & OT', 'truck'], visits: ['เยี่ยมลูกค้า', 'users'], quotes: ['ใบเสนอราคา', 'file'], workload: ['Workload', 'chart'], leave: ['การลา', 'cal'], dash: ['ภาพรวม', 'home'], approve: ['อนุมัติ', 'check'], reports: ['รายงาน', 'inbox'], staff: ['พนักงาน', 'shield'] };
const ROLE_TH = { office: 'Office', driver: 'พนักงานขับรถ', sales: 'Sales', manager: 'ผู้จัดการ' };
const KIND_TH = { in: 'เข้างาน', brk: 'พักเที่ยง', back: 'กลับเข้างาน', out: 'ออกงาน' };
const ORG = { hosp: { n: 'โรงพยาบาล', ic: 'hosp', c: 'c-info', ph: 'เช่น โรงพยาบาลประจำจังหวัด, รพ.ชุมชน, รพ.สต.', dp: ['ห้องปฏิบัติการ (Lab)', 'เภสัชกรรม', 'พัสดุ', 'กลุ่มการพยาบาล', 'ผู้อำนวยการ'] }, sao: { n: 'อบต.', ic: 'gov', c: 'c-ok', ph: 'เช่น อบต.หนองบัว', dp: ['สำนักปลัด', 'กองคลัง (งานพัสดุ)', 'กองสาธารณสุขและสิ่งแวดล้อม', 'กองการศึกษา (ศูนย์พัฒนาเด็กเล็ก)', 'นายก อบต.'] }, muni: { n: 'เทศบาล', ic: 'city', c: 'c-warn', ph: 'เช่น เทศบาลตำบลบ้านใหม่, เทศบาลเมือง', dp: ['กองสาธารณสุขและสิ่งแวดล้อม', 'กองคลัง (งานพัสดุ)', 'สำนักปลัดเทศบาล', 'กองการศึกษา', 'นายกเทศมนตรี'] } };
const tyChip = (t) => (ORG[t] ? `<span class="chip ${ORG[t].c}">${ic(ORG[t].ic, 14)} ${ORG[t].n}</span>` : '');
const WL = [['do', 'ออกใบส่งของ', 'รายการ'], ['inv', 'ออกใบกำกับภาษี / ใบแจ้งหนี้', 'รายการ'], ['po', 'ออกใบจัดซื้อ', 'รายการ'], ['acc', 'รายงานบัญชี', 'รายการ'], ['bid', 'Bidding / ยื่นประมูล', 'งาน'], ['bank', 'ธุรกรรมทางธนาคาร', 'ครั้ง'], ['field', 'ติดต่องานนอกสถานที่', 'ครั้ง'], ['cheque', 'เก็บเช็ค / ประสานงานลูกค้า', 'ครั้ง'], ['debt', 'ติดตามทวงถามหนี้', 'ครั้ง']];
const QST = ['ส่งคำขอ', 'รับเรื่อง / กำลังทำ', 'ส่งให้ Sales แล้ว', 'Sales ยืนยันรับ'];
const LEAVE_TYPES = ['ลาป่วย', 'ลากิจ', 'ลาพักร้อน'];

let ME = null, M = null, VIEW = null, RT = 0, QF = 'open', CF = 'all', CQ = '', PV = null, VD = { ty: 'hosp' }, WLC = null, wlTimer = 0;
const S = {}; // cache ของ view ปัจจุบัน

// ---------- infra ----------
async function api(path, body, method) {
  const r = await fetch('/api' + path, {
    method: method || (body !== undefined ? 'POST' : 'GET'),
    headers: body !== undefined ? { 'content-type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith('/auth') && !path.startsWith('/punch')) { showLogin(); throw new Error(j.error || 'กรุณาเข้าสู่ระบบ'); }
  if (!r.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด (' + r.status + ')');
  return j;
}
function toast(m) { const t = $('#toast'); t.textContent = m; delete t.dataset.seen; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3200); }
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
  ME = null; $('#app').hidden = true; $('#login').hidden = false; closeSheet();
  const ok = !!window.PublicKeyCredential;
  $('#btn-login').innerHTML = `${ic('finger', 22)} เข้าสู่ระบบ`;
  $('#lgmsg').textContent = ok ? '' : 'เบราว์เซอร์นี้ไม่รองรับ passkey กรุณาใช้ Safari (iPhone) หรือ Chrome (Android) รุ่นล่าสุด';
  api('/setup').then((r) => { $('#firstrun').hidden = !r.needed; $('#normal').hidden = r.needed; }).catch(() => {});
}
async function doFirstRun() {
  $('#lgmsg').textContent = '';
  const name = $('#fr-name').value.trim(), code = $('#fr-code').value.trim();
  if (!name) { $('#lgmsg').textContent = 'กรอกชื่อผู้จัดการ'; return; }
  if (!code) { $('#lgmsg').textContent = 'กรอกรหัสตั้งค่า (SETUP_CODE) ที่ตั้งไว้ใน Cloudflare'; $('#fr-code').focus(); return; }
  try {
    const r = await api('/setup', { name, code });
    $('#invite').value = r.code; $('#firstrun').hidden = true; $('#normal').hidden = false;
    await doRegister();
  } catch (e) { $('#lgmsg').textContent = e.message; }
}
async function doLogin() {
  $('#lgmsg').textContent = '';
  try {
    const { challengeId, options } = await api('/auth/login-options', {});
    const response = await WA.startAuthentication({ optionsJSON: options });
    await api('/auth/login', { challengeId, response });
    await boot();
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

async function boot() {
  try { M = await api('/me'); } catch (e) { return; }
  ME = M.me; $('#login').hidden = true; $('#app').hidden = false;
  const h = location.hash.slice(1);
  if (ROLE_VIEWS[ME.role].includes(h)) VIEW = h;
  if (!ROLE_VIEWS[ME.role].includes(VIEW)) VIEW = ROLE_VIEWS[ME.role][0];
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  render();
}

// ---------- shell ----------
async function render() {
  const views = ROLE_VIEWS[ME.role], my = ++RT;
  $('#snav').innerHTML = views.map((v) => `<button class="${VIEW === v ? 'on' : ''}" data-go="${v}">${ic(VIEWS[v][1])}<span>${VIEWS[v][0]}</span></button>`).join('');
  $('#bnav').innerHTML = views.map((v) => `<button class="${VIEW === v ? 'on' : ''}" data-go="${v}">${ic(VIEWS[v][1], 22)}<span>${VIEWS[v][0]}</span></button>`).join('');
  const meHtml = `<span class="av">${esc(ME.name[0])}</span><div><b style="font-size:15px">${esc(ME.name)}</b><small>${esc(ME.position || ROLE_TH[ME.role])}</small></div>`;
  $('#me').innerHTML = meHtml + bellBtn();
  $('#who').innerHTML = `<div style="text-align:end"><b>${esc(ME.name)}</b><small>${esc(ROLE_TH[ME.role])}</small></div>${bellBtn()}<button class="lo" data-act="logout" aria-label="ออกจากระบบ">${ic('out', 18)}</button>`;
  if (location.hash.slice(1) !== VIEW) history.replaceState(null, '', '#' + VIEW);
  const v = $('#view');
  if (!v.dataset.view || v.dataset.view !== VIEW) v.innerHTML = '<div class="loading">กำลังโหลด…</div>';
  try {
    const html = await V[VIEW]();
    if (my !== RT) return;
    v.innerHTML = html; v.dataset.view = VIEW; tick();
  } catch (e) { if (my === RT && ME) v.innerHTML = `<div class="card empty">${esc(e.message)} <button class="link" data-go="${VIEW}">ลองใหม่</button></div>`; }
}
function tick() {
  const t = $('#tick'); if (t) t.textContent = new Date().toLocaleTimeString('en-GB', { hour12: false, timeZone: TZ });
  const l = $('#lunch');
  if (l) { const m = Math.floor((Date.now() - +l.dataset.brk) / 60000), lim = M.config.lunch; l.textContent = m > lim ? `พักเกินเวลา ${m - lim} นาที — กรุณาสแกนกลับเข้างาน` : `พักเที่ยงแล้ว ${m} นาที · เหลือ ${lim - m} นาที`; }
  document.querySelectorAll('[data-since]').forEach((e) => { const end = +e.dataset.end; e.textContent = (end ? 'ใช้เวลา ' : 'รอมาแล้ว ') + el((end || Date.now()) - +e.dataset.since); });
}
setInterval(tick, 1000);
const bellBtn = () => `<button class="lo bell" data-act="bell" aria-label="การแจ้งเตือน ${M.unread || 0} รายการใหม่">${ic('bell', 18)}${M.unread ? `<span class="badge">${M.unread > 99 ? '99+' : M.unread}</span>` : ''}</button>`;
function refreshBell() { document.querySelectorAll('.bell').forEach((b) => { b.outerHTML = bellBtn(); }); }

// ---------- Web Push ----------
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
async function pushState() {
  if (!M.vapidPublicKey) return 'off';
  if (isIOS() && !standalone()) return 'ios-install';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub && Notification.permission === 'granted') {
      if (!M.pushCount) await api('/push/subscribe', { ...sub.toJSON(), device: devLabel() }).catch(() => {});
      return 'on';
    }
  } catch (e) { /* ignore */ }
  return 'ask';
}
function pushCard(st) {
  if (st === 'off') return '';
  if (st === 'on') return `<article class="card pushcard"><div class="row"><div class="row" style="justify-content:flex-start"><span class="ico g">${ic('bell')}</span><div><b>เปิดการแจ้งเตือนแล้ว</b><small>แจ้งเตือนลืมสแกน ใบงาน อนุมัติ และใบเสนอราคา</small></div></div><button class="btn sm ghost" data-act="pushtest">ส่งทดสอบ</button></div></article>`;
  const head = `<div class="row" style="justify-content:flex-start"><span class="ico">${ic('bell')}</span><div><h2>รับการแจ้งเตือน</h2><small>เตือนลืมสแกน ใบงานใหม่ ผลอนุมัติ ใบเสนอราคา — ไม่มีค่าใช้จ่าย</small></div></div>`;
  if (st === 'ask') return `<article class="card pushcard">${head}<button class="btn" data-act="pushon">${ic('bell', 18)} เปิดการแจ้งเตือน</button></article>`;
  if (st === 'ios-install') return `<article class="card pushcard">${head}<ol class="list steps-ios">
    <li><span class="n">1</span><span>แตะปุ่มแชร์ ${ic('share', 18)} ด้านล่างของ Safari</span></li>
    <li><span class="n">2</span><span>เลือก <b>เพิ่มไปยังหน้าจอโฮม</b> แล้วกด เพิ่ม</span></li>
    <li><span class="n">3</span><span>เปิดแอป <b>LBP</b> จากไอคอน เข้าสู่ระบบด้วย Face ID แล้วกด <b>เปิดการแจ้งเตือน</b></span></li></ol>
    <small>iPhone ต้องเป็น iOS 16.4 ขึ้นไป แจ้งเตือนจะทำงานเฉพาะแอปที่เปิดจากหน้าจอโฮม</small></article>`;
  if (st === 'denied') return `<article class="card pushcard">${head}<p class="calc">${isIOS() ? 'การแจ้งเตือนถูกปิดไว้ — เปิดได้ที่ <b>การตั้งค่า → การแจ้งเตือน → LBP → อนุญาตการแจ้งเตือน</b>' : 'การแจ้งเตือนถูกบล็อก — แตะไอคอนแม่กุญแจหน้าช่องที่อยู่เว็บ → <b>สิทธิ์ → การแจ้งเตือน → อนุญาต</b> แล้วรีเฟรชหน้านี้'}</p></article>`;
  return `<article class="card pushcard">${head}<p class="calc">เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน ใช้ Chrome บน Android หรือแอปที่เพิ่มไว้หน้าจอโฮมบน iPhone</p></article>`;
}
async function enablePush() {
  const perm = await Notification.requestPermission(); // ต้องเรียกทันทีจากการแตะของผู้ใช้ (iOS)
  if (perm !== 'granted') { toast('ไม่ได้อนุญาตการแจ้งเตือน'); render(); return; }
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(M.vapidPublicKey) });
  await api('/push/subscribe', { ...sub.toJSON(), device: devLabel() });
  M.pushCount = 1; toast('เปิดการแจ้งเตือนแล้ว'); render();
}
async function showNotifications() {
  const { notifications: n } = await api('/notifications');
  openSheet(`<div class="row"><h2>การแจ้งเตือน</h2><button class="link" data-act="close">ปิด</button></div>
  <ul class="list vl">${n.map((x) => `<li class="${x.read_at ? '' : 'unread'}" data-nurl="${esc(x.url || '/')}"><span class="ico">${ic('bell')}</span><div style="flex:1"><div class="row"><b>${esc(x.title)}</b><small>${whenOf(x.at)}</small></div><small>${esc(x.body || '')}</small></div></li>`).join('') || '<li class="empty">ยังไม่มีการแจ้งเตือน</li>'}</ul>`);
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
  if (e.data?.type === 'push') { try { const m = await api('/me'); M.unread = m.unread; refreshBell(); } catch (_) {} }
});
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (ME && v !== VIEW && ROLE_VIEWS[ME.role].includes(v)) { VIEW = v; render(); } });

function openSheet(html) { $('#sheet').innerHTML = html; $('#ov').classList.add('on'); }
function closeSheet() { $('#ov').classList.remove('on'); PV = null; }

const V = {};

// ---------- clock ----------
V.clock = async () => {
  const [m, st] = await Promise.all([api('/me'), api('/stats')]);
  M = m; refreshBell();
  const ps = await pushState();
  const r = ME.role, p = m.punches, steps = m.steps, nx = steps.find((k) => !p[k]), c = m.config;
  const inMin = p.in ? minOf(p.in.at) : 0, late = p.in && inMin > c.start ? inMin - c.start : 0;
  let status = !p.in ? 'ยังไม่ได้ลงเวลาเข้างาน' : p.out ? 'ออกงานแล้ว' : p.brk && !p.back ? 'กำลังพักเที่ยง' : r === 'driver' ? 'กำลังปฏิบัติงานนอกสถานที่' : 'กำลังปฏิบัติงาน';
  let side = '';
  if (r === 'office') side = `<article class="card"><h2>เวลาทำงาน Office</h2><ul class="list vl"><li><span class="ico">${ic('clock')}</span><div><b>${min2hm(c.start)} – ${min2hm(c.end)} น.</b><small>สแกนหลัง ${min2hm(c.start)} นับเป็นมาสายอัตโนมัติ</small></div></li><li><span class="ico">${ic('cal')}</span><div><b>พักเที่ยง ${c.lunch} นาที</b><small>สแกนออกพัก–กลับเข้างาน ถ้าเกินเวลาระบบบันทึกไว้</small></div></li></ul><button class="btn ghost" data-go="workload">${ic('chart', 18)} บันทึก Workload วันนี้</button></article>`;
  if (r === 'driver') {
    const s = (await api('/stops')).stops, d = s.filter((x) => x.done_at).length, n = s.find((x) => !x.done_at);
    side = `<article class="card"><div class="row"><h2>จุดส่งของวันนี้</h2><span class="chip c-info">${d}/${s.length} จุด</span></div><div class="bar"><i style="--w:${s.length ? (d / s.length) * 100 : 0}%"></i></div><p>${!s.length ? 'ยังไม่มีใบงานวันนี้' : n ? `จุดถัดไป: <b>${esc(n.name)}</b>${n.plan_time ? ' · นัด ' + n.plan_time : ''}` : 'ส่งของครบทุกจุดแล้ว'}</p><button class="btn" data-go="route">${ic('route', 18)} เปิดเส้นทาง & เช็คอินจุด</button></article>`;
  }
  if (r === 'sales') {
    const v = (await api('/visits')).visits;
    side = `<article class="card"><h2>งานขายวันนี้</h2><div class="kpis"><div class="kpi k-b"><div class="num">${v.length}</div><small>เยี่ยมลูกค้า</small></div></div><button class="btn" data-go="visits">${ic('pin', 18)} เช็คอินเยี่ยมลูกค้า</button></article>`;
  }
  const used = Object.values(st.used).reduce((a, b) => a + b, 0);
  const devHtml = m.deviceRequest === 'pending' ? '<span class="chip c-warn">รออนุมัติเปลี่ยนเครื่อง</span>' : '<button class="link" data-act="devreq">ขอเปลี่ยนเครื่อง</button>';
  return `<section class="hero">
  <div class="row"><div><h1>สวัสดี คุณ${esc(ME.name.split(' ')[0])}</h1><p class="date">${thDate()}</p></div></div>
  <div class="big" id="tick">--:--:--</div>
  <p class="stat">${status}${late ? ` · <b>มาสาย ${late} นาที</b>` : ''}</p>
  ${p.brk && !p.back ? `<p class="lunch" id="lunch" data-brk="${p.brk.at}"></p>` : ''}
  ${nx ? `<button class="punch ${nx === 'out' ? 'out' : ''}" data-act="punch" data-k="${nx}">${ic('finger', 22)} สแกน${KIND_TH[nx]}</button>` : `<div class="donebox">${ic('check')} ลงเวลาครบแล้ววันนี้</div>`}
  <div class="steps">${steps.map((k) => `<div class="${p[k] ? 'on' : ''}"><span>${KIND_TH[k]}</span><b>${p[k] ? hmOf(p[k].at) : '--:--'}</b>${p[k] ? `<i>${ic('finger', 15)}${p[k].selfie ? ic('cam', 15) : ''}${p[k].inZone === 0 ? ic('alert', 15) : ''}</i>` : ''}</div>`).join('')}</div>
  </section>
  ${pushCard(ps)}
  <div class="grid">
  <article class="card"><h2>ยืนยันตัวตนทุกครั้งที่สแกน</h2><ul class="list vl">
  <li><span class="ico g">${ic('pin')}</span><div><b>ตำแหน่ง GPS ในเขตที่กำหนด</b><small>${r === 'office' ? `รัศมี ${c.officeR} ม. รอบสำนักงาน` : r === 'driver' ? 'สแกนเข้า–ออกที่บริษัท เช็คอินทุกจุดส่ง' : 'บันทึกพิกัดทุกครั้ง'}</small></div></li>
  <li><span class="ico g">${ic('finger')}</span><div><b>Face ID / ลายนิ้วมือ (passkey)</b><small>ยืนยันในเครื่อง บริษัทไม่เก็บข้อมูลใบหน้า</small></div></li>
  <li><span class="ico g">${ic('cam')}</span><div><b>สุ่มถ่ายเซลฟี่ ~${Math.round(c.selfieRate * 100)}% ของการสแกน</b><small>และทุกครั้งที่อยู่นอกเขตหรือไม่มี GPS</small></div></li>
  <li><span class="ico g">${ic('dev')}</span><div style="flex:1"><b>ผูกกับ ${esc(m.device?.label || 'เครื่องนี้')}</b><small>1 คน 1 เครื่อง เปลี่ยนเครื่องต้องให้ผู้จัดการอนุมัติ</small>${devHtml}</div></li></ul></article>
  ${side}
  <article class="card"><div class="row"><h2>สถิติเดือนนี้</h2><button class="link" data-go="leave">ดูทั้งหมด</button></div>
  <div class="kpis"><div class="kpi ${st.late ? 'k-a' : ''}"><div class="num">${st.late}</div><small>มาสาย (${st.lateMin} นาที)</small></div><div class="kpi ${st.absent ? 'k-r' : ''}"><div class="num">${st.absent}</div><small>ขาดงาน</small></div><div class="kpi k-b"><div class="num">${used}</div><small>วันลาที่ใช้ปีนี้</small></div></div></article>
  </div>`;
};

function drawVerify() {
  if (!PV) return;
  const st = PV.step, lbl = KIND_TH[PV.kind];
  const chips = [['GPS', st >= 1], ['Passkey', st >= 2], ...(PV.selfie ? [['เซลฟี่', st >= 3]] : [])].map((c) => `<span class="chip ${c[1] ? 'c-ok' : ''}">${c[1] ? ic('check', 14) : ''} ${c[0]}</span>`).join('');
  const zone = PV.distance === null || PV.distance === undefined ? 'ไม่พบสัญญาณ GPS' : PV.inZone ? `อยู่ในเขต (ห่าง ${PV.distance} ม.)` : PV.zoneRequired ? `นอกเขตบริษัท ห่าง ${PV.distance} ม.` : 'บันทึกพิกัดแล้ว';
  const body = st === 0 ? `<div class="vring scan">${ic('pin', 54)}</div><h2>กำลังตรวจตำแหน่ง…</h2><small>กรุณาอนุญาตการเข้าถึงตำแหน่ง</small>`
    : st === 1 ? `<div class="vring">${ic('finger', 58)}</div><h2>ยืนยันด้วย Face ID หรือลายนิ้วมือ</h2><small>${esc(zone)}</small>${PV.err ? `<p class="chip c-bad">${esc(PV.err)}</p>` : ''}<button class="btn" data-act="vpk" style="min-width:220px">${ic('finger', 20)} ยืนยันตัวตน</button>`
      : st === 1.5 ? `<div class="vring scan">${ic('face', 58)}</div><h2>กำลังยืนยัน…</h2><small>ทำตามที่เครื่องแจ้ง</small>`
        : st === 2 ? `<div class="vring">${ic('cam', 54)}</div><h2>ถ่ายเซลฟี่ยืนยัน</h2><small>เหตุผล: ${esc(PV.reason)} · รูปนี้ให้ผู้จัดการตรวจย้อนหลังเท่านั้น</small><label class="btn filebtn" style="min-width:220px">${ic('cam', 20)} เปิดกล้องหน้า<input type="file" accept="image/*" capture="user" data-selfie aria-label="ถ่ายเซลฟี่"></label>`
          : st === 2.5 ? `<div class="vring scan">${ic('srv', 54)}</div><h2>กำลังบันทึก…</h2>`
            : `<div class="vring ok">${ic('check', 58)}</div><h2>สแกน${lbl}สำเร็จ</h2>`;
  openSheet(`<div class="row"><h2>สแกน${lbl}</h2>${st < 2.5 ? '<button class="link" data-act="close">ยกเลิก</button>' : ''}</div><div class="vsteps">${chips}</div><div class="vf">${body}</div>`);
}
async function startPunch(kind) {
  PV = { kind, step: 0 }; drawVerify();
  const pos = await getPos();
  if (!PV) return;
  try { Object.assign(PV, await api('/punch/options', { kind, ...pos }), { step: 1 }); drawVerify(); } catch (e) { closeSheet(); toast(e.message); }
}
async function verifyPasskey() {
  PV.step = 1.5; PV.err = null; drawVerify();
  try {
    PV.response = await WA.startAuthentication({ optionsJSON: PV.options });
    if (PV.selfie) { PV.step = 2; drawVerify(); } else await finishPunch();
  } catch (e) { if (PV) { PV.step = 1; PV.err = waErr(e); drawVerify(); } }
}
async function finishPunch() {
  PV.step = 2.5; drawVerify();
  try {
    const r = await api('/punch', { challengeId: PV.challengeId, response: PV.response, photo: PV.photo || null });
    PV.step = 3; drawVerify();
    setTimeout(() => { closeSheet(); toast(r.message); render(); }, 700);
  } catch (e) { closeSheet(); toast(e.message); render(); }
}

// ---------- driver ----------
function otCard(o, mgr) {
  const mx = Math.max(o.claim_min, o.cert_min, 60);
  return `<article class="card"><div class="row"><div><h3>${esc(o.name)}</h3><small>${fD(o.day)} · ส่งของ ${o.stops_done} จุด</small></div>${stChip(o.status)}</div>
  <div class="otb"><div><span>ขอตามเวลาสแกน</span><span class="bar"><i class="r" style="--w:${(o.claim_min / mx) * 100}%"></i></span><b>${dur(o.claim_min)}</b></div>
  <div><span>ระบบรับรอง</span><span class="bar"><i class="g" style="--w:${(o.cert_min / mx) * 100}%"></i></span><b>${dur(o.cert_min)}</b></div></div>
  <p class="calc">${o.last_done ? `ส่งจุดสุดท้าย ${hmOf(o.last_done)} + เดินทางกลับ ${o.return_min} นาที + 15 นาที → รับรองถึง ${min2hm(o.cert_end_min)}` : 'ไม่มีจุดส่งที่ส่งเสร็จ'} · สแกนออก ${hmOf(o.out_at)}</p>
  ${o.flags.length ? `<ul class="list flags">${o.flags.map((f) => `<li>${ic('alert', 16)}<span>${esc(f)}</span></li>`).join('')}</ul>` : `<p class="chip c-ok">${ic('check', 14)} ไม่พบความผิดปกติ</p>`}
  ${mgr && o.status === 'pending' ? `<div class="acts"><button class="btn green" data-act="otok" data-id="${o.id}">อนุมัติ ${dur(o.cert_min)}</button><button class="btn red" data-act="otno" data-id="${o.id}">ไม่อนุมัติ</button></div>` : ''}</article>`;
}
V.route = async () => {
  const [{ stops: s }, { ot }] = await Promise.all([api('/stops'), api('/ot')]);
  const c = M.config, d = s.filter((x) => x.done_at).length, nx = s.find((x) => !x.done_at);
  let est = '';
  if (s.length) {
    const last = s[s.length - 1], all = !nx;
    const ld = all ? Math.max(...s.map((x) => minOf(x.done_at))) : last.plan_time ? +last.plan_time.slice(0, 2) * 60 + +last.plan_time.slice(3) + 30 : null;
    if (ld !== null) { const ce = ld + last.return_min + 15; est = `<p class="calc">${all ? `ส่งจุดสุดท้าย ${min2hm(ld)}` : `ประมาณจากแผน: จุดสุดท้าย ~${min2hm(ld)}`} + เดินทางกลับ ${last.return_min} นาที + 15 นาที = รับรองเวลางานถึง <b>${min2hm(ce)}</b></p><div class="kpis"><div class="kpi k-g"><div class="num">${dur(Math.max(0, ce - c.end))}</div><small>OT สูงสุดที่ระบบรับรอง</small></div></div><small>สแกนออกหลัง ${min2hm(ce)} จะไม่นับเป็น OT · ระบบสร้างคำขอ OT ให้อัตโนมัติเมื่อสแกนออก</small>`; }
  }
  return `<div class="hd"><div><h1>เส้นทาง & OT</h1><p>เช็คอินทุกจุดส่งของ ระบบคำนวณ OT จากงานจริงให้อัตโนมัติ</p></div><span class="chip c-info">${d}/${s.length} จุดเสร็จ</span></div>
  <div class="g2"><article class="card"><h2>ใบงานวันนี้</h2>
  ${s.length ? `<ol class="list">${s.map((x, i) => `<li class="stop ${x.done_at ? 'd' : x.arr_at ? 'a' : x === nx ? 'nx' : ''}"><span class="n">${x.done_at ? ic('check', 16) : i + 1}</span><div class="sb"><b>${esc(x.name)}</b><small>${esc(x.doc_no || '-')}${x.plan_time ? ' · นัดส่ง ' + x.plan_time : ''}</small>${x.arr_at ? `<span class="tm">ถึง ${hmOf(x.arr_at)}${x.arr_dist !== null && x.arr_dist > c.stopR ? ` (ห่างจุด ${x.arr_dist} ม.)` : ''}${x.done_at ? ' · ส่งเสร็จ ' + hmOf(x.done_at) : ''}</span>` : ''}
  ${x === nx ? (!x.arr_at ? `<div class="acts"><button class="btn sm" data-act="arr" data-id="${x.id}">${ic('pin', 16)} เช็คอินถึงจุด</button></div>` : `<div class="acts"><label class="btn sm green filebtn">${ic('cam', 16)} ถ่ายรูปใบส่งของที่ลงนาม และส่งเสร็จ<input type="file" accept="image/*" capture="environment" data-stopphoto="${x.id}"></label></div>`) : ''}</div></li>`).join('')}</ol>` : '<p class="empty">ยังไม่มีใบงานวันนี้ ผู้จัดการจะเพิ่มจุดส่งให้</p>'}</article>
  <div style="display:grid;gap:18px;align-content:start"><article class="card"><h2>OT วันนี้ (คำนวณอัตโนมัติ)</h2>${est || '<p class="empty">ยังไม่มีข้อมูล</p>'}</article>
  <article class="card"><h2>ระบบป้องกันการโกง OT</h2><ul class="list rules">
  ${[['route', 'OT นับจากงานจริง', 'เวลาส่งของจุดสุดท้าย + เวลาเดินทางกลับตามใบงาน ไม่ใช่เวลาที่กดออกงาน'], ['pin', 'เช็คอินต้องอยู่ที่ลูกค้า', `พิกัดต้องอยู่ในรัศมี ${c.stopR} ม. ของจุดส่ง พร้อมรูปใบส่งของที่ลูกค้าลงนาม`], ['shield', 'สแกนออกที่บริษัท', 'สแกนออกนอกเขตบริษัทติดธงและต้องถ่ายเซลฟี่'], ['check', 'ผู้จัดการอนุมัติก่อนจ่าย', 'เห็น OT ที่ขอกับที่ระบบรับรองคู่กัน']].map((x) => `<li><span class="ico">${ic(x[0])}</span><div><b>${x[1]}</b><p><small>${x[2]}</small></p></div></li>`).join('')}</ul></article></div></div>
  <h2>ประวัติ OT ของฉัน</h2><div class="grid">${ot.map((o) => otCard(o, false)).join('') || '<p class="card empty">ยังไม่มีรายการ</p>'}</div>`;
};

// ---------- sales ----------
const ctItem = (c) => `<li class="ct"><span class="av">${esc(c.first_name[0])}</span><div><div class="row" style="justify-content:flex-start;gap:8px"><b>${esc(c.first_name + ' ' + (c.last_name || ''))}</b>${tyChip(c.org_type)}</div><small>${esc(c.org)}${c.dept ? ' · ' + esc(c.dept) : ''}</small><small>โทร ${esc(c.phone || '-')} · ผู้ดูแล ${esc(c.owner || '-')}</small></div>${c.phone ? `<a class="call" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}" aria-label="โทรหา ${esc(c.first_name)}">${ic('phone')}</a>` : ''}</li>`;
async function loadContacts() { const r = await api(`/contacts?type=${CF === 'all' ? '' : CF}&q=${encodeURIComponent(CQ)}`); S.contacts = r; return r; }
V.visits = async () => {
  const [{ visits: v, reportAt }, ct] = await Promise.all([api('/visits'), loadContacts()]);
  const vc = (t) => v.filter((x) => x.org_type === t).length, tot = Object.values(ct.counts).reduce((a, b) => a + b, 0);
  return `<div class="hd"><div><h1>เยี่ยมลูกค้า</h1><p>เช็คอินทุกครั้งที่เข้าเสนอขาย ข้อมูลผู้ติดต่อเก็บเป็นของบริษัท</p></div><button class="btn" data-act="visit">${ic('pin', 18)} เช็คอินเยี่ยมลูกค้า</button></div>
  <div class="kpis"><div class="kpi k-b"><div class="num">${v.length}</div><small>เยี่ยมวันนี้</small></div>${Object.entries(ORG).map(([k, o]) => `<div class="kpi"><div class="row"><div class="num">${vc(k)}</div><span class="ico">${ic(o.ic)}</span></div><small>${o.n}</small></div>`).join('')}</div>
  <div class="g2"><article class="card"><h2>เช็คอินวันนี้</h2><ul class="list vl">${v.map((x) => `<li><span class="ico">${ic('pin')}</span><div style="flex:1"><div class="row"><b>${esc(x.org)}</b>${tyChip(x.org_type)}</div><div class="row"><small>${hmOf(x.at)} · ${esc(x.person)}</small><span class="chip ${x.result === 'ไม่สนใจ' ? 'c-bad' : x.result === 'ขอใบเสนอราคา' ? 'c-info' : 'c-ok'}">${esc(x.result)}</span></div><small>${esc(x.dept || '-')} · ${esc(x.topic || '-')}</small></div></li>`).join('') || '<li class="empty">ยังไม่มีการเช็คอินวันนี้</li>'}</ul></article>
  <article class="card"><div class="row"><h2>รายงานประจำวัน</h2>${reportAt ? `<span class="chip c-ok">ส่งแล้ว ${hmOf(reportAt)}</span>` : '<span class="chip c-warn">ส่งอัตโนมัติ 17:00</span>'}</div>
  <p class="calc">เยี่ยมลูกค้า ${v.length} ราย (${Object.entries(ORG).map(([k, o]) => o.n + ' ' + vc(k)).join(' · ')})</p>
  <label class="f">สรุปเพิ่มเติม / แผนงานพรุ่งนี้<textarea id="dr-note" placeholder="เช่น ลูกค้าขอสาธิตสินค้า นัดพรุ่งนี้ 10:00"></textarea></label>
  <button class="btn" data-act="report">${ic('send', 18)} ${reportAt ? 'ส่งฉบับแก้ไขถึงผู้จัดการ' : 'ส่งรายงานถึงผู้จัดการ'}</button></article></div>
  <article class="card"><div class="row"><h2>สมุดรายชื่อลูกค้า</h2><small>ถ้า Sales ลาออก ผู้จัดการโอนรายชื่อให้คนใหม่ได้</small></div>
  <div class="seg">${[['all', 'ทั้งหมด', tot], ...Object.entries(ORG).map(([k, o]) => [k, o.n, ct.counts[k] || 0])].map((x) => `<button class="${CF === x[0] ? 'on' : ''}" data-cf="${x[0]}">${x[1]} ${x[2]}</button>`).join('')}</div>
  <input class="in" id="csearch" type="search" placeholder="ค้นหาหน่วยงาน ชื่อ เบอร์โทร แผนก" value="${esc(CQ)}" aria-label="ค้นหาลูกค้า">
  <ul class="list" id="clist">${ct.contacts.map(ctItem).join('') || '<li class="empty">ไม่พบรายชื่อ</li>'}</ul></article>`;
};
function drawVisit() {
  const vt = VD.ty, o = ORG[vt];
  openSheet(`<div class="row"><h2>เช็คอินเยี่ยมลูกค้า</h2><button class="link" data-act="close">ปิด</button></div>
  <p class="chip c-ok" style="justify-self:start">${ic('pin', 14)} บันทึกพิกัดและเวลาอัตโนมัติ</p>
  <div class="f"><span>ประเภทหน่วยงาน</span><div class="tyseg">${Object.entries(ORG).map(([k, x]) => `<button type="button" class="${vt === k ? 'on' : ''}" data-act="vty" data-v="${k}" aria-pressed="${vt === k}">${ic(x.ic, 22)}<span>${x.n}</span></button>`).join('')}</div></div>
  <label class="f">ชื่อหน่วยงาน<input id="v-org" list="orgs" value="${esc(VD.org)}" placeholder="${o.ph}"></label>
  <datalist id="orgs">${[...new Set((S.contacts?.contacts || []).filter((c) => c.org_type === vt).map((c) => c.org))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
  <datalist id="depts">${o.dp.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
  <div class="f2"><label class="f">ชื่อ<input id="v-fn" value="${esc(VD.fn)}" autocomplete="off"></label><label class="f">นามสกุล<input id="v-ln" value="${esc(VD.ln)}" autocomplete="off"></label></div>
  <div class="f2"><label class="f">เบอร์โทร<input id="v-ph" type="tel" inputmode="tel" value="${esc(VD.ph)}" placeholder="08x-xxx-xxxx"></label><label class="f">แผนก<input id="v-dept" list="depts" value="${esc(VD.dept)}" placeholder="${esc(o.dp[0])}"></label></div>
  <label class="f">สินค้า / เรื่องที่เสนอ<input id="v-topic" value="${esc(VD.topic)}"></label>
  <label class="f">ผลการเข้าพบ<select id="v-res">${['สนใจ', 'ขอใบเสนอราคา', 'นัดครั้งถัดไป', 'ไม่สนใจ'].map((x) => `<option ${VD.res === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
  <small>เลือก "ขอใบเสนอราคา" ระบบส่งคำขอไปที่ Office ทันที</small>
  <button class="btn" data-act="sv-visit">${ic('check', 18)} บันทึกการเช็คอิน</button>`);
}
const readVisit = () => { for (const [k, id] of [['org', 'v-org'], ['fn', 'v-fn'], ['ln', 'v-ln'], ['ph', 'v-ph'], ['dept', 'v-dept'], ['topic', 'v-topic'], ['res', 'v-res']]) { const e = document.getElementById(id); if (e) VD[k] = e.value; } };

// ---------- quotes ----------
function qCard(q, slaMs) {
  const end = q.sent_at || 0, e = (end || Date.now()) - q.requested_at, cls = e > slaMs ? 'c-bad' : e > slaMs / 2 ? 'c-warn' : 'c-ok';
  const staff = ME.role === 'office' || ME.role === 'manager';
  const log = [[q.requested_at, q.sales], [q.taken_at, q.taker], [q.sent_at, q.sender], [q.confirmed_at, q.sales]];
  let act = '';
  if (staff && q.status === 0) act = `<div class="acts"><button class="btn sm" data-act="qtake" data-id="${q.id}">รับเรื่อง / เริ่มจัดทำ</button></div>`;
  if (staff && q.status === 1) act = `<div class="f2"><input class="in" id="qn-${q.id}" placeholder="เลขที่ใบเสนอราคา" aria-label="เลขที่ใบเสนอราคา"><button class="btn sm" data-act="qsend" data-id="${q.id}">${ic('send', 16)} ส่งให้ Sales</button></div>`;
  if (ME.role === 'sales' && q.status === 2) act = `<div class="acts"><button class="btn sm green" data-act="qconf" data-id="${q.id}">${ic('check', 16)} ยืนยันได้รับใบเสนอราคา</button></div>`;
  return `<article class="card"><div class="row"><div><small class="mono">${esc(q.code)}${q.quote_no ? ' · ' + esc(q.quote_no) : ''}</small><h3>${esc(q.customer)}</h3>${tyChip(q.org_type)}</div><span class="chip ${cls}" data-since="${q.requested_at}" data-end="${end}"></span></div>
  <p>${esc(q.items)}</p><small>ขอโดย ${esc(q.sales)} · ต้องการ ${esc(q.need || '-')}</small>
  <ol class="trk">${QST.map((t, i) => `<li class="${log[i][0] ? 'on' : ''}"><span></span><b>${t}</b><small>${log[i][0] ? whenOf(log[i][0]) + ' · ' + esc(String(log[i][1] || '').split(' ')[0]) : 'รอ'}</small></li>`).join('')}</ol>${act}</article>`;
}
V.quotes = async () => {
  const { quotes, kpi, slaMs } = await api('/quotes?f=' + QF);
  return `<div class="hd"><div><h1>ใบเสนอราคา</h1><p>ติดตามทุกขั้น ใครขอ ใครรับเรื่อง ส่งเมื่อไร ใช้เวลาเท่าไร · เป้าหมาย ${slaMs / 3600e3} ชม.</p></div>${ME.role === 'sales' ? `<button class="btn" data-act="newquote">${ic('plus', 18)} ขอใบเสนอราคา</button>` : ''}</div>
  <div class="kpis"><div class="kpi k-b"><div class="num">${kpi.open || 0}</div><small>รอจัดทำ</small></div><div class="kpi k-r"><div class="num">${kpi.over || 0}</div><small>เกิน ${slaMs / 3600e3} ชม.</small></div><div class="kpi k-g"><div class="num">${kpi.avg ? (kpi.avg / 3600e3).toFixed(1) : '–'}</div><small>ชม. เฉลี่ยต่อใบ (30 วัน)</small></div></div>
  <div class="seg">${[['open', 'กำลังดำเนินการ'], ['done', 'ปิดงานแล้ว'], ['all', 'ทั้งหมด']].map((x) => `<button class="${QF === x[0] ? 'on' : ''}" data-qf="${x[0]}">${x[1]}</button>`).join('')}</div>
  <div class="grid">${quotes.map((q) => qCard(q, slaMs)).join('') || '<p class="card empty">ไม่มีรายการ</p>'}</div>`;
};

// ---------- workload ----------
V.workload = async () => {
  const w = await api('/workload');
  WLC = { ...w.counts }; S.wl = w;
  const tot = WL.reduce((a, x) => a + (WLC[x[0]] || 0), 0);
  const hist = []; for (let i = 6; i >= 0; i--) { const d = dayISO(Date.now() - i * 864e5); const h = w.history.find((x) => x.day === d); hist.push([d, i === 0 ? tot : h ? h.total : 0]); }
  const mx = Math.max(...hist.map((h) => h[1]), 1);
  return `<div class="hd"><div><h1>Workload วันนี้</h1><p>กด + / − ตามงานที่ทำ ระบบบันทึกทันที และส่งสรุปถึงผู้จัดการอัตโนมัติ 17:00</p></div><div class="kpi k-b" style="min-width:150px"><div class="num" id="wltot">${tot}</div><small>รายการรวมวันนี้</small></div></div>
  <div class="wl">${WL.map((x) => `<div class="stp"><div><b>${x[1]}</b><small>${x[2]}</small></div><button data-act="wl" data-k="${x[0]}" data-d="-1" aria-label="ลด ${x[1]}">−</button><span class="v" id="wl-${x[0]}">${WLC[x[0]] || 0}</span><button data-act="wl" data-k="${x[0]}" data-d="1" aria-label="เพิ่ม ${x[1]}">+</button></div>`).join('')}</div>
  <div class="row"><button class="btn" data-act="wlsend">${ic('send', 18)} ${w.sentAt ? 'ส่งฉบับปรับปรุงถึงผู้จัดการ' : 'ส่งรายงานถึงผู้จัดการ'}</button>${w.sentAt ? `<span class="chip c-ok">${ic('check', 14)} ส่งแล้ว ${hmOf(w.sentAt)}</span>` : '<span class="chip c-warn">ยังไม่ได้ส่ง · ส่งอัตโนมัติ 17:00</span>'}</div>
  <article class="card"><h2>7 วันล่าสุด</h2><div class="cols">${hist.map((h, i) => `<div class="${i === 6 ? 't' : ''}"><b>${h[1]}</b><i style="--h:${(h[1] / mx) * 100}%"></i><span>${i === 6 ? 'วันนี้' : new Date(h[0] + 'T12:00:00+07:00').toLocaleDateString('th-TH', { weekday: 'short', timeZone: TZ })}</span></div>`).join('')}</div></article>`;
};

// ---------- leave ----------
V.leave = async () => {
  const [st, { leaves }] = await Promise.all([api('/stats'), api('/leaves')]);
  return `<div class="hd"><div><h1>การลา & สถิติ</h1><p>สรุป ขาด ลา มาสาย และยื่นใบลาออนไลน์</p></div><button class="btn" data-act="newleave">${ic('plus', 18)} ยื่นใบลา</button></div>
  <div class="kpis"><div class="kpi k-a"><div class="num">${st.late}</div><small>มาสายเดือนนี้ · ${st.lateMin} นาที</small></div><div class="kpi k-r"><div class="num">${st.absent}</div><small>ขาดงานเดือนนี้</small></div>${LEAVE_TYPES.map((k) => `<div class="kpi"><div class="num">${st.used[k]}</div><small>${k}ปีนี้ (วัน)</small></div>`).join('')}</div>
  <div class="g2"><article class="card"><h2>วันลาคงเหลือปีนี้</h2>${LEAVE_TYPES.map((k) => { const b = st.balance[k], left = b - st.used[k]; return `<div style="display:grid;gap:6px"><div class="row"><b>${k}</b><small>เหลือ ${left} จาก ${b} วัน</small></div><div class="bar"><i style="--w:${(left / b) * 100}%"></i></div></div>`; }).join('')}</article>
  <article class="card"><h2>ใบลาของฉัน</h2><ul class="list vl">${leaves.map((l) => `<li><span class="ico">${ic('cal')}</span><div style="flex:1"><div class="row"><b>${esc(l.type)} · ${l.days} วัน</b>${stChip(l.status)}</div><small>${fD(l.date_from)}${l.date_to !== l.date_from ? ' – ' + fD(l.date_to) : ''} · ${esc(l.reason)}</small></div></li>`).join('') || '<li class="empty">ยังไม่มีใบลา</li>'}</ul></article></div>`;
};
function drawLeave() {
  const t = dayISO();
  openSheet(`<div class="row"><h2>ยื่นใบลา</h2><button class="link" data-act="close">ปิด</button></div>
  <label class="f">ประเภทการลา<select id="l-type">${LEAVE_TYPES.map((x) => `<option>${x}</option>`).join('')}</select></label>
  <div class="f2"><label class="f">ตั้งแต่วันที่<input id="l-from" type="date" value="${t}"></label><label class="f">ถึงวันที่<input id="l-to" type="date" value="${t}"></label></div>
  <label class="f">ช่วงเวลา<select id="l-half"><option>เต็มวัน</option><option>ครึ่งวันเช้า</option><option>ครึ่งวันบ่าย</option></select></label>
  <label class="f">เหตุผล<textarea id="l-reason"></textarea></label>
  <label class="f">แนบรูปเอกสาร (เช่น ใบรับรองแพทย์)<input id="l-file" type="file" accept="image/*"></label>
  <button class="btn" data-act="sv-leave">${ic('send', 18)} ส่งใบลาถึงผู้จัดการ</button>`);
}

// ---------- manager ----------
V.dash = async () => {
  const [d, m] = await Promise.all([api('/dashboard'), api('/me')]), rows = d.rows, cnt = (k) => rows.filter((r) => r.cls === k).length;
  M = m; refreshBell();
  const ps = await pushState();
  const mx = Math.max(...Object.values(d.workload), 1), pe = d.pending;
  const card = (go, icon, cls, chip, title, sub) => `<button class="card" style="text-align:start;color:inherit" data-go="${go}"><div class="row"><span class="ico ${cls}">${ic(icon)}</span>${chip}</div><h3>${title}</h3><small>${sub}</small></button>`;
  return `<div class="hd"><div><h1>ภาพรวมวันนี้</h1><p>${thDate()}</p></div></div>
  <div class="kpis"><div class="kpi k-g"><div class="num">${cnt('c-ok') + cnt('c-warn')}<small style="display:inline;font-size:16px"> / ${rows.length}</small></div><small>มาทำงาน</small></div><div class="kpi k-a"><div class="num">${cnt('c-warn')}</div><small>มาสาย</small></div><div class="kpi k-b"><div class="num">${cnt('c-info')}</div><small>ลา</small></div><div class="kpi k-r"><div class="num">${cnt('c-bad')}</div><small>ยังไม่ลงเวลา</small></div></div>
  ${pushCard(ps)}
  <div class="grid">
  ${card('approve', 'truck', 'r', `<span class="chip c-warn">${pe.ot} รายการ</span>`, 'OT รออนุมัติ', `${pe.otFlagged} รายการถูกระบบติดธง`)}
  ${card('quotes', 'file', '', `<span class="chip ${d.quotes.over ? 'c-bad' : 'c-ok'}">${d.quotes.over || 0} เกินเวลา</span>`, `ใบเสนอราคาค้าง ${d.quotes.open || 0} ใบ`, 'ดูว่าค้างที่ขั้นไหน ใครรับผิดชอบ')}
  ${card('approve', 'cam', '', `<span class="chip c-warn">${pe.audits} รูป</span>`, 'สุ่มตรวจเซลฟี่', `คำขอเปลี่ยนเครื่อง ${pe.devices}`)}
  ${card('approve', 'cal', 'g', `<span class="chip c-warn">${pe.leaves} ใบ</span>`, 'ใบลารออนุมัติ', 'อนุมัติได้จากมือถือทันที')}
  </div>
  <div class="g2"><article class="card"><h2>การลงเวลาวันนี้</h2>${rows.length ? `<table class="stack"><thead><tr><th>พนักงาน</th><th>ตำแหน่ง</th><th>เข้างาน</th><th>สถานะ</th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.position || ROLE_TH[r.role])}</td><td>${r.in ? hmOf(r.in) + (r.inZone === 0 ? ' ' + ic('alert', 14) : '') : '–'}</td><td><span class="chip ${r.cls}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table>` : '<p class="empty">ยังไม่มีพนักงาน เพิ่มได้ที่เมนูพนักงาน</p>'}</article>
  <article class="card"><div class="row"><h2>Workload ทีมวันนี้</h2><button class="link" data-go="reports">รายงานทั้งหมด</button></div>${WL.map((w) => `<div style="display:grid;gap:5px"><div class="row"><span style="font-size:14px">${w[1]}</span><b>${d.workload[w[0]]} ${w[2]}</b></div><div class="bar"><i style="--w:${(d.workload[w[0]] / mx) * 100}%"></i></div></div>`).join('')}<small>รวมจากรายงานที่ส่งถึงคุณแล้ว ${d.wlReports} ฉบับ · เยี่ยมลูกค้าวันนี้ ${Object.entries(ORG).map(([k, o]) => o.n + ' ' + (d.visits[k] || 0)).join(' · ')}</small></article></div>`;
};
V.approve = async () => {
  const [{ ot }, { audits }, { requests }, { leaves }] = await Promise.all([api('/ot'), api('/audits'), api('/device-requests'), api('/leaves?all=1')]);
  const pot = ot.filter((o) => o.status === 'pending'), pau = audits.filter((a) => a.status === 'pending'), plv = leaves.filter((l) => l.status === 'pending');
  const done = leaves.filter((l) => l.status !== 'pending');
  return `<div class="hd"><div><h1>รออนุมัติ</h1><p>OT แสดงคู่กันระหว่างเวลาที่ขอกับเวลาที่ระบบรับรองจากงานจริง</p></div></div>
  <h2>OT พนักงานขับรถ</h2><div class="grid">${pot.map((o) => otCard(o, true)).join('') || '<p class="card empty">ไม่มี OT รออนุมัติ</p>'}</div>
  <h2>สุ่มตรวจเซลฟี่</h2><div class="grid">${pau.map((a) => `<article class="card"><div class="aud">${a.photo_key ? `<a href="${photoUrl(a.photo_key)}" target="_blank" rel="noopener"><img src="${photoUrl(a.photo_key)}" alt="เซลฟี่ของ ${esc(a.name)}" loading="lazy"></a>` : `<div class="ph">${esc(a.name[0])}<small>ไม่มีรูป</small></div>`}<div><h3>${esc(a.name)}</h3><small>สแกน${KIND_TH[a.kind] || ''} ${whenOf(a.at)}</small><span class="chip ${a.reason === 'สุ่มตรวจ' ? 'c-info' : 'c-bad'}">${esc(a.reason)}</span></div></div><div class="acts"><button class="btn green" data-act="auok" data-id="${a.id}">ถูกคน</button><button class="btn red" data-act="aubad" data-id="${a.id}">ไม่ใช่ตัวจริง</button></div></article>`).join('') || '<p class="card empty">ไม่มีรูปรอตรวจ</p>'}</div>
  ${requests.length ? `<h2>คำขอเปลี่ยนเครื่อง</h2><div class="grid">${requests.map((d) => `<article class="card"><div class="row"><div><h3>${esc(d.name)}</h3><small>เครื่องเดิม: ${esc(d.device_label || '-')} · ขอเมื่อ ${whenOf(d.created_at)}</small></div><span class="ico">${ic('dev')}</span></div><p class="calc">อนุมัติแล้วเครื่องเดิมใช้ไม่ได้ทันที ระบบออกรหัสเชิญใหม่ให้พนักงานลงทะเบียนเครื่องใหม่</p><div class="acts"><button class="btn green" data-act="dvok" data-id="${d.id}">อนุมัติ</button><button class="btn red" data-act="dvno" data-id="${d.id}">ไม่อนุมัติ</button></div></article>`).join('')}</div>` : ''}
  <h2>ใบลา</h2><div class="grid">${plv.map((l) => `<article class="card"><div class="row"><div><h3>${esc(l.name)}</h3><small>${esc(l.type)} · ${l.days} วัน</small></div>${stChip(l.status)}</div><p class="calc">${fD(l.date_from)}${l.date_to !== l.date_from ? ' – ' + fD(l.date_to) : ''} · ${esc(l.half)} · ${esc(l.reason)}</p>${l.attach_key ? `<a class="photo-link" href="${photoUrl(l.attach_key)}" target="_blank" rel="noopener">ดูเอกสารแนบ</a>` : ''}<div class="acts"><button class="btn green" data-act="lvok" data-id="${l.id}">อนุมัติ</button><button class="btn red" data-act="lvno" data-id="${l.id}">ไม่อนุมัติ</button></div></article>`).join('') || '<p class="card empty">ไม่มีใบลารออนุมัติ</p>'}</div>
  ${done.length ? `<article class="card"><h2>พิจารณาแล้ว (30 วัน)</h2><ul class="list vl">${done.map((l) => `<li><div style="flex:1"><div class="row"><b>${esc(l.name)} · ${esc(l.type)} ${l.days} วัน</b>${stChip(l.status)}</div><small>${fD(l.date_from)}</small></div></li>`).join('')}</ul></article>` : ''}`;
};
V.reports = async () => {
  const { reports } = await api('/reports');
  return `<div class="hd"><div><h1>รายงานที่ส่งถึงคุณ</h1><p>Workload ของ Office และรายงานประจำวันของ Sales · 7 วันล่าสุด</p></div><span class="chip c-info">${reports.length} ฉบับ</span></div>
  <div class="grid">${reports.map((r) => `<article class="card"><div class="row"><div><h3>${esc(r.name)}</h3><small>${whenOf(r.at)}${r.auto ? ' · ส่งอัตโนมัติ' : ''}</small></div><span class="chip ${r.type === 'wl' ? 'c-info' : 'c-ok'}">${r.type === 'wl' ? 'Workload' : 'รายงานประจำวัน'}</span></div>
  ${r.type === 'wl' ? (r.body.missing ? '<p class="chip c-bad">ไม่ได้บันทึก Workload วันนี้</p>' : `<ul class="list">${WL.filter((w) => r.body.counts[w[0]]).map((w) => `<li class="row" style="font-size:15px"><span>${w[1]}</span><b>${r.body.counts[w[0]]} ${w[2]}</b></li>`).join('')}</ul><p class="calc">รวม ${Object.values(r.body.counts).reduce((a, b) => a + b, 0)} รายการ</p>`)
    : `<p class="calc">เยี่ยมลูกค้า ${r.body.count} ราย (${esc(r.body.byType)})</p>${r.body.list.length ? `<small>${esc(r.body.list.join(', '))}</small>` : ''}${r.body.note ? `<p>${esc(r.body.note)}</p>` : ''}`}</article>`).join('') || '<p class="card empty">ยังไม่มีรายงาน</p>'}</div>`;
};
V.staff = async () => {
  const [{ employees }, { people }] = await Promise.all([api('/employees'), api('/people')]);
  const drivers = people.filter((p) => p.role === 'driver'), sales = people.filter((p) => p.role === 'sales');
  S.stDriver = S.stDriver && drivers.some((d) => d.id === S.stDriver) ? S.stDriver : drivers[0]?.id || 0;
  S.stDay = S.stDay || dayISO();
  const stops = S.stDriver ? (await api(`/stops?driver_id=${S.stDriver}&day=${S.stDay}`)).stops : [];
  return `<div class="hd"><div><h1>พนักงาน</h1><p>เพิ่มพนักงาน ออกรหัสเชิญลงทะเบียนเครื่อง และมอบหมายใบงานคนขับ</p></div><button class="btn" data-act="newemp">${ic('plus', 18)} เพิ่มพนักงาน</button></div>
  <article class="card"><h2>รายชื่อพนักงาน</h2><ul class="list">${employees.map((e) => `<li class="emp"><span class="av">${esc(e.name[0])}</span><div><b>${esc(e.name)}</b>${e.active ? '' : ' <span class="chip c-bad">ปิดใช้งาน</span>'}<small>${esc(ROLE_TH[e.role])}${e.position ? ' · ' + esc(e.position) : ''}${e.phone ? ' · ' + esc(e.phone) : ''}</small>
  <small>${e.device_label ? `${ic('finger', 14)} ${esc(e.device_label)} · ลงทะเบียน ${whenOf(e.device_since)}` : e.invite_code ? `รหัสเชิญ <b class="mono">${esc(e.invite_code)}</b> (รอลงทะเบียน)` : 'ยังไม่ได้ลงทะเบียนเครื่อง'}</small></div>
  <div class="acts"><button class="btn sm ghost" data-act="reinvite" data-id="${e.id}" data-name="${esc(e.name)}">${e.device_label ? 'รีเซ็ตเครื่อง' : 'ออกรหัสเชิญใหม่'}</button>${e.id !== ME.id ? `<button class="btn sm ${e.active ? 'red' : 'ghost'}" data-act="active" data-id="${e.id}" data-v="${e.active ? 0 : 1}">${e.active ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}</button>` : ''}</div></li>`).join('')}</ul></article>
  <article class="card"><h2>มอบหมายใบงานคนขับ</h2>
  ${drivers.length ? `<div class="f2"><label class="f">พนักงานขับรถ<select id="st-driver">${drivers.map((d) => `<option value="${d.id}" ${d.id === S.stDriver ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label><label class="f">วันที่<input id="st-day" type="date" value="${S.stDay}"></label></div>
  <ol class="list vl">${stops.map((s) => `<li><span class="ico ${s.done_at ? 'g' : ''}">${s.done_at ? ic('check') : s.seq}</span><div style="flex:1"><b>${esc(s.name)}</b><small>${esc(s.doc_no || '-')}${s.plan_time ? ' · นัด ' + s.plan_time : ''} · กลับบริษัท ${s.return_min} นาที${s.lat !== null ? ' · มีพิกัด' : ''}</small><small>${s.arr_at ? 'ถึง ' + hmOf(s.arr_at) + (s.arr_dist !== null ? ` (ห่าง ${s.arr_dist} ม.)` : '') : 'ยังไม่ถึง'}${s.done_at ? ' · ส่งเสร็จ ' + hmOf(s.done_at) : ''}</small>${s.photo_key ? `<a class="photo-link" href="${photoUrl(s.photo_key)}" target="_blank" rel="noopener">ดูรูปใบส่งของ</a>` : ''}</div>${s.arr_at ? '' : `<button class="btn sm red" data-act="delstop" data-id="${s.id}">ลบ</button>`}</li>`).join('') || '<li class="empty">ยังไม่มีจุดส่งในวันนี้</li>'}</ol>
  <div class="f2"><label class="f">ชื่อจุดส่ง / ลูกค้า<input id="s-name"></label><label class="f">เลขที่ใบส่งของ<input id="s-doc"></label></div>
  <div class="f2"><label class="f">เวลานัดส่ง<input id="s-plan" type="time"></label><label class="f">เวลาเดินทางกลับบริษัท (นาที)<input id="s-ret" type="number" inputmode="numeric" value="30" min="0" max="600"></label></div>
  <label class="f">พิกัดลูกค้า (ไม่บังคับ) — คัดลอกจาก Google Maps เช่น 13.7563, 100.5018<input id="s-ll" inputmode="decimal"></label>
  <button class="btn" data-act="addstop">${ic('plus', 18)} เพิ่มจุดส่ง</button>` : '<p class="empty">ยังไม่มีพนักงานขับรถ</p>'}</article>
  ${sales.length > 1 ? `<article class="card"><h2>โอนรายชื่อลูกค้า (Sales ลาออก)</h2><div class="f2"><label class="f">จาก<select id="tr-from">${people.filter((p) => p.role === 'sales').map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label><label class="f">ไปให้<select id="tr-to">${sales.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label></div><button class="btn ghost" data-act="transfer">โอนรายชื่อทั้งหมด</button><small>ปิดใช้งานบัญชี Sales ที่ลาออกได้หลังโอน — รายชื่อจะยังอยู่ในระบบ</small></article>` : ''}`;
};
function showCode(name, code) {
  openSheet(`<div class="row"><h2>รหัสเชิญของ ${esc(name)}</h2><button class="link" data-act="close">ปิด</button></div><div class="code">${esc(code)}</div><p>ให้พนักงานเปิดเว็บนี้ในมือถือของตัวเอง ใส่รหัสนี้ แล้วกด "ลงทะเบียนเครื่องนี้" รหัสใช้ได้ครั้งเดียว ภายใน 7 วัน</p><button class="btn" data-act="copycode" data-code="${esc(code)}">คัดลอกรหัส</button>`);
}

// ---------- actions ----------
const confirmTap = (b, label) => { if (b.dataset.armed) return true; b.dataset.armed = 1; const t = b.textContent; b.textContent = label; setTimeout(() => { delete b.dataset.armed; b.textContent = t; }, 3000); return false; };
const Act = {
  login: doLogin, register: doRegister, firstrun: doFirstRun,
  async logout() { await api('/auth/logout', {}).catch(() => {}); showLogin(); },
  close: closeSheet,
  punch: (b) => startPunch(b.dataset.k),
  vpk: verifyPasskey,
  pushon: enablePush,
  async pushtest() { toast((await api('/push/test', {})).message); },
  bell: showNotifications,
  async devreq() { toast((await api('/device-requests', {})).message); render(); },
  async arr(b) { b.disabled = true; const pos = await getPos(); toast((await api(`/stops/${b.dataset.id}/arrive`, pos)).message); render(); },
  visit() { VD = { ty: VD.ty || 'hosp', res: 'สนใจ' }; drawVisit(); },
  vty(b) { readVisit(); VD.ty = b.dataset.v; drawVisit(); },
  async 'sv-visit'(b) {
    readVisit();
    if (!VD.org || !VD.fn || !VD.ph) return toast('กรอกหน่วยงาน ชื่อ และเบอร์โทรให้ครบ');
    b.disabled = true; const pos = await getPos();
    try { const r = await api('/visits', { org_type: VD.ty, org: VD.org, first_name: VD.fn, last_name: VD.ln, phone: VD.ph, dept: VD.dept, topic: VD.topic, result: VD.res, ...pos }); closeSheet(); toast(r.message); render(); } finally { b.disabled = false; }
  },
  async report() { toast((await api('/reports/daily', { note: $('#dr-note').value })).message); render(); },
  async newquote() {
    const { contacts } = await api('/contacts');
    if (!contacts.length) return toast('ยังไม่มีลูกค้าในระบบ เช็คอินเยี่ยมลูกค้าก่อน');
    openSheet(`<div class="row"><h2>ขอใบเสนอราคา</h2><button class="link" data-act="close">ปิด</button></div>
    <label class="f">ลูกค้า<select id="q-cust">${Object.entries(ORG).map(([k, o]) => `<optgroup label="${o.n}">${contacts.filter((c) => c.org_type === k).map((c) => `<option value="${c.id}">${esc(c.org)}${c.dept ? ' · ' + esc(c.dept) : ''} (${esc(c.first_name)})</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label class="f">รายการสินค้าและจำนวน<textarea id="q-items" placeholder="เช่น ชุดตรวจ HbA1c 20 กล่อง"></textarea></label>
    <label class="f">ต้องการภายใน<select id="q-need"><option>ด่วน 2 ชม.</option><option selected>ภายในวันนี้</option><option>พรุ่งนี้</option><option>ภายในสัปดาห์นี้</option></select></label>
    <button class="btn" data-act="sv-quote">${ic('send', 18)} ส่งคำขอถึง Office</button>`);
  },
  async 'sv-quote'() { const r = await api('/quotes', { contact_id: +$('#q-cust').value, items: $('#q-items').value, need: $('#q-need').value }); closeSheet(); QF = 'open'; toast(r.message); render(); },
  async qtake(b) { toast((await api(`/quotes/${b.dataset.id}/take`, {})).message); render(); },
  async qsend(b) { toast((await api(`/quotes/${b.dataset.id}/send`, { quote_no: $('#qn-' + b.dataset.id).value })).message); render(); },
  async qconf(b) { toast((await api(`/quotes/${b.dataset.id}/confirm`, {})).message); render(); },
  wl(b) {
    const k = b.dataset.k; WLC[k] = Math.max(0, (WLC[k] || 0) + +b.dataset.d);
    $('#wl-' + k).textContent = WLC[k]; $('#wltot').textContent = WL.reduce((a, x) => a + (WLC[x[0]] || 0), 0);
    clearTimeout(wlTimer); wlTimer = setTimeout(() => api('/workload', { counts: WLC }).catch((e) => toast(e.message)), 600);
  },
  async wlsend() { clearTimeout(wlTimer); toast((await api('/workload/send', { counts: WLC })).message); render(); },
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
  async otno(b) { await api(`/ot/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติ OT'); render(); },
  async auok(b) { await api(`/audits/${b.dataset.id}/decide`, { status: 'ok' }); toast('ยืนยันว่าเป็นตัวพนักงานจริง'); render(); },
  async aubad(b) { await api(`/audits/${b.dataset.id}/decide`, { status: 'bad' }); toast('บันทึกความผิดปกติแล้ว'); render(); },
  async lvok(b) { await api(`/leaves/${b.dataset.id}/decide`, { status: 'approved' }); toast('อนุมัติใบลาแล้ว'); render(); },
  async lvno(b) { await api(`/leaves/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติใบลา'); render(); },
  async dvok(b) { const r = await api(`/device-requests/${b.dataset.id}/decide`, { status: 'approved' }); render(); showCode('พนักงาน', r.code); },
  async dvno(b) { await api(`/device-requests/${b.dataset.id}/decide`, { status: 'rejected' }); toast('ไม่อนุมัติการเปลี่ยนเครื่อง'); render(); },
  newemp() {
    openSheet(`<div class="row"><h2>เพิ่มพนักงาน</h2><button class="link" data-act="close">ปิด</button></div>
    <label class="f">ชื่อ–นามสกุล<input id="e-name"></label>
    <label class="f">ตำแหน่งในระบบ<select id="e-role"><option value="office">Office (ธุรการ / บัญชี / จนท.ดูแล Sales)</option><option value="driver">พนักงานขับรถ</option><option value="sales">Sales</option><option value="manager">ผู้จัดการ</option></select></label>
    <div class="f2"><label class="f">ชื่อตำแหน่ง<input id="e-pos" placeholder="เช่น ธุรการ"></label><label class="f">เบอร์โทร<input id="e-phone" type="tel"></label></div>
    <button class="btn" data-act="sv-emp">${ic('plus', 18)} เพิ่มและออกรหัสเชิญ</button>`);
  },
  async 'sv-emp'() { const name = $('#e-name').value; const r = await api('/employees', { name, role: $('#e-role').value, position: $('#e-pos').value, phone: $('#e-phone').value }); render(); showCode(name, r.code); },
  async reinvite(b) { if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; const r = await api(`/employees/${b.dataset.id}/invite`, {}); render(); showCode(b.dataset.name, r.code); },
  async active(b) { if (!confirmTap(b, 'แตะอีกครั้งเพื่อยืนยัน')) return; await api(`/employees/${b.dataset.id}/active`, { active: +b.dataset.v }); render(); },
  async addstop() {
    const ll = $('#s-ll').value.split(',').map((x) => parseFloat(x));
    await api('/stops', { driver_id: S.stDriver, day: S.stDay, name: $('#s-name').value, doc_no: $('#s-doc').value, plan_time: $('#s-plan').value, return_min: +$('#s-ret').value, lat: isFinite(ll[0]) ? ll[0] : null, lng: isFinite(ll[1]) ? ll[1] : null });
    toast('เพิ่มจุดส่งแล้ว'); render();
  },
  async delstop(b) { await api(`/stops/${b.dataset.id}/delete`, {}); toast('ลบจุดส่งแล้ว'); render(); },
  async transfer() { const r = await api('/contacts/transfer', { from_id: +$('#tr-from').value, to_id: +$('#tr-to').value }); toast(`โอนรายชื่อแล้ว ${r.moved} ราย`); },
  async copycode(b) { try { await navigator.clipboard.writeText(b.dataset.code); toast('คัดลอกแล้ว'); } catch (e) { toast('คัดลอกไม่ได้ กรุณาจดรหัส'); } },
};

document.addEventListener('click', async (e) => {
  const n = e.target.closest('[data-nurl]');
  if (n) { openUrl(n.dataset.nurl); return; }
  const b = e.target.closest('[data-act],[data-go],[data-qf],[data-cf]');
  if (!b) return;
  if (b.dataset.go) { VIEW = b.dataset.go; render(); scrollTo({ top: 0 }); return; }
  if (b.dataset.qf) { QF = b.dataset.qf; render(); return; }
  if (b.dataset.cf) { CF = b.dataset.cf; render(); return; }
  const f = Act[b.dataset.act];
  if (!f) return;
  try { await f(b); } catch (err) { toast(err.message || 'เกิดข้อผิดพลาด'); if (b.isConnected) b.disabled = false; }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.dataset.selfie !== undefined && t.files?.length && PV) { PV.photo = await shrink(t.files[0], 320, 0.75); await finishPunch(); }
    else if (t.dataset.stopphoto && t.files?.length) {
      const lbl = t.closest('label'); if (lbl) lbl.setAttribute('disabled', '');
      const photo = await shrink(t.files[0], 1100, 0.68);
      toast((await api(`/stops/${t.dataset.stopphoto}/done`, { photo })).message); render();
    } else if (t.id === 'st-driver') { S.stDriver = +t.value; render(); }
    else if (t.id === 'st-day') { S.stDay = t.value; render(); }
  } catch (err) { toast(err.message); render(); }
});
let searchT = 0;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'csearch') return;
  CQ = e.target.value; clearTimeout(searchT);
  searchT = setTimeout(async () => { const r = await loadContacts().catch(() => null); if (r && $('#clist')) $('#clist').innerHTML = r.contacts.map(ctItem).join('') || '<li class="empty">ไม่พบรายชื่อ</li>'; }, 300);
});
$('#ov').addEventListener('click', (e) => { if (e.target.id === 'ov' && !(PV && PV.step >= 2.5)) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !(PV && PV.step >= 2.5)) closeSheet(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ME && VIEW && !$('#ov').classList.contains('on')) render(); });

boot().then(() => { if (!ME) showLogin(); });
}
