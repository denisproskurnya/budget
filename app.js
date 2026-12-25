/* Бюджет · мобільний застосунок · М2
 * Головна, Операції (ops.js), План-факт, Поради, «Додати» для готівки, підключення телефона, вхід через Face ID.
 * Числа рахує таблиця (Mobile_Model, Mobile_Period); застосунок їх лише показує й пояснює.
 */
'use strict';

const APP = { version: '1.15.0', contract: 1, lockAfterMs: 15 * 60 * 1000, holdMs: 4000, timeoutMs: 25000, periodTtl: 30 * 60 * 1000 };
const API_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- Дрібниці ---------- */
const $ = (s, r = document) => r.querySelector(s);
// Порожні частини (null/false) ніколи не показуються текстом «null» — ні в h(), ні в append/replaceChildren.
(() => { for (const m of ['append', 'prepend', 'replaceChildren']) { const f = Element.prototype[m]; Element.prototype[m] = function (...a) { return f.apply(this, a.filter(x => x != null && x !== false)); }; } })();
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const ICONS = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.2 6.6C3.6 8.4 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  chart: '<path d="M4 20h16"/><rect x="5" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="16" y="4" width="3" height="13" rx="1"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  leaf: '<path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14z"/><path d="M5 19l7-7"/>',
  tray: '<path d="M4 13l2.5-7h11l2.5 7v5H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2"/><path d="M6 6l9-3 1 3"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  back: '<path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z"/><path d="M12 10l4 4M16 10l-4 4"/>',
  face: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5c1.4 1.2 3.6 1.2 5 0"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  clip: '<rect x="7" y="4" width="10" height="4" rx="1"/><path d="M7 6H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-1"/>',
  refund: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  out: '<path d="M7 17L17 7M9 7h8v8"/>',
  inn: '<path d="M17 7L7 17M15 17H7V9"/>',
  scale: '<path d="M12 4v16M6 20h12"/><path d="M5 8h14"/><path d="M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  trend: '<path d="M4 16l5-5 4 4 7-7"/><path d="M15 8h5v5"/>',
  coins: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.6-8.3 1.6 1.2 2.4 2.8 2.4 4.4 1.1-.6 1.9-1.9 2.1-3.3 2.4 1.9 4.9 4.5 4.9 7.4 0 3.5-2.7 6-6.5 6z"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  swap: '<path d="M4 8h14M14.5 4.5L18 8l-3.5 3.5"/><path d="M20 16H6M9.5 12.5L6 16l3.5 3.5"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>'
};
function icon(name, size = 22, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'ic ' + cls); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name] || '';
  return s;
}
/** Шкіряний гаманець з іконки — «студійний» предмет для заставки. Текстура — icons/grain.png (без живих SVG-фільтрів). */
function wallet() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'wallet'); s.setAttribute('viewBox', '0 0 300 300'); s.setAttribute('aria-hidden', 'true');
  const st = d => `<path d="${d}" class="st0" transform="translate(0 .8)"/><path d="${d}" class="st1"/>`;
  const pocket = 'M40 150 H104 C122 150 124 186 150 186 C176 186 178 150 196 150 H260 V224 A30 30 0 0 1 230 254 H70 A30 30 0 0 1 40 224 Z';
  const card = (c, y, extra = '') => `<g class="cd ${c}"><rect x="66" y="${y}" width="168" height="110" rx="14" class="f ${c}"/><rect x="66" y="${y}" width="168" height="110" rx="14" fill="url(#wcs)"/>${extra}</g>`;
  s.innerHTML = `<defs>
<pattern id="wgr" patternUnits="userSpaceOnUse" width="128" height="128"><image href="icons/grain.png" width="128" height="128"/></pattern>
<linearGradient id="wbk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9A6438"/><stop offset="1" stop-color="#6E4325"/></linearGradient>
<linearGradient id="wfr" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#A06A3D"/><stop offset=".55" stop-color="#7C4C29"/><stop offset="1" stop-color="#5A361C"/></linearGradient>
<linearGradient id="wcs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="wsw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE9C9" stop-opacity="0"/><stop offset=".5" stop-color="#FFE9C9" stop-opacity=".28"/><stop offset="1" stop-color="#FFE9C9" stop-opacity="0"/></linearGradient>
<linearGradient id="wcast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A160A" stop-opacity="0"/><stop offset="1" stop-color="#2A160A" stop-opacity=".2"/></linearGradient>
<radialGradient id="wgnd"><stop offset="0" stop-color="#3A2414" stop-opacity=".42"/><stop offset="1" stop-color="#3A2414" stop-opacity="0"/></radialGradient>
<clipPath id="wclip"><rect x="40" y="58" width="220" height="196" rx="30"/></clipPath></defs>
<ellipse cx="150" cy="262" rx="132" ry="20" fill="url(#wgnd)"/>
<rect x="40" y="58" width="220" height="196" rx="30" fill="url(#wbk)"/><rect x="40" y="58" width="220" height="196" rx="30" fill="url(#wgr)"/>
<rect x="41" y="59" width="218" height="194" rx="29" class="eg0"/><rect x="42.5" y="60.5" width="215" height="191" rx="27.5" class="eg1"/>
${st('M72 70 H228 A20 20 0 0 1 248 90 V222 A20 20 0 0 1 228 242 H72 A20 20 0 0 1 52 222 V90 A20 20 0 0 1 72 70 Z')}
<g clip-path="url(#wclip)">${card('c1', 84)}${card('c2', 104)}${card('c3', 124, '<text x="82" y="146" class="cur">₴</text>')}
<path d="M40 142 H104 C122 142 124 178 150 178 C176 178 178 142 196 142 H260 V150 H196 C178 150 176 186 150 186 C124 186 122 150 104 150 H40 Z" fill="url(#wcast)"/></g>
<path d="${pocket}" fill="url(#wfr)"/><path d="${pocket}" fill="url(#wgr)"/>
<path d="M40 150 H104 C122 150 124 186 150 186 C176 186 178 150 196 150 H260" class="eg2"/>
${st('M54 162 H101 C118 162 122 198 150 198 C178 198 182 162 199 162 H246')}
<g clip-path="url(#wclip)"><rect class="sweep" x="0" y="40" width="90" height="240" fill="url(#wsw)" transform="skewX(-18)"/></g>`;
  return s;
}
const NF0 = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const NF2 = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const isNum = v => typeof v === 'number' && isFinite(v);
const num = v => (isNum(v) ? v : 0);
function money(n, o = {}) {
  if (!isNum(n)) return '—';
  const a = Math.abs(n);
  const s = o.compact && a >= 1e6 ? NF2.format(a / 1e6) + ' млн' : o.k && a >= 10000 ? NF0.format(Math.round(a / 1000)) + ' тис.' : (o.dec ? NF2 : NF0).format(o.dec ? a : Math.round(a));
  const sign = n < 0 && Math.round(a) ? '−' : (o.sign && n > 0 ? '+' : '');
  return sign + s + (o.noCur ? '' : ' ₴');
}
/** Сума у валюті рахунку: гривня — зі знаком ₴, решта — з кодом валюти. */
const moneyIn = (n, cur, o = {}) => !cur || cur === 'UAH' ? money(n, o) : money(n, Object.assign({}, o, { noCur: true })) + (isNum(n) ? ' ' + cur : '');
const pct = (x, d = 1) => isNum(x) ? (d ? NF1 : NF0).format(x * 100).replace('-', '−') + ' %' : '—';
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const lvlOf = l => ({ 'Добре': 'good', 'Увага': 'warn', 'Погано': 'bad' })[l] || 'none';
const STATUS_LVL = { 'у межах': 'good', 'отримано': 'good', 'понад план': 'good', 'достатньо': 'good', 'краще плану': 'good',
  'темп ↑': 'warn', 'з резерву': 'warn', 'очікується': 'none', 'під ризиком': 'warn', 'без резерву': 'warn',
  'перевитрата': 'bad', 'розібрати': 'bad', 'помилка': 'bad', 'недоотримано': 'bad', 'вичерпано': 'bad', 'гірше плану': 'bad' };
const stLvl = s => STATUS_LVL[s] || 'none';
const GROUP_COLOR = { 'Житло та побут': '#B9A38B', 'Харчування': '#9DAD80', 'Транспорт': '#8EA3B1', 'Особисті витрати': '#C9A09D',
  'Здоров’я': '#8DB5A5', "Здоров'я": '#8DB5A5', 'Хобі та розвиток': '#CBAE74', 'Техніка та інструменти': '#8F8B86',
  'Зв’язок та цифрові послуги': '#A8A1C1', 'Дозвілля та соціальне': '#D4A380', 'Супутні витрати': '#BDB3A5',
  'Трудові доходи': '#7E9973', 'Фінансові доходи': '#9DB58F', 'Інші надходження': '#B7C7A6', 'Без категорії': '#A6A19A', 'Нерозподілено': '#A6A19A' };
const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const MON3 = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = u8 => { let s = ''; u8 = new Uint8Array(u8); for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64u = u8 => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : [...rand(16)].map((b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join(''));
function todayIso() { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  return n + ' ' + (a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many);
}

/* ---------- Сховище: IndexedDB ---------- */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((ok, no) => {
      const r = indexedDB.open('budget', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { this.db = r.result; ok(this.db); };
      r.onerror = () => no(r.error);
    });
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((ok, no) => {
      const t = db.transaction('kv', mode), st = t.objectStore('kv'), r = fn(st);
      t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
    });
  },
  get(k) { return this.tx('readonly', s => s.get(k)); },
  set(k, v) { return this.tx('readwrite', s => s.put(v, k)); },
  del(k) { return this.tx('readwrite', s => s.delete(k)); },
  clear() { return this.tx('readwrite', s => s.clear()); }
};

/* ---------- Ключі: ключ доступу (Face ID) + PRF ---------- */
const PRF_SALT = enc.encode('budget-app/prf/v1');
const Vault = {
  async create(label) {
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { id: location.hostname, name: 'Бюджет' },
      user: { id: rand(16), name: 'budget · ' + label, displayName: 'Бюджет · ' + label },
      challenge: rand(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      timeout: 120000, attestation: 'none',
      extensions: { prf: { eval: { first: PRF_SALT } } }
    } });
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    const first = ext.prf && ext.prf.results && ext.prf.results.first;
    return { id: new Uint8Array(cred.rawId), prf: first ? new Uint8Array(first) : null, prfOn: !!(ext.prf && (ext.prf.enabled || first)) };
  },
  async assert(id) {
    const cred = await navigator.credentials.get({ publicKey: {
      challenge: rand(32), rpId: location.hostname, timeout: 120000, userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id, transports: ['internal', 'hybrid'] }], hints: ['client-device'],
      extensions: { prf: { eval: { first: PRF_SALT } } }
    } });
    const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    const first = ext.prf && ext.prf.results && ext.prf.results.first;
    return first ? new Uint8Array(first) : null;
  },
  async keyFromPrf(prf) {
    const base = await crypto.subtle.importKey('raw', prf, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('budget-app'), info: enc.encode('data/v1') },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  },
  async seal(key, obj) {
    const iv = rand(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv, ct };
  },
  async open(key, box) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.ct);
    return JSON.parse(dec.decode(pt));
  }
};

/* ---------- Стан ---------- */
const S = {
  demo: false, dev: null, key: null, hk: null, snap: null, ver: '', fetchedAt: 0, offline: false, stale: '',
  queue: [], periods: {}, period: null, planKind: 'Витрата', openGroups: new Set(), loadingPeriod: '',
  prefs: { hide: false, hideByDefault: false, name: '' }, hiddenAt: 0, tab: 'home', peekTimer: 0, busy: false
};
function table(t) {
  if (!Array.isArray(t) || !t.length) return [];
  const hd = t[0];
  return t.slice(1).map(r => Object.fromEntries(hd.map((k, i) => [k, r[i]])));
}
const T = name => table(S.snap && S.snap[name]);
function NOW() {
  const m = {};
  for (const r of T('now')) m[r['Ключ']] = { v: r['Значення'], t: r['Текст'] || '', l: r['Рівень'] || '' };
  return m;
}

async function persist() {
  if (S.demo || !S.key) return;
  const box = await Vault.seal(S.key, { snap: S.snap, ver: S.ver, fetchedAt: S.fetchedAt, queue: S.queue, periods: S.periods, memo: S.memo || {} });
  await DB.set('state', box);
}
async function savePrefs() { if (!S.demo) await DB.set('prefs', S.prefs); }

/* ---------- API ---------- */
class ApiError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
/* М4.1: кожен запит лишає слід (дія, час, причина збою) — «Більше → Стан → Зв’язок».
 * Таймаут (таблиця думає довго) і відсутність мережі — різні речі: «без зв’язку» лише для другого. */
function diagPush(o) {
  S.diag = (S.diag || []).concat([Object.assign({ at: Date.now() }, o)]).slice(-40);
  if (!S.demo) DB.set('diag', S.diag).catch(() => {});
}
/* iOS заморожує згорнутий застосунок разом із таймерами: запит, початий перед блокуванням, «висить» десятки хвилин
 * і тримає чергу. Після повернення обриваємо такі запити за годинником і одразу повторюємо. */
const INFLIGHT = new Set();
function abortStale() {
  const now = Date.now();
  for (const f of INFLIGHT) if (now - f.t0 > f.lim) { f.sus = true; f.ctl.abort(); }
}
async function post(url, body, ms) {
  const ctl = new AbortController(), lim = ms || APP.timeoutMs, tm = setTimeout(() => ctl.abort(), lim), t0 = Date.now();
  const flight = { ctl, t0, lim, sus: false }; INFLIGHT.add(flight);
  let kind = '';
  try {
    const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      credentials: 'omit', cache: 'no-store', redirect: 'follow', referrerPolicy: 'no-referrer', signal: ctl.signal });
    if (!r.ok) { kind = 'http ' + r.status; throw new ApiError('net', 'Сервер Google не відповів (' + r.status + '). Спробую ще.'); }
    let j; try { j = await r.json(); } catch (_) { kind = 'parse'; throw new ApiError('net', 'Сервер повернув не те, що треба. Спробуй пізніше.'); }
    if (!j.ok) { kind = j.code || 'server'; throw new ApiError(j.code || 'server', j.msg || 'Помилка сервера.'); }
    diagPush({ a: body.a, ms: Date.now() - t0, srv: j.srv || 0, ok: 1 });
    return j;
  } catch (e) {
    if (!(e instanceof ApiError)) {
      kind = e && e.name === 'AbortError' ? (flight.sus || Date.now() - t0 > lim + 15000 ? 'suspended' : 'timeout') : navigator.onLine === false ? 'offline' : 'fetch';
      e = new ApiError('net', kind === 'suspended' ? 'Застосунок був згорнутий — надсилаю ще раз.'
        : kind === 'timeout' ? 'Таблиця не відповіла за ' + Math.round(lim / 1000) + ' с.' : 'Немає зв’язку з таблицею.');
    }
    e.kind = kind || e.code;
    diagPush({ a: body.a, ms: Date.now() - t0, kind: e.kind });
    throw e;
  } finally { clearTimeout(tm); INFLIGHT.delete(flight); }
}
/** Мережа справді недоступна (а не таблиця думає довше за звичайне). */
const isOffline = e => e && e.code === 'net' && (e.kind === 'offline' || e.kind === 'fetch');
const SLOW_ACTIONS = new Set(['inbox', 'split', 'tx', 'goal', 'cash', 'batch', 'acct', 'recon', 'cashacc', 'exchange']);
/* М6.2: таблиця збирає знімок у фоні. Після запису телефон не приймає знімок, зібраний раніше за запис
 * (щоб не «відкотити» щойно зроблене на екрані), і частіше питає версію, доки не прийде свіжий. */
const WRITE_ACTIONS = new Set(['inbox', 'split', 'tx', 'goal', 'cash', 'batch', 'acct', 'cashacc', 'exchange', 'recon']);
const SNAP_WAIT_MS = 4 * 60 * 1000;
function snapWaiting() { return !!S.waitUntil && Date.now() < S.waitUntil; }
async function api(action, payload) {
  if (S.demo) return demoApi(action, payload);
  const t = Date.now(), n = b64u(rand(16)), p = JSON.stringify(payload || {});
  const msg = ['1', S.dev.id, String(t), n, action, p].join('\n');
  const s = b64(await crypto.subtle.sign('HMAC', S.hk, enc.encode(msg)));
  // Зміни й повний знімок таблиця робить довше за звичайний запит — даємо їм більше часу.
  const ms = action === 'snap' || action === 'period' || action === 'catstat' ? 60000 : SLOW_ACTIONS.has(action) ? 75000 : APP.timeoutMs;
  const j = await post(S.dev.api, { v: 1, d: S.dev.id, t, n, a: action, p, s }, ms);
  if (j.sync) setSync(j.sync);
  if (WRITE_ACTIONS.has(action) && j.at) { S.wroteAt = Math.max(S.wroteAt || 0, j.at); S.waitUntil = Date.now() + SNAP_WAIT_MS; watch(); }
  // М4.1: версія даних таблиці. Змінилась (запис з іншого місця, цикл банку) — тихо підтягуємо свіжий знімок.
  if (j.dv) {
    if (action === 'snap') S.dv = j.dv;
    else if (S.dv && j.dv !== S.dv && action === 'state' && !S.busy) setTimeout(() => refresh(false), 50);
  }
  S.slow = false;
  return j;
}
/* Фонове оновлення: раз на хвилину, поки застосунок на екрані, дешевий запит state порівнює версію даних. */
let watchT = 0;
function watch() {
  clearTimeout(watchT);
  watchT = setTimeout(async () => {
    if (!S.demo && S.hk && !document.hidden && !S.busy && !(S.sync || {}).run) { try { await api('state', {}); } catch (_) {} }
    watch();
  }, snapWaiting() ? 20000 : 60000);
}
async function wake() {
  if (S.demo || !S.hk) return;
  // Давно не оновлювались — повний знімок; інакше спершу перевіряємо версію (секунда замість побудови знімка).
  if (!S.dv || Date.now() - S.fetchedAt > 30 * 60 * 1000) return refresh(false);
  try { await api('state', {}); } catch (e) { if (e.code === 'auth') return lockOut('Телефон відключено в таблиці. Підключи його знову.'); }
  flush(); if (typeof sendBatch === 'function') sendBatch();
}

/* ---------- Стан синхронізації з банком ----------
 * Цикл Monobank покроковий (одна виписка на хвилину), тож триває кілька хвилин.
 * Сервер у кожній відповіді каже, чи він іде; поки йде — питаємо коротким запитом раз на 20 с. */
function setSync(st) {
  const was = S.sync || {}, run = !!st.run;
  S.sync = Object.assign({}, st, { got: Date.now() });
  clearTimeout(S.pollT);
  if (run) S.pollT = setTimeout(pollSync, 20000);
  if (was.run !== run || was.left !== st.left || was.ph !== st.ph) { if (S.snap && S.hk) { S.keepScroll = true; render(); } }
  if (was.run && !run) onSyncDone();
}
async function pollSync() {
  if (S.demo || !S.hk) return;
  if (document.hidden) { S.pollT = setTimeout(pollSync, 20000); return; }
  try { await api('state', {}); }
  catch (e) { if (e.code === 'auth') return; S.pollT = setTimeout(pollSync, 30000); }
}
async function onSyncDone() {
  toast('Синхронізацію з банком завершено.');
  await refresh(true);
  for (const q of S.queue) if (q.state === 'pending') q.sendAt = 0;
  flush();
}
function syncText(st) {
  if (!st || !st.run) return '';
  const min = st.at ? Math.round((Date.now() - st.at) / 60000) : 0;
  if (min > 20) return 'синхронізація з банком триває довше звичайного';
  return 'синхронізація з банком' + (st.ph === 'client' ? ' · запит до банку' : st.left ? ' · лишилось рахунків: ' + st.left : ' · обробка');
}
function explainSync() {
  const st = S.sync || {}, min = st.at ? Math.max(1, Math.round((Date.now() - st.at) / 60000)) : 0;
  toast('Monobank віддає виписку по одному рахунку раз на хвилину, тож цикл триває кілька хвилин' + (min ? ' (зараз — ' + min + ' хв)' : '') +
    '. Зміни, зроблені в цей час, збережуться автоматично після нього.', null, null, 7000);
}
function applySnap(j) {
  if (j.pending) S.waitUntil = Math.max(S.waitUntil || 0, Date.now() + SNAP_WAIT_MS);
  // Знімок, зібраний раніше за наш останній запис, не показуємо — на екрані вже є новіше (оптимістичні зміни).
  if (j.snap && j.built && S.wroteAt && j.built < S.wroteAt && snapWaiting()) { S.fetchedAt = Date.now(); S.offline = false; watch(); return; }
  if (j.snap && j.built && (!S.wroteAt || j.built >= S.wroteAt) && !j.pending) S.waitUntil = 0;
  if (j.snap) {
    S.snap = j.snap; S.ver = j.ver || ''; S.stale = '';
    for (const k of Object.keys(S.periods)) if (S.periods[k].current) delete S.periods[k];
    if (dropLanded()) toast('Запис уже в таблиці.');
  }
  S.fetchedAt = Date.now(); S.offline = false;
}
async function refresh(force) {
  if (S.busy && !force) return;
  S.busy = true;
  try {
    const j = await api('snap', { have: force ? '' : S.ver, force: !!force });
    if (j.snap && j.snap.contract !== APP.contract) throw new ApiError('contract', 'Потрібне оновлення застосунку: змінився формат даних.');
    applySnap(j); await persist();
  } catch (e) {
    S.offline = isOffline(e); S.slow = e.code === 'net' && !S.offline && e.kind !== 'suspended';
    if (e.kind === 'suspended') setTimeout(() => refresh(false), 300);
    if (e.code === 'auth') { S.busy = false; return lockOut('Телефон відключено в таблиці. Підключи його знову.'); }
    if (e.code === 'contract') S.stale = e.message;
    if (e.code !== 'net' && e.code !== 'busy') toast(e.message);
  } finally { S.busy = false; render(); }
  flush();
}

/* ---------- Періоди ---------- */
function curMonth() {
  const t = (NOW().today || {}).v || todayIso();
  return { y: Number(String(t).slice(0, 4)), m: Number(String(t).slice(5, 7)) };
}
const pkey = p => p.mode === 'month' ? p.y + '-' + p.m : p.mode + '-' + p.y;
function isCurrent(p) { const c = curMonth(); return p.mode === 'month' && p.y === c.y && p.m === c.m; }
function period() { if (!S.period) { const c = curMonth(); S.period = { mode: 'month', y: c.y, m: c.m }; } return S.period; }
function periodName(p, short) {
  if (p.mode === 'ytd') return (short ? '' : 'з початку ') + p.y + (short ? '' : ' року');
  if (p.mode === 'year') return p.y + ' рік';
  return MONTHS[p.m - 1] + (short ? '' : ' ' + p.y);
}
function periodData(p) {
  if (isCurrent(p)) return { month: S.snap.month, current: true, has: true };
  const d = S.periods[pkey(p)];
  return d || null;
}
async function setPeriod(p) {
  S.period = p;
  if (!periodData(p) || (!isCurrent(p) && Date.now() - (S.periods[pkey(p)].at || 0) > APP.periodTtl)) {
    S.loadingPeriod = pkey(p); render();
    try {
      const j = await api('period', p);
      const cm = curMonth();
      S.periods[pkey(p)] = Object.assign({ at: Date.now(), current: p.y === cm.y && (p.mode !== 'month' || p.m === cm.m) }, j.period);
      persist();
    } catch (e) {
      if (e.code === 'auth') return lockOut('Телефон відключено в таблиці. Підключи його знову.');
      toast(e.code === 'net' ? 'Немає зв’язку — цей період ще не завантажено.' : e.message);
      if (!periodData(p)) { const c = curMonth(); S.period = { mode: 'month', y: c.y, m: c.m }; }
    } finally { S.loadingPeriod = ''; }
  }
  render();
}
function periodList() {
  const n = NOW(), c = curMonth(), from = String((n.history_from || {}).v || (c.y - 1) + '-01-01');
  let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  const out = [];
  while (y < c.y || (y === c.y && m <= c.m)) { out.push({ mode: 'month', y, m }); m++; if (m > 12) { m = 1; y++; } }
  return out;
}

/* ---------- Черга записів ---------- */
let flushTimer = 0, flushing = false;
/* Готівковий запис міг дійти, а відповідь — ні (таблиця довго будує знімок). Ключ запису є в «Ід» журналу
 * (CASH:<op>), тож якщо він уже в знімку — прибираємо з черги, а не надсилаємо знову. */
function dropLanded() {
  if (!S.snap || !S.queue.length) return 0;
  const ids = new Set(T('recent').map(r => String(r['Ід'] || '')));
  const before = S.queue.length;
  S.queue = S.queue.filter(q => !(q.action === 'cash' && q.state === 'pending' && ids.has('CASH:' + (q.payload || {}).op)));
  return before - S.queue.length;
}
async function flush() {
  if (flushing || (!S.hk && !S.demo)) return;
  clearTimeout(flushTimer);
  if (dropLanded()) { persist(); render(); }
  const now = Date.now(), ready = S.queue.filter(q => q.state === 'pending' && q.sendAt <= now);
  const wait = S.queue.filter(q => q.state === 'pending' && q.sendAt > now);
  if (wait.length) flushTimer = setTimeout(flush, Math.max(200, Math.min(...wait.map(q => q.sendAt)) - now + 50));
  if (!ready.length) return;
  flushing = true;
  try {
    for (const q of ready) {
      try {
        const j = await api(q.action, q.payload);
        S.queue = S.queue.filter(x => x.id !== q.id);
        if (S.pending) (q.marks || [q.mark]).forEach(m => m && S.pending.delete(m));
        if (q.action === 'batch' && typeof applyBatchResult === 'function') applyBatchResult(j.items || [], q.payload.items || [], true);
        applySnap(j);
        toast(j.msg || 'Записано в таблицю.');
      } catch (e) {
        if (e.code === 'net') {
          S.offline = isOffline(e);
          if (!S.offline) {
            const quick = e.kind === 'suspended';
            q.sendAt = Date.now() + (quick ? 1500 : 45000); flushTimer = setTimeout(flush, quick ? 1600 : 46000);
            if (q.action === 'cash') setTimeout(() => refresh(false), quick ? 500 : 3000);   // перевірити, чи запис уже дійшов
          }
          break;
        }
        if (e.code === 'auth') { await persist(); return lockOut('Телефон відключено в таблиці. Підключи його знову.'); }
        if (e.code === 'busy' || e.code === 'replay') { q.sendAt = Date.now() + 60000; flushTimer = setTimeout(flush, 61000); break; }
        if (e.code === 'clock' || e.code === 'contract' || e.code === 'server') { toast(e.message); break; }
        q.state = 'error'; q.error = e.message;
        if (S.pending) (q.marks || [q.mark]).forEach(m => m && S.pending.delete(m));
      }
    }
  } finally { flushing = false; await persist(); render(); }
}
function enqueue(action, payload, label) {
  const q = { id: payload.op, action, payload, label, state: 'pending', sendAt: Date.now() + APP.holdMs, created: Date.now() };
  S.queue.push(q); persist(); render(); flush();
  toast('Збережено · ' + label, 'Скасувати', () => {
    const it = S.queue.find(x => x.id === q.id);
    if (it && it.sendAt > Date.now()) { S.queue = S.queue.filter(x => x.id !== q.id); persist(); render(); toast('Скасовано.'); }
    else toast('Уже надіслано — виправ у «Операції» → «Журнал».');
  }, APP.holdMs);
}

/* ---------- Повідомлення й аркуші ---------- */
let toastTimer = 0;
function toast(text, action, fn, ms = 3200) {
  const old = $('.toast'); if (old) old.remove();
  clearTimeout(toastTimer);
  const el = h('div', { class: 'toast', role: 'status' }, h('span', { class: 't', text }),
    action ? h('button', { onclick: () => { el.remove(); fn(); }, text: action }) : null);
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), ms);
}
function sheet(build, { full = false, label = '', stack = false } = {}) {
  if (!stack) closeSheet();
  const scrim = h('div', { class: 'scrim' });
  const box = h('section', { class: 'sheet' + (full ? ' full' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
  box._close = () => { scrim.remove(); box.remove(); };
  scrim.addEventListener('click', () => (stack ? box._close() : closeSheet()));
  box.append(h('div', { class: 'grab', 'aria-hidden': 'true' }));
  build(box);
  if (S.prefs.hide) wrapMoney(box);
  document.body.append(scrim, box);
  const f = box.querySelector('[data-autofocus]'); if (f) f.focus();
  return box;
}
function closeSheet() { document.querySelectorAll('.scrim,.sheet').forEach(e => e.remove()); }

/* ---------- Спільні елементи ---------- */
function render() {
  const app = $('#app');
  if (!S.snap) return;
  const y = window.scrollY;
  const scr = ({ plan: renderPlan, tips: renderTips, more: renderMore, ops: typeof renderOps === 'function' ? renderOps : null, goals: typeof renderGoals === 'function' ? renderGoals : null })[S.tab] || renderHome;
  if (S.tab === 'goals') markGoalsSeen();
  const el = scr();
  el.append(navEl());
  app.replaceChildren(el);
  document.body.classList.toggle('hide', !!S.prefs.hide);
  if (S.prefs.hide) wrapMoney(el);
  if (S.keepScroll) window.scrollTo(0, y);
  S.keepScroll = false;
  attachPeek(el); attachPull(el);
}
const moneyEl = (txt, cls = '') => h('span', { class: 'money ' + cls }, txt);
function bar(share, lvl, mark) {
  const b = h('div', { class: 'bar', role: 'img', 'aria-label': 'Виконано ' + Math.round(Math.max(0, share) * 100) + ' відсотків' });
  const i = h('i', { class: lvl === 'good' || lvl === 'none' ? '' : lvl }); i.style.width = Math.max(0, Math.min(1, share)) * 100 + '%';
  b.append(i);
  if (isNum(mark)) { const m = h('b'); m.style.left = Math.max(0, Math.min(1, mark)) * 100 + '%'; b.append(m); }
  return b;
}
function tag(word, lvl) { return word ? h('span', { class: 'tag ' + (lvl || stLvl(word)), text: word }) : null; }
function alertEl(kind, text, act, fn) {
  return h('div', { class: 'alert ' + kind, role: kind === 'bad' ? 'alert' : 'status' }, icon(kind === 'info' ? 'sync' : 'alert', 20),
    h('span', { class: 't', text }), act ? h('button', { onclick: fn, text: act }) : null);
}
function navEl() {
  const n = NOW(), tips = goalsUnseen() ? 1 : 0, inbox = typeof opsBadge === 'function' ? opsBadge() : 0;
  const b = (id, label, ic, dot) => h('button', { 'aria-current': S.tab === id || (id === 'goals' && S.tab === 'tips') ? 'page' : null, 'aria-label': label + (dot ? (id === 'goals' ? ', є нове' : ', ' + dot) : ''),
    onclick: () => { S.tab = id; window.scrollTo(0, 0); render(); } }, icon(ic, 24), h('span', { text: label }), dot ? h('i', { class: 'dotb', 'aria-hidden': 'true' }) : null);
  return h('nav', { class: 'nav', 'aria-label': 'Розділи' },
    h('div', { class: 'caps five' }, b('home', 'Головна', 'home'), b('ops', 'Операції', 'tray', inbox), b('plan', 'План-факт', 'chart'), b('goals', 'Цілі', 'target', tips), b('more', 'Більше', 'menu')),
    h('button', { class: 'fab', 'aria-label': 'Додати операцію', onclick: openAdd }, icon('plus', 26)));
}
function attachPeek(root) {
  root.addEventListener('click', e => {
    if (!S.prefs.hide) return;
    const m = e.target.closest('.money'); if (!m) return;
    m.classList.add('peek'); clearTimeout(S.peekTimer); S.peekTimer = setTimeout(() => m.classList.remove('peek'), 3000);
  });
}
function attachPull(root) {
  let y0 = null, fired = false;
  root.addEventListener('touchstart', e => { y0 = window.scrollY <= 0 ? e.touches[0].clientY : null; fired = false; }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (y0 === null || fired) return;
    if (e.touches[0].clientY - y0 > 90) { fired = true; toast('Оновлюю…'); refresh(true); }
  }, { passive: true });
}
function topBar() {
  const n = NOW(), sync = n.sync || {}, d = new Date();
  const ddmm = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0');
  const st = S.offline ? 'без зв’язку' : S.slow ? 'таблиця відповідає повільно' : snapWaiting() ? 'дані оновлюються' : sync.t ? 'оновлено ' + (sync.t.slice(0, 5) === ddmm ? sync.t.slice(7) : sync.t) : '';
  const sy = !S.offline && syncText(S.sync);
  return h('header', { class: 'top' },
    h('div', { class: 'date' }, cap(new Intl.DateTimeFormat('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' }).format(d)),
      sy ? h('button', { class: 'syncing', onclick: explainSync, 'aria-live': 'polite', 'aria-label': sy }, h('span', { class: 'spin', 'aria-hidden': 'true' }),
        (S.sync || {}).left ? 'банк · ще ' + S.sync.left + ' рах.' : 'синхронізація з банком')
        : st ? h('span', { class: S.offline || S.slow ? 'warn' : lvlOf(sync.l) === 'bad' ? 'bad' : '', text: ' · ' + st }) : null),
    h('div', { class: 'right' }, h('button', { class: 'round', 'aria-label': S.prefs.hide ? 'Показати суми' : 'Сховати суми', 'aria-pressed': String(S.prefs.hide),
      onclick: () => { S.prefs.hide = !S.prefs.hide; savePrefs(); S.keepScroll = true; render(); } }, icon(S.prefs.hide ? 'eyeOff' : 'eye', 20))));
}
function periodPill() {
  const p = period(), busy = S.loadingPeriod;
  return h('button', { class: 'pill', onclick: pickPeriod, 'aria-label': 'Період: ' + periodName(p) },
    busy ? h('span', { class: 'spin', 'aria-hidden': 'true' }) : icon('cal', 18), cap(periodName(p, p.mode === 'month' && p.y === curMonth().y)), icon('down', 16));
}
function pickPeriod() {
  const list = periodList(), c = curMonth(), years = [...new Set(list.map(x => x.y))];
  sheet(b => {
    b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Період' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    const g = h('div', { class: 'sbody' });
    for (const y of years.reverse()) {
      const grid = h('div', { class: 'pgrid' }, h('h3', { text: String(y) }));
      for (const p of list.filter(x => x.y === y)) grid.append(pchip(p, () => { closeSheet(); setPeriod(p); }));
      grid.append(pchip({ mode: 'ytd', y }, () => { closeSheet(); setPeriod({ mode: 'ytd', y }); }));
      g.append(grid);
    }
    b.append(g);
  }, { label: 'Період' });
}
function pchip(p, fn, label) {
  const on = pkey(p) === pkey(period());
  const el = h('button', { class: 'pc' + (p.mode !== 'month' ? ' wide' : ''), 'aria-pressed': String(on), onclick: fn },
    p.mode === 'month' ? [h('small', { text: String(p.y) }), h('b', { text: MON3[p.m - 1] }), h('em', { text: isCurrent(p) ? 'зараз' : '' })]
      : [h('small', { text: p.y === curMonth().y ? 'з поч. року' : 'весь рік' }), h('b', { text: String(p.y) }), h('em', { text: '' })]);
  return el;
}

/* ---------- Підсумки періоду ---------- */
function totals(rows) {
  const f = (v, t) => rows.find(r => r['Вид'] === v && (t === undefined || r['Тип'] === t)) || {};
  return { exp: f('Разом', 'Витрата'), inc: f('Разом', 'Дохід'), res: f('Резерв'), sal: f('Сальдо') };
}

/* ---------- Головна ---------- */
function renderHome() {
  const n = NOW(), d = new Date(), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), day = d.getDate();
  const scr = h('main', { class: 'screen' + (S.prefs.hide ? ' hide' : ''), id: 'home' });
  scr.append(topBar());
  const hr = d.getHours(), hi = hr < 5 ? 'Доброї ночі,' : hr < 11 ? 'Добрий ранок,' : hr < 17 ? 'Добрий день,' : 'Добрий вечір,';
  const cur = totals(table(S.snap.month));
  const st = cur.exp['Статус'] || '';
  scr.append(h('div', { class: 'greet' },
    h('div', { class: 'hi', text: S.prefs.name ? hi : hi.replace(',', '') }),
    S.prefs.name ? h('div', { class: 'name', text: S.prefs.name }) : null,
    h('div', { class: 'sub', text: cap(MONTHS[d.getMonth()]) + (st ? ' — ' + st : '') + ((n.inbox || {}).v ? ' · у Вхідних ' + n.inbox.v : '') })));

  if (S.stale) scr.append(alertEl('warn', S.stale));
  for (const q of S.queue.filter(x => x.state === 'error')) scr.append(alertEl('bad', 'Не записано: ' + q.label + '. ' + q.error, 'Прибрати', () => { S.queue = S.queue.filter(x => x !== q); persist(); render(); }));
  const pend = S.queue.filter(x => x.state === 'pending');
  if (pend.length) scr.append(alertEl('info', S.offline ? 'Немає зв’язку — ' + plural(pend.length, 'запис', 'записи', 'записів') + ' у черзі, надішлеться сам.'
    : (S.sync || {}).run ? 'Йде синхронізація з банком — ' + plural(pend.length, 'зміна', 'зміни', 'змін') + ' збережеться автоматично після неї.'
    : 'Надсилається ' + plural(pend.length, 'запис', 'записи', 'записів') + '…'));

  // М4.1: новий рахунок з банку без призначення — без нього подушка й «поточні кошти» рахуються неточно.
  for (const a of (S.snap.acctTodo || []).filter(a => !isPending('acct:' + a.key))) scr.append(acctPurposeCard(a));

  // Головний блок: бюджет місяця, темп, гроші зараз і на кінець (home.js)
  scr.append(budgetHero(cur));

  // Період: чотири картки
  const p = period(), pd = periodData(p);
  scr.append(h('div', { class: 'sec' }, h('h2', { text: isCurrent(p) ? 'Цей місяць' : 'Період' }), periodPill()));
  const wrap = h('div', { class: S.loadingPeriod ? 'loading' : '' });
  if (pd) wrap.append(periodCards(totals(table(pd.month)), p, isCurrent(p) ? (day / dim) : null, isCurrent(p) ? balNow() : (pd.bal || {})));
  else wrap.append(h('div', { class: 'card', style: null }, h('div', { class: 'tipshort' }, h('span', { class: 'spin' }), h('span', { class: 't', text: 'Завантажую ' + periodName(p) + '…' }))));
  scr.append(wrap);

  // Поради
  const tips = insights().filter(x => x.lvl !== 'good');
  if (tips.length) {
    scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Поради' }), h('button', { class: 'link', onclick: () => { S.tab = 'tips'; window.scrollTo(0, 0); render(); } }, 'Усі ' + tips.length, icon('chev', 16))));
    const box = h('div', { class: 'card list' });
    for (const t of tips.slice(0, 2)) box.append(h('button', { class: 'row', onclick: () => { S.tab = 'tips'; window.scrollTo(0, 0); render(); } },
      h('span', { class: 'ico ' + t.lvl }, icon(t.icon, 18)), h('span', { class: 't' }, h('b', { text: t.title }), h('small', { text: t.short || '' })), icon('chev', 16, 'chev')));
    scr.append(box);
  }

  // Потребують уваги — статті поточного періоду
  if (pd) {
    const rows = table(pd.month).filter(r => r['Вид'] === 'Стаття' && r['Тип'] === 'Витрата' && ['перевитрата', 'з резерву', 'темп ↑', 'розібрати'].includes(r['Статус']))
      .sort((a, b) => num(b['Ранг']) - num(a['Ранг']) || (num(b['Прогноз']) - num(b['План'])) - (num(a['Прогноз']) - num(a['План'])));
    if (rows.length) {
      scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Потребують уваги' }), h('button', { class: 'link', onclick: () => { S.tab = 'plan'; window.scrollTo(0, 0); render(); } }, 'План-факт', icon('chev', 16))));
      const box = h('div', { class: 'card list' });
      for (const r of rows.slice(0, 4)) {
        const over = num(r['Факт']) - num(r['План']);
        const dot = h('span', { class: 'dot' }); dot.style.background = GROUP_COLOR[r['Група']] || 'var(--ink3)';
        box.append(h('button', { class: 'row', onclick: () => { S.tab = 'plan'; S.openGroups.add(r['Група']); window.scrollTo(0, 0); render(); } },
          h('span', { class: 'ico' }, dot),
          h('span', { class: 't' }, h('b', { text: r['Стаття'] }), h('small', {}, num(r['План']) ? 'план ' + money(r['План']) : 'без плану', ' · ', r['Статус'] === 'темп ↑' ? 'прогноз ' + money(r['Прогноз']) : 'понад план ' + money(Math.max(0, over)))),
          h('span', { class: 'r' }, moneyEl(money(r['Факт'])), h('small', {}, tag(r['Статус'])))));
      }
      scr.append(box);
    }
  }

  // Рік і капітал
  scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Рік і капітал' })));
  const rate = n.rate || {}, eac = n.eac || {}, funds = n.funds || {}, wage = n.wage || {}, tgt = (n.rate_target || {}).v;
  const drill = { funds: drillFunds, rate: drillRate, wage: drillWage };
  const mini = (ic, k, v, note, lvl, ex) => h('button', { class: 'card kpi', onclick: () => (drill[ex] || explain)(ex) },
    h('div', { class: 'head' }, h('span', { class: 'ico' }, icon(ic, 16)), k), h('div', { class: 'v n' }, moneyEl(v)),
    note ? h('div', { class: 'st ' + lvlOf(lvl), text: note }) : null);
  scr.append(h('div', { class: 'strip' },
    mini('coins', 'Власні кошти', money(funds.v, { compact: true }), funds.t, funds.l, 'funds'),
    mini('trend', 'Норма заощадження', pct(rate.v), isNum(tgt) ? 'ціль ' + pct(tgt, 0) : rate.t, rate.l, 'rate'),
    mini('scale', 'Прогноз витрат року', money(eac.v, { k: true }), isNum((n.eac_plan || {}).v) ? 'план ' + money(n.eac_plan.v, { k: true }) : eac.t, eac.l, 'eac'),
    mini('leaf', 'Реальна ЗП', money(wage.v), wage.t, wage.l, 'wage')));

  return scr;
}
function periodCards(t, p, dayShare, bal) {
  const e = t.exp, i = t.inc, r = t.res, s = t.sal;
  const k = (ic, title, v, of, share, lvl, st, mark, fn) => h(fn ? 'button' : 'div', { class: 'card kpi' + (fn ? ' tap' : ''), onclick: fn || null },
    h('div', { class: 'head' }, h('span', { class: 'ico ' + (lvl === 'none' ? '' : lvl) }, icon(ic, 16)), title),
    h('div', { class: 'v n' }, moneyEl(v)), h('div', { class: 'of' }, moneyEl(of)),
    isNum(share) ? bar(share, lvl, mark) : null, st ? h('div', { class: 'st ' + lvl, text: st }) : null);
  const ep = num(e['План']), ef = num(e['Факт']), ip = num(i['План']), ifc = num(i['Факт']);
  const rp = num(r['План']), rf = num(r['Факт']);
  const sp = num(s['План']), sf = isCurrent(p) ? num(s['Прогноз']) : num(s['Факт']);
  return h('div', { class: 'grid2' },
    k('inn', 'Витрати', money(ef), 'з ' + money(ep) + (isCurrent(p) ? ' · прогноз ' + money(e['Прогноз'], { k: true }) : ''), ep ? ef / ep : null, stLvl(e['Статус']), e['Статус'], dayShare, () => drillFlow('exp')),
    k('out', 'Доходи', money(ifc), 'з ' + money(ip), ip ? ifc / ip : null, stLvl(i['Статус']), i['Статус'], null, () => drillFlow('inc')),
    bal && isNum(bal.end)
      ? k('scale', isCurrent(p) ? 'Гроші на кінець · прогноз' : 'Гроші на кінець', money(bal.end), 'сальдо періоду ' + money(sf, { sign: true }) + ' · план ' + money(sp, { sign: true }), null,
        num(bal.end) < 0 ? 'bad' : stLvl(s['Статус']), isNum(bal.now) && isCurrent(p) ? 'зараз ' + money(bal.now) : isNum(bal.start) ? 'на початок ' + money(bal.start) : '')
      : k('scale', isCurrent(p) ? 'Сальдо · прогноз' : 'Сальдо', money(sf, { sign: true }), 'план ' + money(sp, { sign: true }), null, stLvl(s['Статус']),
        s['Статус'] ? s['Статус'] + (sf - sp ? ' на ' + money(Math.abs(sf - sp)) : '') : ''),
    k('shield', 'Резерв', money(rf), 'з ' + money(rp), rp ? rf / rp : null, stLvl(r['Статус']), r['Статус'], dayShare));
}
const EXPLAIN = {
  rate: ['Норма заощадження', 'rate', 'Частка доходу, що лишилась після витрат, за завершені місяці цього року (у січні — за весь минулий рік). Ціль задається на аркуші «Бюджет».'],
  eac: ['Прогноз витрат року', 'eac', 'Факт завершених місяців плюс поточний місяць за прогнозом План-факту і план решти року.'],
  funds: ['Власні кошти', 'funds', 'Сума всіх рахунків у гривнях за курсом НБУ, без кредитного ліміту. Подушка — скільки місяців звичайних витрат покривають заощадження.'],
  wage: ['Реальна ЗП', 'wage', 'Зарплата з відпускними в цінах січня 2026 за ІСЦ Мінфіну: середнє за останні три місяці нарахування проти трьох попередніх.']
};
function explain(k) {
  const [title, key, text] = EXPLAIN[k], n = NOW()[key] || {};
  sheet(box => {
    box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: title }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
      h('div', { class: 'sbody' }, n.t ? h('p', { class: lvlOf(n.l), text: cap(n.t) }) : null, h('p', { class: 'muted', text })));
  }, { label: title });
}

/* ---------- План-факт ---------- */
function renderPlan() {
  const scr = h('main', { class: 'screen' + (S.prefs.hide ? ' hide' : ''), id: 'plan' });
  scr.append(topBar());
  const p = period();
  scr.append(h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'План-факт' }), infoBtn('Як читати План-факт', ['Ті самі числа й формули, що на аркуші «План-факт» таблиці. Торкнись статті — побачиш, де й коли купував, середній чек і порівняння з попереднім періодом.',
    'Риска на смужці — скільки мало б бути витрачено на сьогодні: щоденні статті — пропорційно дням місяця, рахунки — коли сплачені, разові покупки — за фактом у межах плану. Жовтий — випереджаєш саме щоденні витрати.']), periodPill()));
  // Стрічка місяців
  const list = periodList().slice(-11), c = curMonth();
  const chips = h('div', { class: 'pchips', role: 'tablist', 'aria-label': 'Місяць' },
    list.map(x => pchip(x, () => setPeriod(x))), pchip({ mode: 'ytd', y: c.y }, () => setPeriod({ mode: 'ytd', y: c.y })));
  scr.append(chips);
  const pd = periodData(p);
  const body = h('div', { class: S.loadingPeriod ? 'loading' : '' });
  if (!pd) { body.append(h('div', { class: 'card tipshort' }, h('span', { class: 'spin' }), h('span', { class: 't', text: 'Завантажую ' + periodName(p) + '…' }))); scr.append(body); return scr; }
  const rows = table(pd.month), t = totals(rows);
  const cell = (k, a, b, lvl) => h('div', { class: 'card' + (lvl ? ' ' + lvl : '') }, h('small', { text: k }), h('b', { class: 'n' }, moneyEl(a)), h('em', {}, moneyEl(b)));
  const cur = isCurrent(p), bal = cur ? balNow() : (pd.bal || {}), endV = bal.end, hasEnd = isNum(endV) && endV !== '';
  body.append(h('div', { class: 'sum3 sum4' },
    cell('Доходи', money(t.inc['Факт'], { k: true }), 'план ' + money(t.inc['План'], { k: true })),
    cell('Витрати', money(t.exp['Факт'], { k: true }), 'план ' + money(t.exp['План'], { k: true })),
    cell(cur ? 'Сальдо періоду · прогн.' : 'Сальдо періоду', money(cur ? t.sal['Прогноз'] : t.sal['Факт'], { k: true, sign: true }), 'план ' + money(t.sal['План'], { k: true, sign: true })),
    cell(cur ? 'Гроші на кінець · прогн.' : 'Гроші на кінець', hasEnd ? (cur ? '≈ ' : '') + money(endV, { k: true }) : '—',
      cur ? (isNum(bal.now) ? 'зараз ' + money(bal.now, { k: true }) : 'поточні + готівка')
        : isNum(bal.start) && bal.start !== '' ? 'на початок ' + money(bal.start, { k: true }) : 'історія залишків з 03.12.2026', hasEnd && num(endV) < 0 ? 'bad' : '')));
  const seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Тип' },
    ['Витрата', 'Дохід'].map(k => h('button', { role: 'tab', 'aria-selected': String(S.planKind === k), onclick: () => { S.planKind = k; S.keepScroll = true; render(); }, text: k === 'Витрата' ? 'Витрати' : 'Доходи' })));
  seg.style.marginTop = '14px'; body.append(seg);
  const groups = rows.filter(r => r['Вид'] === 'Група' && r['Тип'] === S.planKind);
  const items = rows.filter(r => r['Вид'] === 'Стаття' && r['Тип'] === S.planKind);
  const cm = isCurrent(p), dayShare = cm ? new Date().getDate() / new Date(c.y, c.m, 0).getDate() : null;
  const pace = cm && S.planKind === 'Витрата', bills = new Set(S.snap.bills || []);
  for (const g of groups) {
    const name = g['Група'], open = S.openGroups.has(name), its = items.filter(r => r['Група'] === name);
    const pl = num(g['План']), fa = num(g['Факт']), lvl = stLvl(g['Статус']);
    const dot = h('span', { class: 'dot' }); dot.style.background = GROUP_COLOR[name] || 'var(--ink3)';
    const card = h('section', { class: 'card grp' });
    card.append(h('button', { class: 'hd', 'aria-expanded': String(open), onclick: () => { open ? S.openGroups.delete(name) : S.openGroups.add(name); S.keepScroll = true; render(); } },
      h('span', { class: 'ico' }, dot),
      h('span', { class: 't' }, name, h('small', { text: plural(its.length, 'стаття', 'статті', 'статей') + (cm && num(g['Прогноз']) !== fa ? ' · прогноз ' + money(g['Прогноз']) : '') })),
      h('span', { class: 'amt n' }, moneyEl(money(fa)), h('small', {}, 'з ', moneyEl(money(pl)))),
      icon(open ? 'down' : 'chev', 16, 'chev')));
    // Риска — скільки «мало б бути» витрачено на сьогодні з урахуванням типу статей (а не просто день місяця).
    const ex = pace ? its.reduce((s, r) => s + expectedNow(r, dayShare, bills), 0) : null;
    const ahead = pace ? fa - ex : 0, aheadBad = pace && ahead > Math.max(200, pl * 0.05);
    card.append(bar(pl ? fa / pl : (fa ? 1 : 0), lvl === 'none' ? (aheadBad ? 'warn' : 'good') : lvl, pace && pl ? Math.min(1, ex / pl) : null));
    card.append(h('div', { class: 'foot' },
      h('span', {}, pl - fa >= 0 ? 'лишилось ' : 'понад план ', moneyEl(money(Math.abs(pl - fa))),
        aheadBad && pl - fa >= 0 ? h('span', { class: 'warn' }, ' · випереджаєш на ', moneyEl(money(ahead))) : null),
      tag(g['Статус'])));
    if (open) {
      const box = h('div', { class: 'items' });
      for (const r of its) {
        const ip = num(r['План']), ifa = num(r['Факт']), bill = bills.has(r['Стаття']), flex = r['Тип бюджету'] === 'Гнучкий';
        const st = pace && bill && ip > 0 ? (ifa > 0 ? 'сплачено' : 'очікується') : r['Статус'] || '';
        const sl = st === 'сплачено' ? 'good' : st === 'очікується' ? 'none' : stLvl(r['Статус']);
        box.append(h('button', { class: 'item tap', 'aria-label': r['Стаття'] + ': статистика', onclick: () => openCatStat(r) },
          h('div', { class: 'l1' }, h('span', { text: r['Стаття'] }), h('span', { class: 'n' }, moneyEl(money(ifa)), h('span', { class: 'muted', style: null }, ' / ', moneyEl(money(ip))))),
          h('div', { class: 'l2' }, bar(ip ? ifa / ip : (ifa ? 1 : 0), sl === 'none' ? 'good' : sl, pace && flex && ip > 0 ? dayShare : null),
            h('small', { class: sl === 'none' ? 'muted' : sl, text: st }), icon('chev', 14, 'chev'))));
      }
      card.append(box);
    }
    body.append(card);
  }
  if (S.planKind === 'Витрата' && t.res['План'] !== undefined) {
    const rp = num(t.res['План']), rf = num(t.res['Факт']);
    const card = h('section', { class: 'card grp' },
      h('div', { class: 'hd' }, h('span', { class: 'ico' }, icon('shield', 16)), h('span', { class: 't' }, 'Резерв на непередбачене', h('small', { text: 'покриває перевитрати й витрати без плану' })),
        h('span', { class: 'amt n' }, moneyEl(money(rf)), h('small', {}, 'з ', moneyEl(money(rp))))),
      bar(rp ? rf / rp : 0, stLvl(t.res['Статус']) === 'none' ? 'good' : stLvl(t.res['Статус']), dayShare),
      h('div', { class: 'foot' }, h('span', {}, cm ? 'прогноз ' : '', cm ? moneyEl(money(t.res['Прогноз'])) : ''), tag(t.res['Статус'])));
    body.append(card);
  }
  scr.append(body);
  // Лише горизонтально: scrollIntoView прокручував і сторінку — розгортання групи внизу кидало нагору.
  setTimeout(() => { const on = chips.querySelector('[aria-pressed="true"]'); if (on) chips.scrollLeft = on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2; }, 0);
  return scr;
}

/** Очікувано витрачене на сьогодні: щоденні — план × частка місяця; рахунки — сплачене; решта — факт у межах плану. */
function expectedNow(r, share, bills) {
  const pc = num(r['План']), fa = num(r['Факт']);
  if (bills.has(r['Стаття']) || r['Стаття'] === 'Фонд задоволень' || r['Стаття'] === 'Цільові покупки') return fa;
  if (r['Тип бюджету'] === 'Гнучкий') return pc * share;
  return Math.min(fa, pc);
}

/* ---------- Помічник: поради з даних таблиці ---------- */
function insights() {
  if (!S.snap) return [];
  const n = NOW(), rows = table(S.snap.month), t = totals(rows), out = [];
  // М4.2: пріоритет — 1 дані, 2 ризики місяця, 3 дії, 4 підсумки, 5 нагадування (за замовчуванням 2).
  let P = 1;
  const add = (lvl, icon, title, text, short, act) => out.push({ lvl, icon, title, text, short, act, prio: P });
  const d = new Date(), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), daysLeft = num((n.days_left || {}).v) || (dim - d.getDate() + 1);
  const items = rows.filter(r => r['Вид'] === 'Стаття' && r['Тип'] === 'Витрата');
  // Стан даних
  if ((n.sync || {}).l === 'Погано') add('bad', 'sync', 'Банк давно не синхронізувався', 'Останнє оновлення — ' + (n.sync.t || '—') + '. Перевір Mono_Log у таблиці: поки синхронізації немає, цифри неповні.', 'останнє — ' + (n.sync.t || '—'));
  if (num((n.errors || {}).v) > 0) add('bad', 'alert', 'Помилки в журналі: ' + n.errors.v, 'Рядки з помилками не враховуються правильно. Відкрий «Операції» в таблиці й виправ позначені рядки.', 'виправ у таблиці');
  for (const x of ((S.snap.recon || {}).issues || []).filter(x => x.lvl !== 'info').slice(0, 2))
    add(x.lvl === 'bad' ? 'bad' : 'warn', 'alert', 'Звірка Monobank' + (x.acc ? ' · ' + accShort(x.acc) : ''), x.text + ' Перевірено ' + (S.snap.recon.at || '') + '.', x.text.split('.')[0]);
  if (num((n.inbox || {}).v) > 0) add('warn', 'tray', plural(n.inbox.v, 'операція чекає', 'операції чекають', 'операцій чекають') + ' рішення', 'Поки банківські операції не розібрані, план-факт неповний.', 'розбери Вхідні', 'inbox');
  // Місяць
  P = 2;
  const over = items.filter(r => r['Статус'] === 'перевитрата').sort((a, b) => (num(b['Факт']) - num(b['План'])) - (num(a['Факт']) - num(a['План'])));
  for (const r of over.slice(0, 2)) add('bad', 'out', r['Стаття'] + ': перевитрата ' + money(num(r['Факт']) - num(r['План'])),
    'Факт ' + money(r['Факт']) + ' при плані ' + money(r['План']) + '. Резерв місяця цю різницю вже не покриває — скороти інші бажані витрати або збільш план у таблиці.', 'резерв уже не покриває');
  const fromRes = items.filter(r => r['Статус'] === 'з резерву').sort((a, b) => (num(b['Факт']) - num(b['План'])) - (num(a['Факт']) - num(a['План'])));
  if (fromRes.length) {
    const sum = fromRes.reduce((s, r) => s + num(r['Факт']) - num(r['План']), 0);
    const top = fromRes.slice(0, 3).map(r => r['Стаття'] + ' ' + money(num(r['Факт']) - num(r['План']))).join(', ');
    add('warn', 'shield', plural(fromRes.length, 'стаття йде', 'статті йдуть', 'статей йдуть') + ' з резерву · ' + money(sum),
      'Найбільше: ' + top + '. Якщо це щомісяця, додай їм план — тоді резерв лишиться на справді непередбачене.', top);
  }
  for (const r of items.filter(r => r['Статус'] === 'темп ↑').slice(0, 2)) {
    const rest = Math.max(0, num(r['План']) - num(r['Факт']));
    add('warn', 'trend', r['Стаття'] + ': темп вищий за план', 'Прогноз ' + money(r['Прогноз']) + ' при плані ' + money(r['План']) + '. Щоб вкластися, до кінця місяця — не більше ' + money(rest) + ' (≈ ' + money(rest / daysLeft) + ' на день).',
      'не більше ' + money(rest / daysLeft) + ' на день');
  }
  const unc = rows.find(r => r['Вид'] === 'Стаття' && r['Стаття'] === 'Без категорії');
  if (unc && num(unc['Факт']) > 0) { P = 1; add('warn', 'tray', 'Без категорії: ' + money(unc['Факт']), 'Ці витрати йдуть із резерву. Признач категорії в «Операціях».', 'признач категорії'); P = 2; }
  if (['під ризиком', 'вичерпано'].includes(t.res['Статус'])) add(t.res['Статус'] === 'вичерпано' ? 'bad' : 'warn', 'shield', 'Резерв ' + t.res['Статус'],
    'Використано ' + money(t.res['Факт']) + ' з ' + money(t.res['План']) + ', прогноз ' + money(t.res['Прогноз']) + '.', 'прогноз ' + money(t.res['Прогноз']));
  if (t.exp['Статус'] === 'під ризиком') add('bad', 'out', 'Прогноз витрат вищий за план', 'До кінця місяця очікується ' + money(t.exp['Прогноз']) + ' при плані ' + money(t.exp['План']) + '.', 'прогноз ' + money(t.exp['Прогноз'], { k: true }));
  // Цілі (М4): скільки відкласти — після зарплати; бюджет місяця, покупки, подушка
  const gl = S.snap.goals || {};
  if (gl.v === 2) {
    const rc = gl.rec || {}, lv = gl.live;
    P = 3;
    if (rc.left > 0 && !rc.waitPayday) add('info', 'coins', 'Відклади ' + money(rc.left) + ' цього місяця',
      (rc.lines || []).map(x => (x.to || 'заощадження') + ' — ' + (x.cur === 'UAH' ? money(x.amt) : NF0.format(Math.round(x.amt)) + ' ' + x.cur)).join('; ') + '. Переказ на рахунок заощаджень зарахується автоматично.', (rc.lines || [])[0] ? (rc.lines[0].to || '') : '', 'goals');
    P = 2;
    if (lv && lv.pen > 0) add('warn', 'gift', 'Перевитрата забере ≈ ' + money(lv.pen) + ' з фонду задоволень',
      'За прогнозом витрати перевищать план на ' + money(-lv.econ) + '. Перевитрату понад допуск ' + money(lv.tol) + ' 1-го числа наполовину переведе з фонду в заощадження.', 'прогноз ' + money(lv.econ, { sign: true }));
    for (const b of (gl.buys || []).filter(b => b.status === 'Активна' && b.date && !b.feasible).slice(0, 1))
      add('warn', 'target', b.name + ': ' + byDate(b.date) + ' не встигаєш',
        'Потрібно ' + money(b.perMonth) + ' на місяць, а за планом бюджету стільки не лишається' + (b.realYm ? '. Реально — ' + dLong(b.realYm) : '') + '. Перенеси дату або зменш суму.', 'реальна дата пізніше', 'goals');
    const cu = gl.cushion;
    if (cu && cu.v === 3 && cu.months < cu.critical) add('bad', 'shield', 'Подушка менша за ' + cu.critical + ' міс.', 'Зараз ' + NF1.format(cu.months) + ' міс. базових витрат на поточних заощадженнях. Поповнюй її першою — покупки почекають.', NF1.format(cu.months) + ' міс.', 'goals');
    // М6: понад подушку й покупки накопичилось — запропонувати довгострокові.
    const iv = gl.invest;
    if (iv && iv.amount > 0) {
      const u = Math.round(iv.amount * iv.share / 1000) * 1000;
      add('info', 'trend', 'Вільні ' + money(iv.amount) + ' можна вкласти', 'Понад подушку й покупки. Орієнтир: ' + money(u) + ' — у гривневі ОВДП (≈ ' + pct(iv.rateUah, 1) + ', без податку; депозит — мінус 23% податку з відсотків), ' + money(iv.amount - u) + ' — у доларові (≈ ' + pct(iv.rateUsd, 1) + '). Частка гривні — ' + pct(iv.share, 0) + ' (Settings B49).', 'понад подушку', 'goals');
    }
    // Підсумки: закриття місяця — перший тиждень, перевірка норми — перші 10 днів після кварталу.
    P = 4;
    const cl = gl.closing;
    if (cl && !cl.skip && d.getDate() <= 7) add(cl.econ >= 0 ? 'good' : 'warn', 'scale', cap(MONTHS[(+cl.ym.slice(5, 7)) - 1]) + (cl.econ >= 0 ? ': економія ' + money(cl.econ) : ': перевитрата ' + money(-cl.econ)),
      cl.econ >= 0 ? '+' + money(cl.fun || 0) + ' у фонд задоволень, ' + money(cl.save || 0) + ' — відкласти цього місяця.' : (cl.pen ? money(cl.pen) + ' пішло з фонду в заощадження.' : 'Перевитрату покрив перехідний залишок і допуск — без штрафу.'),
      cl.econ >= 0 ? '+' + money(cl.fun || 0) + ' у фонд' : 'підсумок місяця', 'goals');
    const qc = ((gl.norm || {}).checks || []).slice(-1)[0];
    if (qc && [1, 4, 7, 10].includes(d.getMonth() + 1) && d.getDate() <= 10 && (qc.q * 3) % 12 === d.getMonth())
      add(qc.reward ? 'good' : 'warn', 'leaf', (qc.q === 4 ? 'Рік' : qc.q + ' квартал') + ': заощаджено ' + money(qc.saved, { k: true }), 'При траєкторії ' + money(qc.traj, { k: true }) + (qc.reward ? '. +' + money(qc.reward) + ' у фонд.' : qc.pen ? '. −' + money(qc.pen) + ' з фонду в заощадження.' : '.'), qc.reward ? '+' + money(qc.reward) : 'нижче траєкторії', 'goals');
  }
  P = 5;
  // Рік
  const r = n.rate || {}, tgt = num((n.rate_target || {}).v);
  if (isNum(r.v) && tgt && r.v < tgt) {
    const I = num((n.rate_income || {}).v) + num(t.inc['Прогноз']), E = num((n.rate_expense || {}).v) + num(t.exp['Прогноз']);
    const yearEnd = I > 0 ? (I - E) / I : null;
    add(r.v < tgt / 2 ? 'warn' : 'info', 'trend', 'Норма заощадження ' + pct(r.v) + ' при цілі ' + pct(tgt, 0),
      (isNum(yearEnd) ? 'З прогнозом грудня рік закінчиться з нормою ≈ ' + pct(yearEnd) + '. ' : '') + 'Головні статті понад план за рік — у «План-факті» за період «' + curMonth().y + '».', isNum(yearEnd) ? 'на кінець року ≈ ' + pct(yearEnd) : '');
  }
  const gap = n.next_gap || {};
  if (isNum(gap.v) && gap.v < 0) add('bad', 'cal', 'План ' + (n.next_year || {}).v + ': витрати більші за доходи на ' + money(-gap.v),
    'Доходи ' + money((n.next_inc || {}).v) + ', витрати ' + money((n.next_exp || {}).v) + '. Перевір план доходів (премії, відпускні) або зменш витрати у вікні «Спланувати бюджет» таблиці.', 'бракує ' + money(-gap.v, { k: true }));
  // Нагадування: перегляд бюджету — у жовтні–листопаді або коли прогноз року відхиляється від плану понад 10%.
  const ep = num((n.eac_plan || {}).v), ea = num((n.eac || {}).v);
  if (ep > 0 && Math.abs(ea - ep) / ep > 0.1) add('warn', 'cal', 'Переглянь бюджет року', 'Прогноз витрат ' + money(ea, { k: true }) + ' відхиляється від плану ' + money(ep, { k: true }) + ' на ' + pct(Math.abs(ea - ep) / ep, 0) + '. Онови плани статей у вікні «Спланувати бюджет».', 'відхилення ' + pct(Math.abs(ea - ep) / ep, 0));
  else if (d.getMonth() >= 9 && !(isNum(gap.v) && gap.v < 0)) add('info', 'cal', 'Час спланувати ' + (n.next_year || {}).v + ' рік', 'Жовтень–листопад: Бюджет → Заповнити рік рекомендаціями, далі пройди доходи й великі статті у вікні «Спланувати бюджет».', 'жовтень–листопад');
  // ОВДП і депозити: погашення — за 30 днів, купон — за 14 днів.
  P = 3;
  for (const bd of (S.snap.bonds || [])) {
    const dd = d2 => new Date(d2 + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
    if (bd.days >= 0 && bd.days <= 30) { const cn = ((S.snap.goals || {}).cushion || {}).need || 0; add('warn', 'cal', bd.name + ': погашення ' + dd(bd.maturity), 'Повернеться ' + NF2.format(bd.bal) + ' ' + bd.cur + (bd.coupons.length ? ' і купон ≈ ' + NF2.format(bd.coupons[bd.coupons.length - 1].amt) + ' ' + bd.cur : '') + '. ' + (cn > 0 ? 'Спершу доповни подушку на ' + money(cn) + ', решту реінвестуй' : 'Реінвестуй') + ': гривневі ОВДП ≈ ' + pct(((S.snap.goals || {}).rates || {}).uah || 0.145, 1) + ' чи доларові — за часткою гривні з «Цілей». Повернення тіла — не дохід.', 'за ' + plural(bd.days, 'день', 'дні', 'днів')); }
    const cp = (bd.coupons || []).find(c => { const k = (new Date(c.date + 'T12:00:00') - new Date()) / 86400000; return k >= -1 && k <= 14; });
    if (cp && !(bd.days <= 30)) add('info', 'coins', 'Купон ' + bd.name + ' ' + dd(cp.date), '≈ ' + NF2.format(cp.amt) + ' ' + bd.cur + ' (ставка ' + pct(bd.rate, 1) + ' / 2). У бюджеті — дохід «Відсотки».', '≈ ' + NF2.format(cp.amt) + ' ' + bd.cur);
  }
  P = 1;
  if (num((n.hold || {}).v) > 0) add('info', 'info', 'Hold: ' + plural(n.hold.v, 'операція', 'операції', 'операцій'), 'Суми ще попередні й можуть змінитися, коли банк проведе операції.', 'суми попередні');
  // Добре
  if (stLvl(t.exp['Статус']) === 'good') {
    const left = num(t.exp['План']) ? 1 - num(t.exp['Факт']) / num(t.exp['План']) : 0;
    add('good', 'check', cap(MONTHS[d.getMonth()]) + ' у межах плану', 'Запас плану ' + pct(left, 0) + ', до кінця місяця ' + plural(daysLeft, 'день', 'дні', 'днів') + '.', 'запас ' + pct(left, 0));
  }
  if (lvlOf((n.funds || {}).l) === 'good') add('good', 'coins', 'Подушка безпеки в нормі', cap((n.funds || {}).t) + '.', (n.funds || {}).t);
  // Порядок: спершу важливе (bad/warn) за пріоритетом, далі інформаційне за пріоритетом, «добре» — у кінці.
  const order = { bad: 0, warn: 1, info: 2, good: 3 }, band = x => (x.lvl === 'good' ? 2 : x.lvl === 'info' ? 1 : 0);
  return out.sort((a, b) => band(a) - band(b) || a.prio - b.prio || order[a.lvl] - order[b.lvl]);
}
function renderTips() {
  const scr = h('main', { class: 'screen' + (S.prefs.hide ? ' hide' : ''), id: 'tips' });
  scr.append(topBar());
  const all = insights(), bad = all.filter(x => x.lvl === 'bad').length, warn = all.filter(x => x.lvl === 'warn').length;
  scr.append(h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Поради' }), infoBtn('Звідки поради', ['Поради складаються на телефоні з чисел таблиці за правилами бюджету; дані нікуди не надсилаються.',
    'Порядок: проблеми з даними, ризики місяця, що зробити, підсумки, нагадування. Кожна порада живе, поки актуальна: «відклади» — після зарплати, підсумок місяця — перший тиждень.'])));
  scr.append(h('p', { class: 'sub2', text: bad || warn ? [bad ? plural(bad, 'важлива', 'важливі', 'важливих') : '', warn ? plural(warn, 'на замітку', 'на замітку', 'на замітку') : ''].filter(Boolean).join(' · ') : 'Усе спокійно' }));
  const box = h('div'); box.style.marginTop = '14px';
  const link = S.snap.links && S.snap.links.inbox;
  for (const t of all) {
    const tipEl = h('section', { class: 'card tip' }, h('span', { class: 'ico ' + t.lvl }, icon(t.icon, 18)),
      h('div', { class: 't' }, h('b', { text: t.title }), h('p', { text: t.text }),
        t.act === 'inbox' ? h('button', { class: 'act', onclick: () => { S.tab = 'ops'; OPS.view = 'inbox'; window.scrollTo(0, 0); render(); } }, 'Відкрити Вхідні', icon('chev', 14))
          : t.act === 'goals' ? h('button', { class: 'act', onclick: () => { S.tab = 'goals'; window.scrollTo(0, 0); render(); } }, 'Відкрити Цілі', icon('chev', 14)) : null));
    box.append(tipEl);
  }
  scr.append(box);
  return scr;
}

/* ---------- Ще ---------- */
function renderMore() {
  const n = NOW(), d = S.dev || {};
  const kv = (k, v, cls) => h('div', { class: 'kv' }, h('span', { text: k }), h('span', { class: cls || '', text: v }));
  const scr = h('main', { class: 'screen', id: 'more' }, topBar(), h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Більше' })));
  const sec = (title, ...kids) => [h('div', { class: 'sec' }, h('h2', { text: title })), h('div', { class: 'card list' }, ...kids)];
  scr.append(...sec('Стан',
    bankRow(n),
    kv('Hold', String((n.hold || {}).v ?? '—')),
    kv('Курси НБУ', 'USD ' + (isNum((n.fx_usd || {}).v) ? NF2.format(n.fx_usd.v) : '—') + ' · EUR ' + (isNum((n.fx_eur || {}).v) ? NF2.format(n.fx_eur.v) : '—')),
    kv('Інфляція (ІСЦ)', 'до ' + ((n.cpi_to || {}).t || '—')),
    kv('Помилок у журналі', String((n.errors || {}).v ?? '—'), num((n.errors || {}).v) > 0 ? 'bad' : ''),
    kv('Дані на телефоні', S.fetchedAt ? new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(S.fetchedAt) : '—'),
    diagRow(), serverRow()));
  const nameIn = h('input', { class: 'mini', value: S.prefs.name || '', placeholder: 'напр., Сашко', maxlength: '30', 'aria-label': 'Як до тебе звертатися',
    onchange: e => { S.prefs.name = e.target.value.trim(); savePrefs(); } });
  const themes = h('div', { class: 'themes', role: 'group', 'aria-label': 'Вигляд' }, [['system', 'Системний'], ['light', 'Світлий'], ['dark', 'Темний']].map(([k, t]) =>
    h('button', { 'aria-pressed': String((S.prefs.theme || 'system') === k), onclick: () => { S.prefs.theme = k; applyTheme(); savePrefs(); render(); }, text: t })));
  scr.append(...sec('Вигляд', h('div', { class: 'row' }, h('span', { class: 'ico' }, icon('eye', 18)), h('span', { class: 't' }, h('b', { text: 'Тема' }))), themes));
  scr.append(...sec('Налаштування',
    h('button', { class: 'row', onclick: () => { toast('Оновлюю…'); refresh(true); } }, h('span', { class: 'ico' }, icon('sync', 18)), h('span', { class: 't' }, h('b', { text: 'Оновити з таблиці' }), h('small', { text: 'або потягни будь-який екран униз' }))),
    S.snap.links && S.snap.links.sheet ? h('a', { class: 'row', href: S.snap.links.sheet, target: '_blank', rel: 'noopener' }, h('span', { class: 'ico' }, icon('chart', 18)), h('span', { class: 't' }, h('b', { text: 'Відкрити таблицю' })), icon('chev', 16, 'chev')) : null,
    h('div', { class: 'row' }, h('span', { class: 'ico' }, icon('leaf', 18)), h('span', { class: 't' }, h('b', { text: 'Ім’я в привітанні' })), nameIn),
    h('div', { class: 'row' }, h('span', { class: 'ico' }, icon('eyeOff', 18)), h('span', { class: 't' }, h('b', { text: 'Ховати суми під час відкриття' })),
      h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!S.prefs.hideByDefault), 'aria-label': 'Ховати суми під час відкриття',
        onclick: e => { S.prefs.hideByDefault = !S.prefs.hideByDefault; e.currentTarget.setAttribute('aria-checked', String(S.prefs.hideByDefault)); savePrefs(); } }))));
  scr.append(...sec('Цей телефон',
    kv('Назва', d.name || '—'), kv('Ідентифікатор', d.id ? String(d.id).slice(0, 4) : '—'), kv('Підключено', d.paired ? new Date(d.paired).toLocaleDateString('uk-UA') : '—'),
    kv('Захист', d.mode === 'prf' ? 'Face ID + шифрування' : 'Face ID'), kv('Версія', APP.version + ' · дані ' + APP.contract),
    h('button', { class: 'row danger', onclick: wipeAsk }, h('span', { class: 't' }, h('b', { text: 'Стерти дані на телефоні' })))));
  return scr;
}
function wipeAsk() {
  sheet(box => box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Стерти дані?' }), h('span')),
    h('div', { class: 'sbody' }, h('p', { text: 'Знімок, черга записів і ключ цього телефона зникнуть. Таблиця не зміниться. Щоб користуватися застосунком далі, підключи телефон знову з таблиці.' }),
      h('div', { class: 'bottom' }, h('button', { class: 'btn', onclick: async () => { await DB.clear(); location.reload(); }, text: 'Стерти' }),
        h('button', { class: 'btn soft', onclick: closeSheet, text: 'Скасувати', 'data-autofocus': true })))), { label: 'Стерти дані' });
}

/* ---------- Додати ---------- */
function openAdd() {
  const cash = (S.snap.cash || {}), accs = (cash.accounts || []).filter(a => a.ready);
  if (!accs.length) { toast('Немає готівкового рахунку з початковим залишком. Додай його в таблиці.'); return; }
  const meta = Object.fromEntries(T('lists').map(r => [r['Категорія'], r]));
  const f = { kind: 'expense', refund: false, amount: '', cat: '', acc: (S.prefs.lastAcc && accs.find(a => a.name === S.prefs.lastAcc)) ? S.prefs.lastAcc : accs[0].name, date: todayIso(), comment: '' };
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Нова операція' }), h('span')));
    b.append(h('div', { class: 'seg fx3', role: 'tablist', 'aria-label': 'Тип' },
      h('button', { role: 'tab', 'data-k': 'expense', text: 'Витрата' }), h('button', { role: 'tab', 'data-k': 'income', text: 'Дохід' }), h('button', { role: 'tab', 'data-k': 'fx', class: 'fxb', 'aria-label': 'Обмін валюти', title: 'Обмін валюти' }, icon('swap', 20))));
    b.append(h('div', { class: 'amount', 'aria-live': 'polite' }, h('span'), h('span', { class: 'num n' }), h('span', { class: 'tail' }, h('span', { class: 'caret', 'aria-hidden': 'true' }), h('span', { class: 'cur', text: '₴' }))));
    b.append(h('div', { class: 'chips mid meta' }));
    b.append(h('div', { class: 'lbl', text: 'КАТЕГОРІЯ' }), h('div', { class: 'chips cats' }));
    b.append(h('label', { class: 'field' }, h('input', { type: 'text', maxlength: '500', placeholder: 'Коментар, якщо треба', 'aria-label': 'Коментар', enterkeyhint: 'done',
      oninput: e => { f.comment = e.target.value; } })));
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
    b.append(h('div', { class: 'keypad' }, keys.map(k => h('button', { class: 'n', 'aria-label': k === '⌫' ? 'Стерти' : k, onclick: () => press(k) }, k === '⌫' ? icon('back', 24) : k))));
    b.append(h('button', { class: 'save', onclick: save }), h('div', { class: 'hint', role: 'alert' }));
  }, { full: true, label: 'Нова операція' });

  const acc = () => accs.find(a => a.name === f.acc) || accs[0];
  function press(k) {
    let a = f.amount;
    if (k === '⌫') a = a.slice(0, -1);
    else if (k === ',') { if (!a.includes(',')) a = (a || '0') + ','; }
    else {
      if (a === '0') a = '';
      const [i, d] = a.split(',');
      if (d !== undefined ? d.length >= 2 : (i || '').length >= 9) return;
      a += k;
    }
    f.amount = a; $('.hint', box).textContent = ''; paint();
  }
  function amountNum() { const v = Number((f.amount || '').replace(',', '.')); return isFinite(v) ? Math.round(v * 100) / 100 : 0; }
  function cats() {
    const list = ((cash.cats || {})[f.kind === 'income' ? 'income' : 'expense'] || []);
    return list.map(c => ({ name: c, group: (meta[c] || {})['Група'] || '', freq: (meta[c] || {})['Частота 90 днів'] || 0, order: (meta[c] || {})['Порядок'] || 9999 }));
  }
  function catChip(c) {
    const b = h('button', { class: 'chip', 'aria-pressed': String(f.cat === c.name), onclick: () => { f.cat = c.name; $('.hint', box).textContent = ''; paint(); } }, h('span', { class: 'dot' }), c.name);
    b.firstChild.style.background = GROUP_COLOR[c.group] || 'var(--ink3)';
    return b;
  }
  function paint() {
    box.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-selected', String(x.dataset.k === f.kind)));
    const numEl = $('.amount .num', box);
    numEl.textContent = f.amount ? f.amount.replace(/^(\d+)/, m => NF0.format(Number(m))) : '0';
    numEl.classList.toggle('empty', !f.amount);
    $('.amount .cur', box).textContent = acc().cur === 'UAH' ? '₴' : acc().cur;
    const metaRow = $('.meta', box); metaRow.replaceChildren();
    const accChip = h('span', { class: 'chip' }, icon('wallet', 16), acc().name + ' ▾');
    accChip.append(h('select', { 'aria-label': 'Рахунок', onchange: e => { if (e.target.value === '+') { openCashAcc(); e.target.value = f.acc; return; } f.acc = e.target.value; S.prefs.lastAcc = f.acc; savePrefs(); paint(); } },
      accs.map(a => h('option', { value: a.name, selected: a.name === f.acc || null, text: a.name.includes(a.cur) ? a.name : a.name + ' · ' + a.cur })), h('option', { value: '+', text: '+ Готівковий рахунок…' })));
    const di = h('input', { type: 'date', 'aria-label': 'Дата', value: f.date, max: todayIso(), min: acc().min || null, onchange: e => { f.date = e.target.value || todayIso(); paint(); } });
    const dateTxt = f.date === todayIso() ? 'Сьогодні' : new Date(f.date + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
    metaRow.append(accChip, h('span', { class: 'chip' }, icon('cal', 16), dateTxt + ' ▾', di));
    if (f.kind === 'expense') metaRow.append(h('button', { class: 'chip', 'aria-pressed': String(f.refund), onclick: () => { f.refund = !f.refund; paint(); } }, icon('refund', 16), 'Повернення'));
    const all = cats(), top = all.slice().sort((a, b) => b.freq - a.freq || a.order - b.order).slice(0, window.innerHeight < 860 ? 5 : 6);
    if (f.cat && !all.some(c => c.name === f.cat)) f.cat = '';
    if (f.cat && !top.some(c => c.name === f.cat)) { const c = all.find(x => x.name === f.cat); if (c) top[top.length - 1] = c; }
    $('.cats', box).replaceChildren(...top.map(catChip), h('button', { class: 'chip link', onclick: pickAll }, 'Усі категорії', icon('chev', 14)));
    const a = amountNum(), sign = f.kind === 'income' || f.refund ? '+' : '−';
    const s = $('.save', box);
    s.textContent = a > 0 ? (f.refund ? 'Повернути · ' : 'Зберегти · ') + sign + NF2.format(a).replace(/,00$/, '') + ' ' + (acc().cur === 'UAH' ? '₴' : acc().cur) : 'Зберегти';
    s.disabled = !(a > 0 && f.cat);
  }
  function pickAll() {
    const all = cats(), groups = [];
    for (const c of all.slice().sort((a, b) => a.order - b.order)) { let g = groups.find(x => x.name === c.group); if (!g) groups.push(g = { name: c.group, items: [] }); g.items.push(c); }
    const pick = sheet(b => {
      b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Категорія' }), h('button', { class: 'sbtn', onclick: back, text: 'Готово' })));
      const body = h('div', { class: 'sbody' });
      const q = h('input', { type: 'search', placeholder: 'Пошук', 'aria-label': 'Пошук категорії' });
      body.append(h('div', { class: 'search' }, h('label', { class: 'field' }, q)));
      const listBox = h('div'); body.append(listBox);
      const draw = () => {
        const s = q.value.trim().toLowerCase();
        listBox.replaceChildren(...groups.map(g => {
          const items = g.items.filter(c => !s || c.name.toLowerCase().includes(s) || g.name.toLowerCase().includes(s));
          if (!items.length) return null;
          const hd = h('h3', {}, h('span', { class: 'dot' }), g.name);
          hd.firstChild.style.cssText = 'width:8px;height:8px;border-radius:4px';
          hd.firstChild.style.background = GROUP_COLOR[g.name] || 'var(--ink3)';
          return h('div', { class: 'cgrp' }, hd, h('div', { class: 'chips' }, items.map(c => { const ch = catChip(c); ch.addEventListener('click', back); return ch; })));
        }).filter(Boolean));
      };
      q.addEventListener('input', draw); draw();
      b.append(body);
    }, { full: true, label: 'Категорія', stack: true });
    function back() { pick._close(); paint(); }
  }
  function save() {
    const a = amountNum();
    if (!(a > 0)) { $('.hint', box).textContent = 'Вкажи суму.'; return; }
    if (!f.cat) { $('.hint', box).textContent = 'Обери категорію.'; return; }
    const kind = f.kind === 'income' ? 'income' : f.refund ? 'refund' : 'expense';
    const payload = { op: uuid(), account: acc().name, kind, date: f.date, category: f.cat, amount: a.toFixed(2), merchant: '', comment: f.comment.trim() };
    const sign = kind === 'expense' ? '−' : '+';
    S.prefs.lastAcc = f.acc; savePrefs();
    closeSheet();
    enqueue('cash', payload, f.cat + ' ' + sign + NF2.format(a).replace(/,00$/, '') + ' ' + (acc().cur === 'UAH' ? '₴' : acc().cur));
  }
  box.querySelectorAll('.seg button').forEach(x => x.addEventListener('click', () => { if (x.dataset.k === 'fx') { openExchange(); return; } f.kind = x.dataset.k; f.refund = false; paint(); }));
  paint();
}

/* ---------- Підключення ---------- */
function parsePairing(text) {
  const s = String(text || '').trim();
  const m = s.match(/^budget:1:([A-Z0-9]{4}-?[A-Z0-9]{4}):(https:\/\/\S+)$/i);
  if (!m) return null;
  const url = m[2];
  if (!API_RE.test(url)) return null;
  return { code: m[1].toUpperCase().replace('-', ''), api: url };
}
function gate(title, sub, body, lock) {
  document.documentElement.classList.add('ongate');
  // Анімація — лише на холодному старті (не при кожному поверненні в застосунок) і не при «Зменшити рух».
  const anim = !S.splashShown && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  S.splashShown = true;
  const stage = h('div', { class: 'stage' }, wallet(), h('div', { class: 'brand', text: title }), h('div', { class: 'tag2', text: sub }));
  return h('main', { class: 'gate studio' + (lock ? ' lockg' : '') + (anim ? ' anim' : '') }, stage, h('div', { class: 'body' }, ...body));
}
function renderPair(msg) {
  const name = h('input', { class: 'input', value: 'iPhone', maxlength: '40', 'aria-label': 'Назва телефона' });
  const err = h('div', { class: 'err', role: 'alert', text: msg || '' });
  $('#app').replaceChildren(gate('Бюджет', 'Підключи телефон до своєї таблиці', [
    h('ol', { class: 'steps' },
      h('li', {}, h('span', { class: 'k', text: '1' }), h('span', { text: 'У таблиці відкрий Monobank → Підключити телефон.' })),
      h('li', {}, h('span', { class: 'k', text: '2' }), h('span', { text: 'Скануй QR-код з екрана комп’ютера або встав скопійований код.' })),
      h('li', {}, h('span', { class: 'k', text: '3' }), h('span', { text: 'Підтверди Face ID. Ключ лишається на цьому iPhone.' }))),
    h('div', { class: 'lbl', text: 'НАЗВА ТЕЛЕФОНА' }), name,
    h('div', { class: 'bottom' }, err,
      h('button', { class: 'btn', onclick: () => scan(t => pairWith(t, name.value, err), err) }, icon('qr', 22), 'Сканувати QR-код'),
      h('button', { class: 'btn soft', onclick: () => pasteCode(t => pairWith(t, name.value, err), err) }, icon('clip', 22), 'Вставити код'))]));
}
async function pasteCode(done) {
  let t = '';
  try { t = await navigator.clipboard.readText(); } catch (_) {}
  if (parsePairing(t)) return done(t);
  const ta = h('textarea', { class: 'paste', placeholder: 'budget:1:…', 'aria-label': 'Код підключення', 'data-autofocus': true, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Код підключення' }),
    h('button', { class: 'sbtn go', onclick: () => { closeSheet(); done(ta.value); }, text: 'Далі' })), h('div', { class: 'sbody' }, ta,
    h('p', { class: 'muted', text: 'Код діє 10 хвилин і спрацьовує один раз.' }))), { label: 'Код підключення' });
}
async function scan(done, err) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err.textContent = 'Камера недоступна. Скористайся «Вставити код».'; return; }
  await loadScript('vendor/jsqr.js');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (_) { err.textContent = 'Немає доступу до камери. Дозволь його в Параметрах або встав код.'; return; }
  const video = h('video', { playsinline: true, muted: true, autoplay: true });
  video.srcObject = stream;
  const view = h('div', { class: 'camera' }, video, h('div', { class: 'frame', 'aria-hidden': 'true' }),
    h('div', { class: 'cbar' }, h('span', { text: 'Наведи камеру на QR-код у таблиці' }), h('button', { class: 'btn soft', onclick: stop, text: 'Скасувати' })));
  document.body.append(view);
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let live = true;
  function stop() { live = false; stream.getTracks().forEach(t => t.stop()); view.remove(); }
  (function tick() {
    if (!live) return;
    if (video.readyState >= 2) {
      const w = 480, hgt = Math.round(480 * video.videoHeight / video.videoWidth) || 480;
      cv.width = w; cv.height = hgt; cx.drawImage(video, 0, 0, w, hgt);
      const r = window.jsQR(cx.getImageData(0, 0, w, hgt).data, w, hgt, { inversionAttempts: 'dontInvert' });
      if (r && parsePairing(r.data)) { stop(); return done(r.data); }
    }
    setTimeout(tick, 180);
  })();
}
function loadScript(src) {
  if (window.jsQR) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
}
async function pairWith(text, label, err) {
  const p = parsePairing(text);
  if (!p) { err.textContent = 'Це не код підключення. Відкрий у таблиці Monobank → Підключити телефон.'; return; }
  label = String(label || 'iPhone').trim().slice(0, 40) || 'iPhone';
  err.textContent = '';
  try {
    if (!window.PublicKeyCredential) throw new Error('Цей браузер не підтримує ключі доступу. Додай застосунок на початковий екран із Safari.');
    const pk = await Vault.create(label);
    let prf = pk.prf;
    if (!prf && pk.prfOn) prf = await Vault.assert(pk.id);
    let key, mode;
    if (prf) { key = await Vault.keyFromPrf(prf); mode = 'prf'; }
    else { key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); mode = 'gate'; await DB.set('gk', key); }
    const secret = rand(32), id = uuid();
    const j = await post(p.api, { v: 1, a: 'pair', p: JSON.stringify({ code: p.code, id, name: label, key: b64(secret), app: APP.version }) });
    S.dev = { id, api: p.api, name: label, paired: Date.now(), mode };
    S.key = key;
    S.hk = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    await DB.set('device', { v: 1, credId: pk.id, mode, name: label, paired: S.dev.paired });
    await DB.set('vault', await Vault.seal(key, { id, api: p.api, secret: b64(secret) }));
    applySnap(j); await persist();
    document.documentElement.classList.remove('ongate');
    S.tab = 'home'; render();
    toast('Телефон підключено.');
  } catch (e) {
    err.textContent = e.name === 'NotAllowedError' ? 'Face ID скасовано. Спробуй ще раз.' : (e.message || 'Не вдалося підключити телефон.');
  }
}

/* ---------- Вхід ---------- */
function renderLock(msg) {
  const err = h('div', { class: 'err', role: 'alert', text: msg || '' });
  $('#app').replaceChildren(gate('Бюджет', 'Дані зашифровані на цьому телефоні', [
    h('p', { class: 'sub2', text: S.prefs.name ? 'Привіт, ' + S.prefs.name + '. Відкрий бюджет через Face ID.' : 'Відкрий бюджет через Face ID.' }),
    h('div', { class: 'bottom lock' }, err, h('button', { class: 'btn', onclick: () => unlock(err), 'data-autofocus': true }, icon('face', 22), 'Відкрити'))], true));
  return err;
}
/** Після первинного підключення Face ID запускається сам; якщо iOS вимагає дотику — лишається кнопка. */
function autoUnlock(err) {
  if (S.autoTried && Date.now() - S.autoTried < 1500) return;
  S.autoTried = Date.now();
  setTimeout(() => { if (!S.hk && document.visibilityState === 'visible') unlock(err, true); }, 250);
}
async function unlock(err, auto) {
  if (S.unlocking) return;
  S.unlocking = true;
  try {
    const dev = await DB.get('device');
    if (!dev) return renderPair();
    const prf = await Vault.assert(dev.credId);
    let key;
    if (dev.mode === 'prf') { if (!prf) throw new Error('Face ID не повернув ключ. Спробуй ще раз.'); key = await Vault.keyFromPrf(prf); }
    else key = await DB.get('gk');
    const v = await Vault.open(key, await DB.get('vault'));
    S.key = key; S.dev = { id: v.id, api: v.api, name: dev.name, paired: dev.paired, mode: dev.mode };
    S.hk = await crypto.subtle.importKey('raw', unb64(v.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const box = await DB.get('state');
    if (box) { const st = await Vault.open(key, box); S.snap = st.snap; S.ver = st.ver; S.fetchedAt = st.fetchedAt; S.queue = st.queue || []; S.periods = st.periods || {}; S.memo = st.memo || {}; }
    S.prefs.hide = !!S.prefs.hideByDefault;
    if (typeof attachPull === 'function') attachPull();
    document.documentElement.classList.remove('ongate');
    if (S.snap) render(); else $('#app').replaceChildren(h('main', { class: 'screen' }, h('p', { class: 'sub2', text: 'Завантажую дані…' })));
    if (location.hash === '#add' && S.snap) { history.replaceState(null, '', location.pathname); openAdd(); }
    try { S.diag = (await DB.get('diag')) || []; } catch (_) { S.diag = []; }
    refresh(false); watch();
  } catch (e) {
    if (err && !(auto && e.name === 'NotAllowedError')) err.textContent = e.name === 'NotAllowedError' ? 'Face ID скасовано.' : (e.message || 'Не вдалося відкрити.');
  } finally { S.unlocking = false; }
}
function lock() { clearTimeout(S.pollT); clearTimeout(watchT); S.sync = null; S.key = null; S.hk = null; S.snap = null; S.queue = []; S.periods = {}; S.memo = {}; closeSheet(); renderLock(); }
function applyTheme() {
  const t = S.prefs.theme || 'system', root = document.documentElement;
  if (t === 'system') delete root.dataset.theme; else root.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.setAttribute('content', dark ? '#131412' : '#ECE9E3'); m.removeAttribute('media'); });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
async function lockOut(msg) { await DB.clear(); S.key = null; S.hk = null; S.snap = null; closeSheet(); renderPair(msg); }
document.addEventListener('visibilitychange', () => {
  if (S.demo) return;
  if (document.hidden) { S.hiddenAt = Date.now(); persist(); return; }
  abortStale();
  if (S.hk && S.hiddenAt && Date.now() - S.hiddenAt > APP.lockAfterMs) { lock(); return autoUnlock($('.gate .err')); }
  if (S.hk) wake();
  else if ($('.gate .bottom.lock')) autoUnlock($('.gate .err'));
});
// Не тримаємо зібрані рішення, коли застосунок згортають — надсилаємо одразу.
document.addEventListener('visibilitychange', () => { if (document.hidden && S.hk && typeof sendBatch === 'function') sendBatch(); });
window.addEventListener('online', () => { if (S.hk) flush(); });
window.addEventListener('pageshow', () => abortStale());
window.addEventListener('hashchange', () => { if (location.hash === '#add' && S.snap && S.hk) { history.replaceState(null, '', location.pathname); openAdd(); } });

/* ---------- Оновлення застосунку ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator) || S.demo) return;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => document.body.append(h('div', { class: 'alert info update', role: 'status' }, icon('sync', 20), h('span', { class: 't', text: 'Доступне оновлення застосунку' }),
      h('button', { onclick: () => w.postMessage('skip'), text: 'Оновити' })));
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    setInterval(() => reg.update(), 60 * 60 * 1000);
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

/* ---------- Знімки для узгодження: лише localhost ---------- */
async function demoApi(action, p) {
  await new Promise(r => setTimeout(r, 200));
  if (action === 'cash') return { ok: true, msg: 'Операцію записано в таблицю.' };
  if (['inbox', 'split', 'tx', 'goal'].includes(action)) return { ok: true, msg: action === 'split' ? 'Розділено на ' + p.parts.length + ' категорії.' : 'Збережено.' };
  if (action === 'catstat') { const j = await (await fetch('demo/catstat.json')).json(); return { ok: true, stat: Object.assign(j, { cat: p.cat, kind: p.kind }) }; }
  if (action === 'period') {
    const f = p.mode === 'month' && p.m === 11 ? 'demo/period-nov.json' : p.mode === 'ytd' ? 'demo/period-ytd.json' : null;
    if (!f) throw new ApiError('net', 'Немає зв’язку');
    return { ok: true, period: await (await fetch(f)).json() };
  }
  return { ok: true, same: true };
}
async function startDemo(q) {
  if (q.get('theme')) S.prefs.theme = q.get('theme');
  applyTheme();
  S.demo = true; document.documentElement.classList.add('demo');
  document.body.prepend(h('div', { class: 'statusbar', 'aria-hidden': 'true' }, h('b', { text: '9:41' }), h('i'), h('span', { text: '100 %' })));
  S.snap = await (await fetch('demo/snapshot.json')).json();
  S.dev = { id: 'a1b2c3d4-0000-4000-8000-000000000000', name: 'iPhone', paired: Date.now(), mode: 'prf' }; S.fetchedAt = Date.now(); S.prefs.name = 'Сашко';
  const v = q.get('demo');
  if (v === 'pair') return renderPair();
  if (v === 'lock') return renderLock();
  if (['more', 'tips', 'plan', 'ops', 'goals'].includes(v)) S.tab = v;
  if (v === 'drillfunds') setTimeout(drillFunds, 0);
  if (v === 'drillrate') setTimeout(drillRate, 0);
  if (v === 'drillwage') setTimeout(drillWage, 0);
  if (v === 'flowexp') setTimeout(() => drillFlow('exp'), 0);
  if (v === 'flowinc') setTimeout(() => drillFlow('inc'), 0);
  if (v === 'home2') setTimeout(() => window.scrollTo(0, 620), 50);
  if (v === 'goalform') { S.tab = 'goals'; setTimeout(() => openGoalForm(), 0); }
  if (v === 'goaledit') { S.tab = 'goals'; setTimeout(() => openGoalForm((G().buys || [])[0]), 0); }
  if (v === 'goals2' || v === 'goals3') { S.tab = 'goals'; setTimeout(() => window.scrollTo(0, v === 'goals2' ? 760 : 1500), 50); }
  if (v === 'goalfund') { S.tab = 'goals'; setTimeout(() => explainFund(G()), 0); }
  if (v === 'goalrec') { S.tab = 'goals'; setTimeout(() => explainRec(G().rec), 0); }
  if (v === 'log' || v === 'tx' || v === 'txcash') { S.tab = 'ops'; OPS.view = 'log'; }
  if (v === 'plan2') { S.tab = 'plan'; S.openGroups.add('Харчування'); S.openGroups.add('Супутні витрати'); }
  if (v === 'plannov') { S.tab = 'plan'; S.openGroups.add('Особисті витрати'); await setPeriod({ mode: 'month', y: 2026, m: 11 }); }
  if (v === 'homeytd') await setPeriod({ mode: 'ytd', y: 2026 });
  if (v === 'hide') S.prefs.hide = true;
  if (v === 'syncing') { S.sync = { run: true, ph: 'statement', left: 3, at: Date.now() - 120000 }; S.queue = [{ id: 'y', state: 'pending', sendAt: Date.now() + 1e9, label: 'категорія операції', mark: '' }]; }
  if (v === 'queue') { S.queue = [{ id: 'x', state: 'pending', sendAt: 0, label: 'Продукти −250 ₴' }]; S.offline = true; }
  render();
  if (v === 'home2') window.scrollTo(0, 99999);
  if (v === 'add' || v === 'add2' || v === 'cats') {
    openAdd();
    if (v !== 'add') { ['2', '5', '0'].forEach(k => $(`.keypad button[aria-label="${k}"]`).click()); $('.cats .chip').click(); }
    if (v === 'cats') $('.chip.link').click();
  }
  if (v === 'period') pickPeriod();
  if (v === 'item') openInboxItem(T('inbox')[0]);
  if (v === 'split' || v === 'receipt') { openInboxItem(T('inbox')[0]); splitFromInbox(T('inbox')[0]); }
  if (v === 'receipt') { await new Promise(r => setTimeout(r, 50)); $('.sheet:last-of-type .chips .chip:nth-child(2)').click(); await new Promise(r => setTimeout(r, 300)); const ta = $('textarea.paste'); ta.value = await (await fetch('demo/receipt.txt')).text(); $('.sheet:last-of-type .sbtn.go').click(); }
  if (v === 'tx') openTxItem(T('recent').find(r => r['Джерело'] === 'Банк' && r['Hold'] === true));
  if (v === 'txcash') openTxItem(T('recent').find(r => r['Джерело'] === 'Готівка'));
  if (v === 'explain') explain('rate');
}

/* ---------- Старт ---------- */
(async function start() {
  const q = new URLSearchParams(location.search);
  if (q.has('demo') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return startDemo(q);
  registerSW();
  try { S.prefs = Object.assign(S.prefs, await DB.get('prefs') || {}); } catch (_) {}
  let dev = null;
  try { dev = await DB.get('device'); } catch (_) {}
  applyTheme();
  if (!dev) return renderPair();
  autoUnlock(renderLock());
})();


/* ---------- М4.1: призначення нового рахунку ---------- */
const PURPOSES = [['Оперативні кошти', 'Оперативні', 'щоденні витрати: картка, готівка'], ['Поточні заощадження', 'Поточні заощадження', 'подушка, покупки — доступні за день'], ['Довгострокові заощадження', 'Довгострокові', 'ОВДП, депозити']];
function acctPurposeCard(a) {
  const amount = a.cur && a.cur !== 'UAH' && isNum(a.bal) ? NF2.format(a.bal) + ' ' + a.cur : isNum(a.uah) ? money(a.uah, { dec: true }) : '';
  return h('section', { class: 'card acctnew' },
    h('div', { class: 'tipshort' }, h('span', { class: 'ico warn' }, icon('coins', 18)),
      h('span', { class: 't' }, h('b', { text: 'Новий рахунок: обери призначення' }), h('small', { text: [a.title, amount].filter(Boolean).join(' · ') }))),
    h('div', { class: 'chips' }, PURPOSES.map(([v, t, why]) => h('button', { class: 'chip', title: why, onclick: () => {
      S.pending = S.pending || new Set(); S.pending.add('acct:' + a.key);
      S.snap.acctTodo = (S.snap.acctTodo || []).filter(x => x.key !== a.key);
      saveBg('acct', { key: a.key, purpose: v }, 'acct:' + a.key, '«' + a.title + '» — ' + t.toLowerCase() + '.');
    } }, t))),
    h('p', { class: 'muted small', text: 'Від призначення залежать подушка, «Можна витратити» й поради, куди відкладати.' }));
}

/* ---------- М4.1: діагностика зв’язку ---------- */
function diagStats() {
  const d = (S.diag || []).filter(x => Date.now() - x.at < 24 * 3600 * 1000);
  const ok = d.filter(x => x.ok), ms = ok.map(x => x.ms).sort((a, b) => a - b);
  return { n: d.length, ok: ok.length, timeout: d.filter(x => x.kind === 'timeout').length, net: d.filter(x => x.kind === 'offline' || x.kind === 'fetch' || /^http/.test(x.kind || '')).length,
    busy: d.filter(x => x.kind === 'busy').length, med: ms.length ? ms[Math.floor(ms.length / 2)] : 0, d };
}
function diagRow() {
  const s = diagStats();
  const txt = !s.n ? 'запитів ще не було' : s.ok === s.n ? 'усе гаразд · типово ' + sec(s.med)
    : [s.timeout ? 'довгих відповідей ' + s.timeout : '', s.net ? 'без мережі ' + s.net : '', s.busy ? 'зайнято ' + s.busy : ''].filter(Boolean).join(' · ');
  return h('button', { class: 'row', onclick: openDiag }, h('span', { class: 't' }, h('b', { text: 'Зв’язок за добу' }), h('small', { text: txt })), icon('chev', 16, 'chev'));
}
function serverRow() {
  const hk = S.snap.hooks || {}, api = S.snap.api || '—';
  const bad = S.snap.hooks && !(hk.roundup && hk.migrate && hk.errors && hk.pair !== false);
  return h('div', { class: 'kv' }, h('span', { text: 'Скрипт таблиці' }), h('span', { class: bad ? 'warn' : '', text: api + (bad ? ' · розширення неактивні' : S.snap.buildMs ? ' · знімок ' + sec(S.snap.buildMs) : '') }));
}
const DIAG_NAME = { snap: 'дані', state: 'перевірка', batch: 'рішення Вхідних', inbox: 'рішення', split: 'розподіл', tx: 'зміна операції', goal: 'ціль', cash: 'готівка', period: 'період', acct: 'рахунок', sync: 'синхр. з банком' };
const DIAG_KIND = { suspended: 'застосунок був згорнутий', timeout: 'таблиця не встигла відповісти', offline: 'телефон без мережі', fetch: 'запит не дійшов (мережа)', busy: 'таблиця зайнята синхронізацією', parse: 'збій відповіді Google' };
const sec = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' с';
function openDiag() {
  const s = diagStats(), tf = new Intl.DateTimeFormat('uk-UA', { hour: '2-digit', minute: '2-digit' });
  const hk = S.snap.hooks;
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Зв’язок' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' },
      h('p', { class: 'muted small', text: 'Довга відповідь — таблиця перераховує формули (Google іноді думає 20–60 с); «без мережі» — проблема з інтернетом телефона. Записи не губляться: що не надіслалось, лишається в черзі.' }),
      hk && !(hk.roundup && hk.migrate && hk.errors && hk.pair !== false) ? noteEl('warn', 'Розширення скрипта неактивні: у редакторі Apps Script файл Mobile.gs має стояти нижче за основний файл скрипта (⋮ → «Перемістити вниз»), потім нова версія розгортання.') : null,
      h('div', { class: 'card2 list' }, s.d.slice().reverse().slice(0, 25).map(x => h('div', { class: 'row tight' },
        h('span', { class: 't' }, h('b', { text: (DIAG_NAME[x.a] || x.a || '—') }), h('small', { text: tf.format(x.at) + (x.ok ? '' : ' · ' + (DIAG_KIND[x.kind] || x.kind || 'помилка')) })),
        h('span', { class: 'r ' + (x.ok ? '' : x.kind === 'timeout' || x.kind === 'busy' || x.kind === 'suspended' ? 'warn' : 'bad'), text: sec(x.ms) + (x.srv ? ' · сервер ' + sec(x.srv) : '') })))),
      h('button', { class: 'btn soft', onclick: async () => { closeSheet(); toast('Звіряю Monobank…', null, null, 30000); try { const j = await api('recon', {}); toast(((j.recon || {}).issues || []).length ? 'Звірку виконано — є зауваження в «Порадах».' : 'Звірка: розбіжностей немає.'); refresh(true); } catch (e) { toast(e.message); } } }, icon('sync', 18), 'Звірити Monobank зараз'))), { full: true, label: 'Зв’язок' });
}


/* ---------- М4.2: значок «i», крапка непереглянутого, приховані суми ---------- */
function infoBtn(title, paras) {
  return h('button', { class: 'ibtn', 'aria-label': 'Пояснення: ' + title, onclick: () => sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: title }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' }, (Array.isArray(paras) ? paras : [paras]).map(t => h('p', { class: 'muted', text: t })))), { label: title }) }, icon('info', 18));
}
/** Підпис усього, що «Цілі» хочуть показати: змінився — крапка на вкладці, доки її не відкриєш. */
function goalsSig() {
  if (!S.snap) return '';
  const g = S.snap.goals || {}, rc = g.rec || {};
  const parts = insights().filter(x => x.act === 'goals' && x.lvl !== 'good').map(x => x.title.replace(/[\d\s ,.−+]+(₴|тис\.|міс\.)?/g, '#'));
  if (rc.left > 0 && !rc.waitPayday) parts.push('rec:' + todayIso().slice(0, 7));
  if (g.closing) parts.push('close:' + g.closing.ym);
  (g.buys || []).forEach(b => { if (b.status === 'Куплено') parts.push('b:' + b.id); });
  return parts.sort().join('|');
}
function goalsUnseen() { const sig = goalsSig(); return !!sig && sig !== (S.prefs.goalsSeen || ''); }
function markGoalsSeen() { const sig = goalsSig(); if (sig !== (S.prefs.goalsSeen || '')) { S.prefs.goalsSeen = sig; savePrefs(); } }
const MONEY_RX = /[−+\-]?\d[\d   ]*(?:[.,]\d+)?\s?(?:тис\.\s?₴|млн\s?₴|тис\.|млн|₴|\$|€|USD|EUR|UAH)/g, MONEY_T = new RegExp(MONEY_RX.source);
/** Око: будь-яка сума в тексті (не лише в окремих полях) стає .money — розмивається й показується дотиком. */
function wrapMoney(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && n.parentElement.closest('.money,input,textarea,script,style')) ? NodeFilter.FILTER_REJECT : MONEY_T.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP });
  const list = []; let n;
  while ((n = w.nextNode())) list.push(n);
  for (const t of list) {
    const txt = t.nodeValue, frag = document.createDocumentFragment();
    let last = 0; MONEY_RX.lastIndex = 0; let m;
    while ((m = MONEY_RX.exec(txt))) {
      if (m.index > last) frag.append(document.createTextNode(txt.slice(last, m.index)));
      frag.append(h('span', { class: 'money', text: m[0] }));
      last = m.index + m[0].length;
    }
    if (last < txt.length) frag.append(document.createTextNode(txt.slice(last)));
    t.replaceWith(frag);
  }
}


/* ---------- Тип рахунку: обирається для будь-якого рахунку ---------- */
/** Список варіантів типу; onPick(значення). Поточний позначено. */
function purposeList(cur, onPick) {
  return h('div', { class: 'card2 list', role: 'radiogroup', 'aria-label': 'Тип рахунку' }, PURPOSES.map(([v, t, why]) =>
    h('button', { class: 'row', role: 'radio', 'aria-checked': String(v === cur), onclick: () => onPick(v) },
      h('span', { class: 't' }, h('b', { text: t }), h('small', { text: why })), h('span', { class: 'r' }, v === cur ? icon('check', 18) : null))));
}
function openAcctType(a) {
  const key = a['Ключ'], now = a['Призначення'] || '', title = a['Назва'] || key;
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: () => box._close(), text: 'Назад' }), h('h2', { text: 'Тип рахунку' }), h('span')),
      h('div', { class: 'sbody' },
        h('div', { class: 'opbig small' }, moneyEl(moneyIn(num(a['Залишок']), a['Валюта'], { dec: true })), h('b', { text: title })),
        purposeList(now, v => {
          if (v === now) return box._close();
          saveBg('acct', { key, purpose: v }, 'acct:' + key, '«' + title + '» — ' + PURPOSES.find(p => p[0] === v)[1].toLowerCase() + '.');
        }),
        h('p', { class: 'muted small', text: 'Оперативні входять у «Гроші зараз» і прогноз на кінець місяця. Поточні заощадження — це подушка й покупки. Довгострокові — друга лінія.' })));
  }, { label: 'Тип рахунку', stack: true });
}

/* ---------- Готівкові рахунки й обмін ---------- */
function openCashAcc(cur0) {
  const list = (S.snap.cash || {}).accounts || [], has = c => list.some(a => a.cur === c);
  const f = { cur: cur0 || (has('USD') && !has('EUR') ? 'EUR' : 'USD'), amount: '0', date: todayIso(), purpose: PURPOSES[0][0], name: '' };
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: () => box._close(), text: 'Назад' }), h('h2', { text: 'Готівковий рахунок' }), h('span')));
    b.append(h('div', { class: 'sbody' }, h('div', { class: 'lbl', text: 'ВАЛЮТА' }), h('div', { class: 'chips curs' }),
      h('div', { class: 'namebox' }, h('div', { class: 'lbl', text: 'НАЗВА' }),
        h('label', { class: 'field' }, h('input', { type: 'text', maxlength: '40', placeholder: 'напр., Сейф', 'aria-label': 'Назва рахунку', oninput: e => { f.name = e.target.value; } })),
        h('p', { class: 'muted small nameln' })),
      h('div', { class: 'lbl', text: 'ТИП' }), h('div', { class: 'types' }),
      h('div', { class: 'two' },
        h('div', {}, h('div', { class: 'lbl', text: 'ЗАЛИШОК НА ДАТУ' }), h('label', { class: 'field' }, h('input', { inputmode: 'decimal', value: f.amount, 'aria-label': 'Залишок', oninput: e => { f.amount = e.target.value; } }))),
        h('div', {}, h('div', { class: 'lbl', text: 'ДАТА (КІНЕЦЬ ДНЯ)' }), h('label', { class: 'field' }, h('input', { type: 'date', value: f.date, max: todayIso(), 'aria-label': 'Дата', onchange: e => { f.date = e.target.value; } })))),
      h('p', { class: 'muted small', text: 'Залишок — на кінець цього дня. Операції записуються з наступного дня.' })),
      h('div', { class: 'sfoot' }, h('button', { class: 'btn go', text: 'Додати рахунок', onclick: () => {
        const name = f.name.trim().replace(/\s+/g, ' '), second = has(f.cur);
        if (second && !name) return toast('Дай рахунку назву: готівка ' + f.cur + ' уже є.');
        if (second && list.some(a => a.name.toLowerCase() === (cashBase(f.cur) + ' · ' + name).toLowerCase())) return toast('Рахунок із такою назвою вже є.');
        const m = minor(f.amount || '0');
        if (!(m >= 0)) return toast('Вкажи залишок числом (0, якщо немає).');
        const p = { cur: f.cur, date: f.date, amount: fromMinor(m), purpose: f.purpose };
        if (second) p.name = name;
        saveBg('cashacc', p, null, 'Рахунок додано.');
      } })));
  }, { full: true, label: 'Готівковий рахунок', stack: true });
  const paint = () => {
    $('.curs', box).replaceChildren(...['UAH', 'USD', 'EUR', 'PLN', 'GBP'].map(c => h('button', { class: 'chip', 'aria-pressed': String(f.cur === c), onclick: () => { f.cur = c; paint(); } }, c)));
    $('.namebox', box).hidden = !has(f.cur);
    $('.nameln', box).textContent = 'Готівка ' + f.cur + ' уже є, тож новому рахунку потрібна своя назва.';
    $('.types', box).replaceChildren(purposeList(f.purpose, v => { f.purpose = v; paint(); }));
  };
  paint();
}
const cashBase = cur => cur === 'UAH' ? 'Готівка' : 'Готівка ' + cur;
function openExchange() {
  const accs = ((S.snap.cash || {}).accounts || []).filter(a => a.ready);
  if (accs.length < 2) { closeSheet(); openCashAcc(); toast('Спершу додай другий готівковий рахунок.'); return; }
  const from0 = accs.find(a => a.cur === 'UAH') || accs[0], to0 = accs.find(a => a.cur !== from0.cur) || accs.find(a => a !== from0);
  const f = { from: from0.name, to: to0.name, give: '', get: '', date: todayIso() };
  const acc = n => accs.find(a => a.name === n) || accs[0];
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Обмін валюти' }), h('span')));
    const body = h('div', { class: 'sbody' });
    const sel = (k, label) => h('div', {}, h('div', { class: 'lbl', text: label }), h('label', { class: 'field' }, h('select', { 'aria-label': label, onchange: e => { f[k] = e.target.value; paint(); } },
      accs.map(a => h('option', { value: a.name, selected: a.name === f[k] || null, text: a.name.includes(a.cur) ? a.name : a.name + ' · ' + a.cur })))));
    const amt = (k, label) => h('div', {}, h('div', { class: 'lbl', text: label }), h('label', { class: 'field' }, h('input', { inputmode: 'decimal', placeholder: '0', 'aria-label': label, oninput: e => { f[k] = e.target.value; paint(); } }), h('span', { class: 'muted cur-' + k })));
    body.append(h('div', { class: 'two' }, sel('from', 'ВІДДАЮ З'), sel('to', 'ОТРИМУЮ НА')), h('div', { class: 'two' }, amt('give', 'СУМА'), amt('get', 'СУМА')),
      h('div', { class: 'lbl', text: 'ДАТА' }), h('label', { class: 'field' }, h('input', { type: 'date', value: f.date, max: todayIso(), 'aria-label': 'Дата', onchange: e => { f.date = e.target.value || todayIso(); } })),
      h('p', { class: 'muted small rateln' }), h('button', { class: 'chip link', onclick: () => openCashAcc() }, '+ Готівковий рахунок'));
    b.append(body, h('div', { class: 'sfoot' }, h('button', { class: 'btn go', onclick: save })));
  }, { full: true, label: 'Обмін валюти' });
  function paint() {
    const a = acc(f.from), c = acc(f.to), g1 = Number(String(f.give).replace(',', '.')), g2 = Number(String(f.get).replace(',', '.'));
    $('.cur-give', box).textContent = a.cur; $('.cur-get', box).textContent = c.cur;
    let rt = '';
    if (g1 > 0 && g2 > 0 && a.cur !== c.cur) {
      const r = a.cur === 'UAH' ? g1 / g2 : c.cur === 'UAH' ? g2 / g1 : g2 / g1;
      const base = a.cur === 'UAH' ? c.cur : a.cur, quote = a.cur === 'UAH' || c.cur === 'UAH' ? '₴' : c.cur;
      const mono = ((S.snap.goals || {}).rec || {}).fx || {};
      rt = 'Курс: 1 ' + base + ' = ' + NF2.format(r) + ' ' + quote + (mono[base] && quote === '₴' ? ' · Monobank продає по ' + NF2.format(mono[base]) : '');
    }
    $('.rateln', box).textContent = rt || 'Вкажи, скільки віддав і скільки отримав — курс порахується сам.';
    // Однакова валюта — це переказ між своїми рахунками: сума одна.
    const same = a.cur === c.cur, self = a.name === c.name;
    $('.cur-get', box).closest('.field').parentElement.style.visibility = same ? 'hidden' : '';
    if (same) $('.rateln', box).textContent = self ? '' : 'Переказ між своїми рахунками: на доходи й витрати не впливає.';
    const ok = !self && g1 > 0 && (same || g2 > 0);
    const go = $('.go', box); go.disabled = !ok; go.textContent = self ? 'Обери різні рахунки' : !ok ? (same ? 'Вкажи суму' : 'Вкажи обидві суми') : same ? 'Записати переказ' : 'Записати обмін';
  }
  function save() {
    const a = acc(f.from), c = acc(f.to), same = a.cur === c.cur;
    saveBg('exchange', { op: uuid(), from: a.name, to: c.name, give: fromMinor(minor(f.give)), get: fromMinor(minor(same ? f.give : f.get)), date: f.date }, null, same ? 'Переказ записано.' : 'Обмін записано.');
  }
  paint();
}
