/* Бюджет · М2: «Операції» — Вхідні банку й журнал, редагування, розподіл суми, чек із фото (Live Text).
 * Зміни йдуть у таблицю одразу (не через чергу) тими самими перевірками, що й у таблиці.
 * Пам’ять «товар → категорія» зберігається лише на телефоні, у зашифрованому стані.
 */
'use strict';

const OPS = { view: 'inbox', q: '' };

/* ---------- Дані ---------- */
const accShort = a => String(a || '').replace(/\s·\s[0-9a-f]{6}$/i, '').replace(/\sUAH$/, '');
/** Пояснення з таблиці — без технічних посилань на стовпці. */
function noteText(t) {
  const s = String(t || '').replace(/\s*(?:в|у)\s+R\b/g, '').replace(/\s*\(?[A-Z]{1,2}\)?\s*$/, '').trim();
  return /^Обери категорію/.test(s) ? '' : s;
}
function noteEl(kind, text) {
  return h('div', { class: 'alert ' + kind, role: 'status' }, icon(kind === 'info' ? 'info' : 'alert', 20), h('span', { class: 't', text }));
}
function catMeta() { return Object.fromEntries(T('lists').map(r => [r['Категорія'], r])); }
function catColor(name) { const m = catMeta()[name]; return GROUP_COLOR[(m || {})['Група']] || 'var(--ink3)'; }
function catsOf(type) {
  const e = S.snap.edit || (S.snap.cash || {}).cats || {};
  const list = (type === 'Дохід' ? e.income : e.expense) || [];
  const meta = catMeta();
  return list.map(c => ({ name: c, group: (meta[c] || {})['Група'] || '', freq: num((meta[c] || {})['Частота 90 днів']), order: num((meta[c] || {})['Порядок']) || 9999 }));
}
function inboxRows() { return T('inbox'); }
function holdRows() { return T('recent').filter(r => r['Hold'] === true && r['Джерело'] === 'Банк'); }
function drafts() { return S.snap.drafts || {}; }
function opsBadge() { return inboxRows().length; }
function fmtWhen(v) {
  if (!v) return '';
  const s = String(v), d = new Date(s.length === 10 ? s + 'T12:00:00' : s), t = todayIso();
  const day = s.slice(0, 10) === t ? 'сьогодні' : s.slice(0, 10) === isoShift(t, -1) ? 'вчора' : d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
  return day + (s.length > 10 ? ', ' + s.slice(11, 16) : '');
}
function isoShift(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
const minor = v => Math.round(Number(String(v).replace(/\s/g, '').replace(',', '.')) * 100);
const fromMinor = m => (m / 100).toFixed(2);
const showMinor = m => NF2.format(m / 100).replace(/,00$/, '');

/* Виклик дії з телефона: одразу в таблицю, з індикатором і зрозумілою помилкою. */
async function edit(action, payload, okMsg) {
  if (S.busyEdit) { toast('Зачекай: попередня зміна ще зберігається.'); return false; }
  S.busyEdit = true;
  try {
    // lite: таблиця лише підтверджує зміну, а свіжі дані підтягуємо окремим запитом — так не впираємось у час очікування.
    const j = await api(action, Object.assign({}, payload, { lite: 1 }));
    // Скрипт до v2.6.4 сам ставив тип нового рахунку: виправляємо на обраний.
    if (action === 'cashacc' && payload.purpose && j.purpose !== payload.purpose)
      try { await api('acct', { key: cashBase(payload.cur) + (payload.name ? ' · ' + payload.name : ''), purpose: payload.purpose, lite: 1 }); }
      catch (_) { j.msg = 'Рахунок додано. Перевір його тип: Головна → «Власні кошти».'; }
    if (j.snap) { applySnap(j); await persist(); } else setTimeout(() => refresh(true), 300);
    toast(j.msg || okMsg || 'Збережено.');
    return true;
  } catch (e) {
    if (e.code === 'auth') { await lockOut('Телефон відключено в таблиці. Підключи його знову.'); return false; }
    if (e.code === 'busy') return 'busy';
    if (e.code === 'net' && !isOffline(e)) return 'slow';   // відповідь не дочекались — зміна, найімовірніше, вже в таблиці
    const old = /Невідома дія/.test(e.message || '');
    const oldCash = action === 'cashacc' && /уже існує|Валюта готівки:/.test(e.message || '') && (payload.name || payload.cur === 'UAH');
    toast(oldCash ? 'Другий готівковий рахунок запрацює, коли додаси в таблицю новий файл скрипта.' : e.code === 'net' ? 'Немає зв’язку з таблицею. Спробуй, коли з’явиться інтернет.'
      : old ? 'Скрипт у таблиці ще старий: встав новий Mobile.gs і онови версію розгортання.' : e.message, null, null, 5200);
    if (e.code === 'stale') refresh(true);
    return false;
  } finally {
    S.busyEdit = false;
    S.keepScroll = true; render();
  }
}
/** Зберегти у фоні: аркуш закривається одразу, рядок позначається «зберігається…», результат — у повідомленні. */
function saveBg(action, payload, mark, okMsg) {
  if (S.busyEdit) { toast('Зачекай: попередня зміна ще зберігається.'); return; }
  closeSheet();
  S.pending = S.pending || new Set();
  // Нове рішення для того самого рядка скасовує ще не надіслане старе (інакше воно прийшло б пізніше й перезаписало нове).
  if (mark && (S.queue || []).some(q => q.mark === String(mark) && q.state === 'pending')) {
    S.queue = S.queue.filter(q => !(q.mark === String(mark) && q.state === 'pending')); persist();
  }
  if (mark) S.pending.add(String(mark));
  optimistic(action, payload);
  S.keepScroll = true; render();
  toast('Зберігаю в таблицю…', null, null, 60000);
  edit(action, payload, okMsg).then(ok => {
    if (ok === 'busy') {
      // Йде синхронізація з банком: не губимо зміну — у чергу, вона надішлеться сама після циклу.
      S.queue.push({ id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), action, payload, mark: mark ? String(mark) : '',
        label: EDIT_LABEL[action] || 'зміна', state: 'pending', sendAt: Date.now() + 30000, created: Date.now() });
      persist(); flush();
      if (!(S.sync || {}).run) pollSync();
      toast('Йде синхронізація з банком. Зміну збережу автоматично, щойно вона завершиться.', null, null, 5200);
      S.keepScroll = true; render();
      return;
    }
    if (ok === 'slow') {
      // Не лякаємо «немає зв’язку»: перевіряємо за свіжими даними, чи зміна вже в таблиці.
      toast('Таблиця відповідає довше, ніж зазвичай. Перевіряю, чи зміну збережено…', null, null, 5200);
      verifySaved(action, payload, mark, okMsg, 0);
      return;
    }
    if (mark) S.pending.delete(String(mark));
    S.keepScroll = true; render();
    if (!ok && S.hk) setTimeout(() => toast('Зміну не збережено.', 'Повторити', () => saveBg(action, payload, mark, okMsg), 8000), 5300);
  });
}
/** Після «довгої» відповіді: оновлюємо дані й дивимось, чи зміна вже видна; дві спроби — через 20 і 60 с. */
async function verifySaved(action, payload, mark, okMsg, n) {
  await new Promise(r => setTimeout(r, n ? 90000 : 60000));
  if (!S.hk) return;
  await refresh(true);
  const v = savedState(action, payload);
  if (v === true || v === null) {
    if (mark) S.pending.delete(String(mark));
    S.keepScroll = true; render();
    if (v === true) toast(okMsg || 'Зміну збережено.');
    else toast('Таблиця відповіла із запізненням. Перевір, будь ласка, що зміна на місці.', null, null, 5200);
    return;
  }
  if (n < 1) return verifySaved(action, payload, mark, okMsg, n + 1);
  if (mark) S.pending.delete(String(mark));
  S.keepScroll = true; render();
  toast('Зміну не збережено.', 'Повторити', () => saveBg(action, payload, mark, okMsg), 8000);
}
/** true — зміна видна в даних, false — ще ні, null — для цієї дії перевірити не вдається. */
function savedState(action, p) {
  if (!S.snap || !p) return null;
  if (action === 'inbox' || action === 'split') {
    const r = inboxRows().find(x => x['Ключ'] === p.key);
    if (!r) return true;                                   // уже проведено — у Вхідних рядка немає
    if (action === 'inbox') return (r['Категорія / дія'] || '') === (p.choice || '');
    return !!drafts()[p.key] || r['Категорія / дія'] === 'Розділити витрату';
  }
  if (action === 'acct') { const a = T('accounts').find(x => x['Ключ'] === p.key); return !!a && a['Призначення'] === p.purpose; }
  if (action === 'cashacc') { const n = cashBase(p.cur) + (p.name ? ' · ' + p.name : ''); return T('accounts').some(x => x['Ключ'] === n); }
  if (action === 'goal' && p.id) {
    const g = ((S.snap.goals || {}).buys || []).find(x => x.id === p.id);
    if (p.op === 'add') return !!g;
    if (p.op === 'archive') return !g;
    if (p.op === 'buy') return !!g && g.status === 'Куплено';
    if (p.op === 'unbuy') return !!g && g.status === 'Активна';
    if (p.op === 'edit') return !!g && g.name === p.name;
  }
  return null;
}
const EDIT_LABEL = { inbox: 'категорія операції', tx: 'зміна операції', split: 'розподіл операції', goal: 'зміна цілі', acct: 'тип рахунку', cashacc: 'новий рахунок готівки', exchange: 'обмін валюти' };
const isPending = k => !!((S.pending && S.pending.has(String(k))) || (S.queue || []).some(q => q.state === 'pending' && (q.mark === String(k) || (q.marks || []).includes(String(k)))));

/* ---------- М4.1: локальні зміни знімка — результат видно одразу, повний знімок приходить у фоні ---------- */
function patchRows(name, col, val, fields, remove) {
  const t = S.snap && S.snap[name];
  if (!Array.isArray(t) || !t.length) return false;
  const hd = t[0], ci = hd.indexOf(col);
  if (ci < 0) return false;
  let hit = false;
  for (let i = t.length - 1; i >= 1; i--) {
    if (String(t[i][ci]) !== String(val)) continue;
    hit = true;
    if (remove) { t.splice(i, 1); continue; }
    for (const [k, v] of Object.entries(fields || {})) { const j = hd.indexOf(k); if (j >= 0) t[i][j] = v; }
  }
  return hit;
}
function optimistic(action, p) {
  try {
    if (action === 'tx' && p.op === 'edit') {
      const f = {};
      if (p.category) f['Категорія'] = p.category;
      if (p.comment !== undefined) f['Коментар'] = p.comment;
      if (p.merchant !== undefined) f['Продавець'] = p.merchant;
      patchRows('recent', 'Рядок', p.row, f);
    }
    if (action === 'tx' && p.op === 'delete') patchRows('recent', 'Рядок', p.row, null, true);
    if (action === 'acct' && p.key) patchRows('accounts', 'Ключ', p.key, { 'Призначення': p.purpose });
    if (action === 'split' && p.key) patchRows('inbox', 'Ключ', p.key, { 'Категорія / дія': 'Розділити витрату' });
  } catch (_) {}
}

/* ---------- М4.1: рішення Вхідних збираються 1,5 с і йдуть одним запитом ---------- */
const BATCH = { items: new Map(), t: 0, sending: false };
function decideInbox(r, choice, purchase) {
  closeSheet();
  const key = r['Ключ'];
  const prev = BATCH.items.get(key);
  BATCH.items.set(key, Object.assign({ key, fp: r['Відбиток'], choice, was: prev ? prev.was : (r['Категорія / дія'] || '') }, purchase ? { purchase } : {}));
  S.queue = (S.queue || []).filter(q => !(q.state === 'pending' && q.action === 'inbox' && q.mark === key));
  patchRows('inbox', 'Ключ', key, { 'Категорія / дія': choice });
  S.pending = S.pending || new Set(); S.pending.add(key);
  clearTimeout(BATCH.t); BATCH.t = setTimeout(sendBatch, 1500);
  S.keepScroll = true; render();
  const n = BATCH.items.size;
  toast(n > 1 ? 'Рішень: ' + n + ' — надішлю разом.' : 'Зберігаю…', null, null, 2500);
}
async function sendBatch() {
  clearTimeout(BATCH.t);
  if (!BATCH.items.size) return;
  if (BATCH.sending) { BATCH.t = setTimeout(sendBatch, 1200); return; }
  const items = [...BATCH.items.values()]; BATCH.items.clear();
  const send = items.map(({ key, fp, choice, purchase }) => Object.assign({ key, fp, choice }, purchase ? { purchase } : {})), keys = items.map(x => x.key);
  BATCH.sending = true;
  let keep = false;
  try {
    let j;
    try { j = await api('batch', { items: send, lite: 1 }); }
    catch (e) {
      // Скрипт у таблиці ще старий (без batch) — надсилаємо по одному, як раніше.
      if (e.code !== 'input' || !/Невідома дія/.test(e.message || '')) throw e;
      const res = [];
      for (const x of send) { try { const r = await api('inbox', Object.assign({ lite: 1 }, x)); res.push({ key: x.key, ok: true, msg: r.msg, status: '' }); } catch (er) { if (er.code === 'net' || er.code === 'busy' || er.code === 'auth') throw er; res.push({ key: x.key, ok: false, msg: er.message }); } }
      j = { items: res, msg: res.every(x => x.ok) ? (res.length > 1 ? 'Збережено рішень: ' + res.length + '.' : res[0].msg) : '' };
    }
    applyBatchResult(j.items || [], items);
    if (j.msg) toast(j.msg, null, null, 4200);
    setTimeout(() => refresh(true), 300);
  } catch (e) {
    if (e.code === 'auth') { await lockOut('Телефон відключено в таблиці. Підключи його знову.'); return; }
    if (e.code === 'busy') {
      keep = true;
      S.queue.push({ id: 'b' + Date.now().toString(36), action: 'batch', payload: { items: send }, marks: keys, mark: keys[0],
        label: plural(keys.length, 'рішення', 'рішення', 'рішень') + ' Вхідних', state: 'pending', sendAt: Date.now() + 30000, created: Date.now() });
      persist(); flush();
      if (!(S.sync || {}).run) pollSync();
      toast('Йде синхронізація з банком. Рішення збережу автоматично, щойно вона завершиться.', null, null, 5200);
    } else if (e.code === 'net') {
      keep = true;
      if (isOffline(e)) {
        S.queue.push({ id: 'b' + Date.now().toString(36), action: 'batch', payload: { items: send }, marks: keys, mark: keys[0],
          label: plural(keys.length, 'рішення', 'рішення', 'рішень') + ' Вхідних', state: 'pending', sendAt: Date.now() + 5000, created: Date.now() });
        persist(); toast('Немає мережі — рішення в черзі, надішлю сам.', null, null, 5200);
      } else { toast('Таблиця відповідає довше, ніж зазвичай. Перевіряю, чи рішення збережено…', null, null, 5200); verifyBatch(items, 0); }
    } else {
      items.forEach(x => patchRows('inbox', 'Ключ', x.key, { 'Категорія / дія': x.was }));
      toast(e.message || 'Рішення не збережено.', null, null, 5200);
      refresh(true);
    }
  } finally {
    BATCH.sending = false;
    if (!keep) keys.forEach(k => S.pending && S.pending.delete(k));
    S.keepScroll = true; render();
    if (BATCH.items.size) BATCH.t = setTimeout(sendBatch, 800);
  }
}
/** Відповідь таблиці по кожному рядку: проведено — рядок зникає з Вхідних одразу; ні — показуємо причину. */
function applyBatchResult(res, items, quiet) {
  const bad = [];
  for (const r of res) {
    if (S.pending) S.pending.delete(r.key);
    const it = (items || []).find(x => x.key === r.key) || {};
    if (!r.ok) { patchRows('inbox', 'Ключ', r.key, { 'Категорія / дія': it.was || '' }); bad.push(r.msg); continue; }
    if (/^Імпортовано|^Пропущено/.test(r.status || '')) patchRows('inbox', 'Ключ', r.key, null, true);
    else if (r.status) patchRows('inbox', 'Ключ', r.key, { 'Статус': r.status, 'Коментар': r.msg || '' });
  }
  if (bad.length && !quiet) setTimeout(() => toast('Не збережено: ' + bad.join(' '), null, null, 7000), 4300);
}
async function verifyBatch(items, n) {
  await new Promise(r => setTimeout(r, n ? 90000 : 60000));
  if (!S.hk) return;
  await refresh(true);
  const left = items.filter(x => savedState('inbox', x) === false);
  if (!left.length) { items.forEach(x => S.pending && S.pending.delete(x.key)); S.keepScroll = true; render(); toast('Рішення збережено.'); return; }
  if (n < 1) return verifyBatch(left, n + 1);
  left.forEach(x => S.pending && S.pending.delete(x.key));
  S.keepScroll = true; render();
  toast('Частину рішень не збережено (' + left.length + ').', 'Повторити', () => { left.forEach(x => BATCH.items.set(x.key, x)); sendBatch(); }, 8000);
}

/* ---------- Екран ---------- */
function renderOps() {
  const scr = h('main', { class: 'screen' + (S.prefs.hide ? ' hide' : ''), id: 'ops' });
  scr.append(topBar(), h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Операції' }), infoBtn('Операції', ['Вхідні — банківські операції, що чекають рішення. Кілька рішень поспіль надсилаються одним запитом.',
    'Hold можна категоризувати й розділити вже зараз — розподіл застосується, щойно банк проведе операцію.', 'Журнал — останні 60 днів; старіші записи — у таблиці.'])));
  const n = opsBadge();
  const seg = h('div', { class: 'seg ops-seg', role: 'tablist', 'aria-label': 'Розділ' },
    h('button', { role: 'tab', 'aria-selected': String(OPS.view === 'inbox'), onclick: () => { OPS.view = 'inbox'; render(); } }, 'Вхідні' + (n ? ' · ' + n : '')),
    h('button', { role: 'tab', 'aria-selected': String(OPS.view === 'log'), onclick: () => { OPS.view = 'log'; render(); } }, 'Журнал'));
  scr.append(seg);
  if (OPS.view === 'inbox') renderInbox(scr); else renderLog(scr);
  return scr;
}

function renderInbox(scr) {
  const pend = inboxRows(), holds = holdRows(), dr = drafts();
  if (!pend.length && !holds.length) {
    scr.append(h('section', { class: 'card empty' }, h('span', { class: 'ico good' }, icon('check', 20)),
      h('div', {}, h('b', { text: 'Усе розібрано' }), h('p', { text: 'Нові банківські операції з’являться тут після синхронізації. Потягни екран униз, щоб оновити.' }))));
    return;
  }
  if (pend.length) {
    scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Потрібне рішення' }), h('span', { class: 'muted small', text: String(pend.length) })));
    scr.append(h('div', { class: 'card list' }, pend.map(r => inboxRowEl(r, dr[r['Ключ']]))));
  }
  if (holds.length) {
    scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Hold · суми попередні' })));
    scr.append(h('div', { class: 'card list' }, holds.map(r => txRowEl(r, dr[r['Ід']]))));
  }
}

function inboxRowEl(r, draft) {
  const amt = num(r['Сума']), hold = r['Hold'] === true, sug = r['Підказка'] || '';
  const status = String(r['Статус'] || ''), choice = r['Категорія / дія'] || '';
  const sub = [fmtWhen(r['Час']), accShort(r['Рахунок'])].filter(Boolean).join(' · ');
  const waitBank = !!choice && !hold && (S.sync || {}).run && !/^Тест/.test(status);
  const tagTxt = hold ? 'Hold' : /^Тест/.test(status) ? 'тест' : waitBank ? 'після синхр.' : choice ? 'перевірити' : '';
  const b = h('button', { class: 'row' + (isPending(r['Ключ']) ? ' pending' : ''), onclick: () => openInboxItem(r) },
    h('span', { class: 'ico ' + (amt < 0 ? '' : 'good') }, icon(amt < 0 ? 'inn' : 'out', 18)),
    h('span', { class: 't' }, h('b', { text: r['Опис'] || '—' }), h('small', { text: sub }),
      choice || sug || draft ? h('small', { class: 'hintline' }, choice ? choice : draft ? 'розподіл на ' + draft.parts.length : 'підказка: ' + sug) : null),
    h('span', { class: 'r' }, moneyEl(moneyIn(amt, r['Валюта'], { dec: true, sign: true })), tagTxt ? h('small', { class: hold || waitBank ? 'warn' : 'bad', text: tagTxt }) : null));
  return b;
}

function txRowEl(r, draft) {
  const type = r['Тип'], sum = num(r['Сума']), cur = r['Валюта'] || 'UAH';
  const sign = type === 'Дохід' ? 1 : type === 'Витрата' ? -1 : 0;
  const title = type === 'Переказ' ? 'Переказ' + (r['Рахунок отримувача'] ? ' → ' + accShort(r['Рахунок отримувача']) : '') : (r['Категорія'] || 'Без категорії');
  const sub = [r['Продавець'], accShort(r['Рахунок'])].filter(Boolean).join(' · ');
  const tags = [];
  if (r['Hold'] === true) tags.push(['Hold', 'warn']);
  if (r['Розділено'] === true) tags.push(['частина ' + r['Частина'], 'none']);
  if (draft) tags.push([draft.err ? 'розподіл: помилка' : draft.applied ? 'перераховано' : 'розподіл на ' + draft.parts.length, draft.err ? 'bad' : 'good']);
  if (r['Контроль'] && r['Контроль'] !== 'OK') tags.push([String(r['Контроль']).slice(0, 18), 'bad']);
  const dot = h('span', { class: 'dot' }); dot.style.background = type === 'Переказ' ? 'var(--ink3)' : catColor(r['Категорія']);
  const amtTxt = (cur === 'UAH' ? money(sign * sum || sum, { dec: true, sign: sign > 0 }) : (sign < 0 ? '−' : sign > 0 ? '+' : '') + NF2.format(Math.abs(sum)) + ' ' + cur);
  return h('button', { class: 'row' + (isPending(r['Ід'] || r['Рядок']) || isPending(r['Рядок']) ? ' pending' : ''), onclick: () => openTxItem(r) },
    dot,
    h('span', { class: 't' }, h('b', { text: title }), h('small', { text: sub || ' ' }),
      tags.length ? h('small', { class: 'tags' }, tags.map(([t, l]) => h('span', { class: 'mtag ' + l, text: t }))) : null),
    h('span', { class: 'r' }, moneyEl(amtTxt, sign > 0 ? 'good' : '')));
}

function renderLog(scr) {
  const q = h('input', { type: 'search', placeholder: 'Пошук: категорія, продавець, коментар', 'aria-label': 'Пошук у журналі', value: OPS.q,
    oninput: e => { OPS.q = e.target.value; drawList(); } });
  scr.append(h('label', { class: 'field srch' }, icon('search', 18, 'muted'), q));
  const box = h('div'); scr.append(box);
  const dr = drafts();
  function drawList() {
    const s = OPS.q.trim().toLowerCase();
    const rows = T('recent').filter(r => !s || [r['Категорія'], r['Продавець'], r['Коментар'], r['Рахунок'], String(r['Сума'])].join(' ').toLowerCase().includes(s));
    const byDay = new Map();
    for (const r of rows) { const d = String(r['Дата'] || '').slice(0, 10); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(r); }
    const out = [];
    for (const [d, list] of byDay) {
      const total = list.reduce((a, r) => a + (r['Тип'] === 'Витрата' ? num(r['Сума UAH']) : 0), 0);
      out.push(h('div', { class: 'sec day' }, h('h3', { text: cap(fmtWhen(d)) }), total ? h('span', { class: 'muted small' }, moneyEl(money(-total))) : null));
      out.push(h('div', { class: 'card list' }, list.map(r => txRowEl(r, dr[r['Ід']]))));
    }
    if (!out.length) out.push(h('p', { class: 'note', text: s ? 'Нічого не знайдено.' : 'За останні 60 днів записів немає.' }));
    box.replaceChildren(...out);
  }
  drawList();
}

/* ---------- Вибір категорії ---------- */
function pickCategory(type, current, onPick) {
  const all = catsOf(type), groups = [];
  for (const c of all.slice().sort((a, b) => a.order - b.order)) { let g = groups.find(x => x.name === c.group); if (!g) groups.push(g = { name: c.group, items: [] }); g.items.push(c); }
  const pick = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Категорія' }), h('button', { class: 'sbtn', onclick: () => pick._close(), text: 'Закрити' })));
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
        hd.firstChild.style.background = GROUP_COLOR[g.name] || 'var(--ink3)';
        return h('div', { class: 'cgrp' }, hd, h('div', { class: 'chips' }, items.map(c => catChipEl(c.name, c.name === current, () => { pick._close(); onPick(c.name); }))));
      }).filter(Boolean));
    };
    q.addEventListener('input', draw); draw();
    b.append(body);
  }, { full: true, label: 'Категорія', stack: true });
}
function catChipEl(name, on, fn, extra) {
  const b = h('button', { class: 'chip' + (extra ? ' ' + extra : ''), 'aria-pressed': String(!!on), onclick: fn }, h('span', { class: 'dot' }), name);
  b.firstChild.style.background = catColor(name);
  return b;
}

/* ---------- Банківська операція з Вхідних ---------- */
function openInboxItem(r) {
  const amt = num(r['Сума']), type = amt < 0 ? 'Витрата' : 'Дохід', hold = r['Hold'] === true, dr = drafts()[r['Ключ']];
  const st = { choice: r['Категорія / дія'] && r['Категорія / дія'] !== 'Розділити витрату' ? r['Категорія / дія'] : (r['Підказка'] || '') };
  const actions = (S.snap.actions || []).slice();   // М4.2.1: «Переказ між рахунками Mono» — і для вхідної частини (+)
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' }), h('h2', { text: hold ? 'Hold' : 'Операція' }), h('span')));
    const body = h('div', { class: 'sbody' });
    body.append(h('div', { class: 'opbig' }, moneyEl(moneyIn(amt, r['Валюта'], { dec: true, sign: true })), h('b', { text: r['Опис'] || '—' }),
      h('small', { text: [fmtWhen(r['Час']), accShort(r['Рахунок']), r['MCC'] ? 'MCC ' + r['MCC'] : ''].filter(Boolean).join(' · ') }),
      r['Валюта операції'] && r['Валюта операції'] !== r['Валюта'] ? h('small', { text: 'Сума операції: ' + NF2.format(Math.abs(num(r['Сума операції']))) + ' ' + r['Валюта операції'] }) : null));
    if (hold) body.append(noteEl('warn', 'Сума попередня. Категорію чи розподіл можна задати вже зараз — після проведення все звіриться автоматично.'));
    if (noteText(r['Коментар'])) body.append(noteEl('info', noteText(r['Коментар'])));
    if (dr) body.append(noteEl(dr.err ? 'bad' : 'info', dr.err ? 'Розподіл не застосовано: ' + dr.err : 'Збережено розподіл: ' + dr.parts.map(p => p.category + ' ' + showMinor(minor(p.amount))).join(', ') + '.'));
    body.append(h('div', { class: 'lbl', text: 'КАТЕГОРІЯ' }), h('div', { class: 'chips cats' }), h('div', { class: 'buyrow' }));
    if (actions.length) body.append(h('div', { class: 'lbl', text: 'АБО ДІЯ' }), h('div', { class: 'chips acts' }));
    b.append(body);
    const foot = h('div', { class: 'sfoot' });
    if (amt < 0) foot.append(h('button', { class: 'btn soft', onclick: () => splitFromInbox(r) }, icon('scale', 20), 'Розділити'));
    foot.append(h('button', { class: 'btn go', onclick: save }));
    b.append(foot);
  }, { full: true, label: 'Операція' });
  function paint() {
    const all = catsOf(type), sug = r['Підказка'];
    const top = all.slice().sort((a, b) => b.freq - a.freq || a.order - b.order).slice(0, 6).map(c => c.name);
    if (sug && all.some(c => c.name === sug) && !top.includes(sug)) top.unshift(sug);
    if (st.choice && all.some(c => c.name === st.choice) && !top.includes(st.choice)) top.unshift(st.choice);
    $('.cats', box).replaceChildren(...top.map(c => catChipEl(c, st.choice === c, () => { st.choice = c; paint(); }, c === sug ? 'sug' : '')),
      h('button', { class: 'chip link', onclick: () => pickCategory(type, st.choice, c => { st.choice = c; paint(); }) }, 'Усі категорії', icon('chev', 14)));
    const acts = $('.acts', box);
    if (acts) acts.replaceChildren(...actions.map(a => h('button', { class: 'chip', 'aria-pressed': String(st.choice === a), onclick: () => { st.choice = a; paint(); } }, a)));
    buyChips($('.buyrow', box), st, () => paint(), 'choice');
    const g = $('.go', box);
    g.textContent = st.choice ? 'Зберегти · ' + st.choice : 'Обери категорію або дію';
    g.disabled = !st.choice;
  }
  async function save() {
    if (!st.choice) return;
    decideInbox(r, st.choice, st.choice === BUYS_CAT ? st.purchase || '' : '');
  }
  paint();
}
function splitFromInbox(r) {
  const amt = num(r['Сума']), dr = drafts()[r['Ключ']];
  let parts = null;
  if (dr) parts = dr.parts;
  else { try { const d = JSON.parse(r['Розподіл'] || ''); if (d && d.fp === r['Відбиток']) parts = d.parts; } catch (_) {} }
  const main = r['Категорія / дія'] && r['Категорія / дія'] !== 'Розділити витрату' ? r['Категорія / дія'] : r['Підказка'] || '';
  openSplit({ key: r['Ключ'], fp: r['Відбиток'], total: Math.round(-amt * 100), cur: r['Валюта'] || 'UAH', desc: r['Опис'], hold: r['Hold'] === true,
    parts: parts || [{ category: catsOf('Витрата').some(c => c.name === main) ? main : '', amount: '' }] });
}

/* ---------- Запис журналу ---------- */
function openTxItem(r) {
  const type = r['Тип'], src = r['Джерело'], cash = src === 'Готівка', bank = src === 'Банк', sum = num(r['Сума']);
  const split = r['Розділено'] === true, transfer = type === 'Переказ', key = bank ? r['Ід'] : '';
  const group = split ? T('recent').filter(x => x['Ід'] === key).sort((a, b) => num(a['Частина']) - num(b['Частина'])) : [r];
  const f = { cat: r['Категорія'] || '', comment: r['Коментар'] || '', merchant: r['Продавець'] || '', amount: NF2.format(Math.abs(sum)).replace(/\s/g, ''), date: String(r['Дата'] || '').slice(0, 10) };
  const canCat = !transfer && !split && ['Витрата', 'Дохід'].includes(type);
  const dr = drafts()[key];
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' }), h('h2', { text: cash ? 'Готівка' : bank ? 'Банк' : 'Запис' }), h('span')));
    const body = h('div', { class: 'sbody' });
    const total = split ? group.reduce((a, x) => a + num(x['Сума']), 0) : sum;
    body.append(h('div', { class: 'opbig' }, moneyEl(moneyIn((type === 'Дохід' ? 1 : -1) * total, r['Валюта'], { dec: true, sign: type === 'Дохід' })),
      h('b', { text: transfer ? 'Переказ' + (r['Рахунок отримувача'] ? ' → ' + accShort(r['Рахунок отримувача']) : '') : (r['Продавець'] || r['Категорія'] || '—') }),
      h('small', { text: [fmtWhen(r['Дата']), accShort(r['Рахунок']), 'рядок ' + r['Рядок']].filter(Boolean).join(' · ') })));
    if (r['Hold'] === true) body.append(noteEl('warn', 'Hold: сума попередня. Можна змінити категорію або розділити — частини з’являться після проведення.'));
    if (dr) body.append(noteEl(dr.err ? 'bad' : 'info', dr.err ? 'Розподіл не застосовано: ' + dr.err
      : dr.applied ? 'Банк змінив суму — частини перераховано пропорційно: ' + dr.parts.map(p => p.category).join(', ') + '.'
        : 'Після проведення: ' + dr.parts.map(p => p.category + ' ' + showMinor(minor(p.amount))).join(', ') + '.'));
    if (split) body.append(h('div', { class: 'lbl', text: 'РОЗПОДІЛ' }), h('div', { class: 'card2 list' }, group.map(x =>
      h('div', { class: 'row tight' }, (() => { const d = h('span', { class: 'dot' }); d.style.background = catColor(x['Категорія']); return d; })(),
        h('span', { class: 't' }, h('b', { text: x['Категорія'] })), h('span', { class: 'r' }, moneyEl(moneyIn(num(x['Сума']), r['Валюта'], { dec: true })))))));
    if (canCat) body.append(h('div', { class: 'lbl', text: 'КАТЕГОРІЯ' }), h('div', { class: 'chips cats' }), h('div', { class: 'buyrow' }));
    const fm = ((G().fun || {}).moved || []).find(m => String(m.row) === String(r['Рядок']));
    if (fm && r['Категорія'] === 'Фонд задоволень') body.append(noteEl('info', 'Оплачено з фонду задоволень. Було «' + fm.orig + '».'),
      h('button', { class: 'btn soft', onclick: () => saveBg('goal', { op: 'fundback', row: fm.row }, r['Рядок'], 'Повернуто в «' + fm.orig + '».') }, 'Повернути в «' + fm.orig + '»'));
    if (cash) {
      body.append(h('div', { class: 'lbl', text: 'СУМА Й ДАТА' }),
        h('div', { class: 'two' },
          h('label', { class: 'field' }, h('input', { inputmode: 'decimal', value: f.amount, 'aria-label': 'Сума', oninput: e => { f.amount = e.target.value; } })),
          h('label', { class: 'field' }, h('input', { type: 'date', value: f.date, max: todayIso(), 'aria-label': 'Дата', onchange: e => { f.date = e.target.value; } }))),
        h('label', { class: 'field' }, h('input', { maxlength: '150', placeholder: 'Продавець', value: f.merchant, 'aria-label': 'Продавець', oninput: e => { f.merchant = e.target.value; } })));
    }
    body.append(h('div', { class: 'lbl', text: 'КОМЕНТАР' }),
      h('label', { class: 'field' }, h('input', { maxlength: '500', placeholder: 'Коментар', value: f.comment, 'aria-label': 'Коментар', oninput: e => { f.comment = e.target.value; } })));
    if (cash) body.append(h('button', { class: 'row danger del', onclick: del }, h('span', { class: 't' }, h('b', { text: 'Видалити запис' }))));
    b.append(body);
    const foot = h('div', { class: 'sfoot' });
    if (bank && type === 'Витрата' && sum > 0 && !transfer) foot.append(h('button', { class: 'btn soft', onclick: () => splitFromTx(r, group) }, icon('scale', 20), split ? 'Змінити розподіл' : 'Розділити'));
    foot.append(h('button', { class: 'btn go', onclick: save, text: 'Зберегти' }));
    b.append(foot);
  }, { full: true, label: 'Запис' });
  function paint() {
    const c = $('.cats', box); if (!c) return;
    const all = catsOf(type), top = all.slice().sort((a, b) => b.freq - a.freq || a.order - b.order).slice(0, 6).map(x => x.name);
    if (f.cat && !top.includes(f.cat)) top.unshift(f.cat);
    c.replaceChildren(...top.map(x => catChipEl(x, f.cat === x, () => { f.cat = x; paint(); })),
      h('button', { class: 'chip link', onclick: () => pickCategory(type, f.cat, x => { f.cat = x; paint(); }) }, 'Усі категорії', icon('chev', 14)));
    buyChips($('.buyrow', box), f, () => paint());
  }
  const linkNow = (((G().links) || []).find(l => String(l.row) === String(r['Рядок'])) || {}).id || '';
  f.purchase = linkNow;
  const ref = { row: num(r['Рядок']), id: r['Ід'] || '', was: r['Категорія'] || '', sum: sum };
  async function save() {
    const p = Object.assign({ op: 'edit' }, ref);
    if (canCat && f.cat !== ref.was) p.category = f.cat;
    if (canCat && f.cat === BUYS_CAT && (f.purchase || '') !== linkNow) p.purchase = f.purchase || '';
    if (f.comment.trim() !== String(r['Коментар'] || '')) p.comment = f.comment.trim();
    if (cash) {
      if (f.merchant.trim() !== String(r['Продавець'] || '')) p.merchant = f.merchant.trim();
      if (f.date && f.date !== String(r['Дата'] || '').slice(0, 10)) p.date = f.date;
      const m = minor(f.amount);
      if (!(m > 0)) { toast('Вкажи суму числом.'); return; }
      if (m !== Math.round(Math.abs(sum) * 100)) p.amount = fromMinor(m);
    }
    if (Object.keys(p).length === 5) { closeSheet(); return; }
    saveBg('tx', p, r['Рядок']);
  }
  function del() {
    sheet(b2 => b2.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Видалити запис?' }), h('span')),
      h('div', { class: 'sbody' }, h('p', { text: (r['Категорія'] || '') + ' ' + moneyIn(-sum, r['Валюта'], { dec: true }) + ', ' + fmtWhen(r['Дата']) + '. Рядок у таблиці очиститься; залишок готівки перерахується.' }),
        h('div', { class: 'bottom' }, h('button', { class: 'btn danger-b', onclick: () => saveBg('tx', Object.assign({ op: 'delete' }, ref), r['Рядок'], 'Видалено.'), text: 'Видалити' }),
          h('button', { class: 'btn soft', onclick: e => e.currentTarget.closest('.sheet')._close(), text: 'Скасувати', 'data-autofocus': true })))), { label: 'Видалити', stack: true });
  }
  paint();
}
function splitFromTx(r, group) {
  const key = r['Ід'], dr = drafts()[key];
  const total = Math.round(group.reduce((a, x) => a + num(x['Сума']), 0) * 100);
  const parts = dr && !dr.applied ? dr.parts : group.map(x => ({ category: x['Категорія'] || '', amount: fromMinor(Math.round(num(x['Сума']) * 100)) }));
  openSplit({ key, total, cur: r['Валюта'] || 'UAH', desc: r['Продавець'] || r['Категорія'], hold: r['Hold'] === true, parts });
}

/* ---------- Розподіл суми ---------- */
function openSplit(o) {
  const st = { parts: o.parts.map(p => ({ category: p.category || '', amount: p.amount ? String(p.amount).replace('.', ',') : '' })), receipt: null, auto: true };
  // Перша частина — основна: вона автоматично забирає все, що не розподілено по інших.
  if (st.parts.length === 1) st.parts[0].amount = fromMinor(o.total).replace('.', ',');
  if (st.parts.length < 2) st.parts.push({ category: '', amount: '' });
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: () => box._close(), text: 'Скасувати' }), h('h2', { text: 'Розділити' }), h('span')));
    const body = h('div', { class: 'sbody' });
    body.append(h('div', { class: 'opbig small' }, moneyEl(money(-o.total / 100, { dec: true })), h('b', { text: o.desc || '' })));
    if (o.hold) body.append(noteEl('warn', 'Операція в Hold: до проведення вона в бюджеті за найбільшою частиною, а розподіл застосується автоматично після проведення.'));
    body.append(h('div', { class: 'parts' }));
    body.append(h('div', { class: 'chips' },
      h('button', { class: 'chip', onclick: () => { st.parts.push({ category: '', amount: '' }); draw(); } }, icon('plus', 16), 'Частина'),
      h('button', { class: 'chip', onclick: pasteReceipt }, icon('clip', 16), 'Вставити чек')));
    body.append(h('div', { class: 'receipt' }));
    b.append(body);
    b.append(h('div', { class: 'sfoot col' }, h('div', { class: 'rest' }), h('button', { class: 'btn go', onclick: save })));
  }, { full: true, label: 'Розділити', stack: true });

  function sumMinor() { return st.parts.reduce((a, p) => a + (minor(p.amount) || 0), 0); }
  const used = () => st.parts.filter(p => p.category || minor(p.amount) > 0);
  function rebalance() {
    if (!st.auto || st.parts.length < 2) return;
    const rest = st.parts.slice(1).reduce((a, p) => a + (minor(p.amount) || 0), 0);
    st.parts[0].amount = fromMinor(Math.max(0, o.total - rest)).replace('.', ',');
    const inp = $('.prow .pamt', box); if (inp && document.activeElement !== inp) inp.value = st.parts[0].amount;
  }
  function draw() {
    const wrap = $('.parts', box);
    wrap.replaceChildren(...st.parts.map((p, i) => {
      const cat = h('button', { class: 'pcat' + (p.category ? '' : ' empty'), onclick: () => pickCategory('Витрата', p.category, c => { p.category = c; draw(); }) },
        h('span', { class: 'dot' }), h('span', { class: 'nm', text: p.category || 'Категорія' }), icon('down', 14));
      cat.firstChild.style.background = p.category ? catColor(p.category) : 'var(--line)';
      const inp = h('input', { class: 'pamt', inputmode: 'decimal', placeholder: '0', value: p.amount, 'aria-label': 'Сума частини ' + (i + 1),
        oninput: e => { p.amount = e.target.value.replace(/[^\d,.]/g, ''); if (i === 0) st.auto = false; else rebalance(); foot(); },
        onfocus: e => { if (!p.amount && !st.auto) { const rest = o.total - sumMinor(); if (rest > 0) { p.amount = fromMinor(rest).replace('.', ','); e.target.value = p.amount; foot(); e.target.select(); } } } });
      const del = h('button', { class: 'pdel', 'aria-label': 'Прибрати частину', onclick: () => { st.parts.splice(i, 1); if (!st.parts.length) st.parts.push({ category: '', amount: '' }); if (i === 0) st.auto = false; rebalance(); draw(); } }, '×');
      return h('div', { class: 'prow' }, cat, inp, del);
    }));
    foot();
    drawReceipt();
  }
  function foot() {
    const s = sumMinor(), rest = o.total - s, act = used(), cats = act.map(p => p.category);
    const dup = cats.some((c, i) => c && cats.indexOf(c) !== i);
    const ok = rest === 0 && act.length > 0 && act.every(p => p.category && minor(p.amount) > 0) && !dup;
    const r = $('.rest', box);
    r.className = 'rest ' + (rest === 0 ? 'good' : 'bad');
    r.textContent = dup ? 'Категорії мають бути різні — об’єднай однакові частини.' : rest === 0 ? 'Розподілено всю суму' : (rest > 0 ? 'Лишилось розподілити ' : 'Більше за суму на ') + showMinor(Math.abs(rest)) + ' ₴';
    const g = $('.go', box);
    g.textContent = ok ? (act.length === 1 ? 'Зберегти · одна категорія' : 'Зберегти · ' + act.length + ' ' + (act.length < 5 ? 'частини' : 'частин')) : 'Зберегти';
    g.disabled = !ok;
  }
  function save() {
    const parts = used().map(p => ({ category: p.category, amount: fromMinor(minor(p.amount)) }));
    if (st.receipt) rememberReceipt(st.receipt.items);
    const payload = { key: o.key, parts };
    if (o.fp) payload.fp = o.fp;
    saveBg('split', payload, o.key, parts.length > 1 ? 'Розділено.' : 'Збережено.');
  }

  /* --- Чек: текст із фото (Live Text) → позиції → категорії → частини --- */
  // Без navigator.clipboard: на iOS він показує системну кнопку «Paste» в довільному місці. Поле — і стандартне «Вставити».
  function pasteReceipt() { askText(''); }
  function askText(prefill) {
    sheet(b => {
      const ta = h('textarea', { class: 'paste tall', placeholder: 'Торкнись і обери «Вставити»', 'aria-label': 'Текст чека', 'data-autofocus': true });
      ta.value = prefill || '';
      b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: e => e.currentTarget.closest('.sheet')._close(), text: 'Скасувати' }), h('h2', { text: 'Текст чека' }),
        h('button', { class: 'sbtn go', onclick: e => { const t = ta.value; e.currentTarget.closest('.sheet')._close(); applyReceipt(t); }, text: 'Готово' })),
        h('div', { class: 'sbody' },
          h('ol', { class: 'steps small' },
            h('li', {}, h('span', { class: 'k', text: '1' }), h('span', { text: 'Відкрий фото чека або скріншот у «Фото».' })),
            h('li', {}, h('span', { class: 'k', text: '2' }), h('span', { text: 'Натисни значок тексту в куті (Live Text) → «Скопіювати все».' })),
            h('li', {}, h('span', { class: 'k', text: '3' }), h('span', { text: 'Повернись сюди й встав текст у поле.' }))),
          ta));
    }, { full: true, label: 'Текст чека', stack: true });
  }
  function applyReceipt(text) {
    const r = parseReceipt(text);
    if (!r.items.length) { toast('Не вдалося знайти позиції з цінами. Спробуй скопіювати текст ще раз.'); return; }
    const cats = catsOf('Витрата').map(c => c.name), fallback = st.parts.find(p => p.category) ? st.parts.find(p => p.category).category : (cats.includes('Продукти') ? 'Продукти' : cats[0]);
    r.items.forEach(it => { it.category = guessCategory(it.name, cats) || fallback; });
    st.receipt = r;
    partsFromReceipt();
  }
  function partsFromReceipt() {
    const r = st.receipt, by = new Map();
    for (const it of r.items) by.set(it.category, (by.get(it.category) || 0) + it.minor);
    const cats = [...by.keys()], want = o.total, sums = cats.map(c => by.get(c));
    const scaled = scaleMinor(sums, want);
    const order = cats.map((c, i) => i).sort((a, b) => scaled[b] - scaled[a]);
    st.parts = order.map(i => ({ category: cats[i], amount: fromMinor(scaled[i]).replace('.', ',') }));
    st.auto = true;
    r.scaled = sums.reduce((a, v) => a + v, 0) !== want;
    draw();
  }
  function drawReceipt() {
    const box2 = $('.receipt', box), r = st.receipt;
    if (!r) { box2.replaceChildren(); return; }
    const sum = r.items.reduce((a, it) => a + it.minor, 0);
    box2.replaceChildren(...[
      h('div', { class: 'lbl', text: 'ПОЗИЦІЇ ЧЕКА · ' + r.items.length }),
      r.scaled ? h('p', { class: 'hint2', text: 'Чек ' + showMinor(sum) + ' ₴, банк ' + showMinor(o.total) + ' ₴ — частини підігнано пропорційно (знижки, округлення).' }) : null,
      h('div', { class: 'card2 list' }, r.items.map((it, i) => {
        const c = h('button', { class: 'pcat small', onclick: () => pickCategory('Витрата', it.category, cat => { it.category = cat; partsFromReceipt(); }) },
          h('span', { class: 'dot' }), h('span', { class: 'nm', text: it.category }));
        c.firstChild.style.background = catColor(it.category);
        return h('div', { class: 'row tight item2' }, h('span', { class: 't' }, h('b', { text: it.name }), c),
          h('span', { class: 'r' }, showMinor(it.minor)),
          h('button', { class: 'pdel', 'aria-label': 'Прибрати позицію', onclick: () => { r.items.splice(i, 1); if (r.items.length) partsFromReceipt(); else { st.receipt = null; draw(); } } }, '×'));
      })),
      h('p', { class: 'note', text: 'Категорію позиції можна змінити — телефон запам’ятає її для наступних чеків.' })].filter(Boolean));
  }
  draw();
}

/* ---------- Розбір чека ---------- */
const RC_SKIP = /(сума|разом|всього|до\s*сплати|до\s*оплати|пдв|акциз|решта|готівк|картк|безготів|оплата|касир|кассир|фіск|\bфн\b|\bзн\b|\bпн\b|\bід\b|чек\s*№|чек\s*n|тов\s|тов"|фоп|адреса|дата|час\b|оплачено|бонус|знижка\s*по\s*чеку|discount\s*total|total|subtotal|tax|vat|change|cash|card|visa|master)/i;
const RC_PRICE = /(?:^|\s)(-?\d{1,6}[.,]\d{2})\s*(?:грн|₴|UAH|uah)?\s*[A-ZА-ЯІЇЄ*]{0,2}\s*$/;
const RC_QTY = /^\s*(\d+(?:[.,]\d{1,3})?)\s*(?:шт|кг|г|л|уп)?\.?\s*[x×хХX*]\s*(\d{1,6}[.,]\d{2})(?:\s*=?\s*(\d{1,6}[.,]\d{2}))?\s*[A-ZА-ЯІЇЄ]{0,2}\s*$/;
function parseReceipt(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const items = [];
  let pend = '', total = null;
  const isName = s => /[a-zа-яіїєґ]{3,}/i.test(s) && !RC_SKIP.test(s) && !/^\d[\d\s.,:/-]*$/.test(s);
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i];
    const tot = /^(сума|разом|до\s*сплати|всього|total)(?=[\s:]|$)[^\d-]*(\d{1,6}[.,]\d{2})/i.exec(s);
    if (tot) { total = Math.round(Number(tot[2].replace(',', '.')) * 100); pend = ''; continue; }
    const q = RC_QTY.exec(s);
    if (q) {
      const val = q[3] ? q[3] : (Number(q[1].replace(',', '.')) * Number(q[2].replace(',', '.'))).toFixed(2);
      if (pend) { items.push({ name: pend, minor: Math.round(Number(String(val).replace(',', '.')) * 100) }); pend = ''; }
      continue;
    }
    const m = RC_PRICE.exec(s);
    if (m) {
      const before = s.slice(0, m.index).replace(/[.\s·:-]+$/, '').trim();
      const val = Math.round(Number(m[1].replace(',', '.')) * 100);
      if (/^-/.test(m[1]) && !/знижк|discount|акція/i.test(s) && items.length) { items[items.length - 1].minor += val; pend = ''; continue; }
      if (/знижк|discount|акція/i.test(s) && val !== 0 && items.length) { items[items.length - 1].minor -= Math.abs(val); pend = ''; continue; }
      if (RC_SKIP.test(s)) { pend = ''; continue; }
      const name = isName(before) ? before : pend;
      if (name && val > 0) { items.push({ name: cleanName(name), minor: val }); pend = ''; }
      continue;
    }
    if (isName(s)) pend = cleanName(s);
  }
  const ok = items.filter(it => it.minor > 0 && it.name);
  return { items: ok, total };
}
function cleanName(s) { return String(s).replace(/^\d{3,}\s+/, '').replace(/\s{2,}/g, ' ').slice(0, 80); }
function itemKey(name) {
  return String(name || '').toLowerCase().replace(/[’'`"«»]/g, '').replace(/\d+([.,]\d+)?\s*(%|кг|г|гр|л|мл|шт|уп)?/g, ' ')
    .replace(/[^a-zа-яіїєґ\s]/gi, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 3).join(' ');
}
const RC_RULES = [
  ['Побутова хімія', /порош|пральн|прання|капсул.*прання|ополіск|відбілюв|засіб|чистил|миюч|domestos|доместос|fairy|фері|persil|ariel|tide|gala|cillit|туалетн.*папір|паперов.*рушн|пакет.*сміт|губк/i],
  ['Парфумерія / догляд', /шампун|бальзам.*волос|гель.*душ|зубн|дезодор|антиперсп|крем|лосьйон|бритв|gillette|nivea|colgate|прокладк|тампон|ватн/i],
  ['Алкоголь', /пиво|вино|горілк|коньяк|бренді|віскі|сидр|шампанськ|ігрист|\bром\b|джин|лікер|текіл|настоянк/i],
  ['Домашні тварини', /корм.*(кот|соб)|наповнювач|whiskas|purina|royal\s*canin|felix|pedigree|friskies|kitekat/i],
  ['Ліки', /таблет|капсул(?!.*прання)|сироп|мазь|краплі|вітамін/i],
  ['Товари для дому', /батарей|лампа|лампоч|фольга|пергамент|свічк|контейнер|рукавичк/i]
];
function guessCategory(name, cats) {
  const memo = S.memo || {}, k = itemKey(name);
  if (k && memo[k] && cats.includes(memo[k])) return memo[k];
  for (const [c, re] of RC_RULES) if (cats.includes(c) && re.test(name)) return c;
  return '';
}
function rememberReceipt(items) {
  S.memo = S.memo || {};
  for (const it of items) { const k = itemKey(it.name); if (k && it.category) S.memo[k] = it.category; }
  const keys = Object.keys(S.memo);
  if (keys.length > 2000) for (const k of keys.slice(0, keys.length - 2000)) delete S.memo[k];
  persist();
}
/** Пропорційно на нову суму; залишок округлення — найбільшій частині (як на сервері). */
function scaleMinor(vals, total) {
  const sum = vals.reduce((a, v) => a + v, 0);
  if (!sum || sum === total) return vals.slice();
  const out = vals.map(v => Math.floor(v * total / sum));
  let big = 0; vals.forEach((v, i) => { if (v > vals[big]) big = i; });
  out[big] += total - out.reduce((a, v) => a + v, 0);
  return out;
}


/* ---------- М4.2: «Цільові покупки» → яка покупка з «Цілей» ---------- */
const BUYS_CAT = 'Цільові покупки';
function buyChips(box, st, repaint, key) {
  if (!box) return;
  const cat = st[key || 'cat'], buys = ((G().buys) || []).filter(b => b.status === 'Активна' || b.id === st.purchase);
  if (cat !== BUYS_CAT || !buys.length) { box.replaceChildren(); return; }
  box.replaceChildren(h('div', { class: 'lbl', text: 'ПОКУПКА З «ЦІЛЕЙ»' }), h('div', { class: 'chips' },
    buys.map(b => h('button', { class: 'chip', 'aria-pressed': String(st.purchase === b.id), onclick: () => { st.purchase = b.id; repaint(); } }, b.name)),
    h('button', { class: 'chip', 'aria-pressed': String(!st.purchase), onclick: () => { st.purchase = ''; repaint(); } }, 'Без прив’язки')),
    h('p', { class: 'muted small', text: 'Прив’язана покупка позначиться купленою за ціною операції; у бюджет і норму вона не піде.' }));
}
