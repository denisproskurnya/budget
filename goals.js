/* Бюджет · М3: «Цілі» — кільця місяця, фонд задоволень, накопичення, серії без витрат, норма заощаджень.
 * Прогрес рахує таблиця (Mobile.gs → snapshot.goals); тут — показ і форми. Поради — окремим списком «Потребує уваги».
 */
'use strict';

const GOAL_TYPES = {
  save: { t: 'Накопичення', ic: 'target', d: 'Сума до дати на окремому рахунку або банці. Прогрес — залишок рахунку.' },
  streak: { t: 'Серія без витрат', ic: 'flame', d: 'Дні без витрат у статтях, без яких можна обійтися: кафе, доставка, покупки.' },
  rate: { t: 'Норма заощаджень', ic: 'leaf', d: 'Щомісяця відкладати частку доходу. Перевиконання поповнює фонд задоволень.' }
};
function G() { return S.snap.goals || { list: [], fund: { balance: 0, log: [] } }; }
const pctTxt = v => (v === null || v === undefined || !isFinite(v)) ? '—' : Math.round(v * 100) + '%';
const dShort = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' }) : '';
const dLong = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }) : '';

/* ---------- Кільця ---------- */
function ringsData() {
  const gl = G().list, out = [];
  const rate = gl.find(g => g.type === 'rate');
  if (rate) {
    const cur = (rate.hist || []).find(h => h.open);
    out.push({ k: 'Норма', v: cur && cur.rate !== null ? Math.max(0, cur.rate) / rate.target : 0, txt: pctTxt(cur ? cur.rate : null) + ' з ' + pctTxt(rate.target), color: 'var(--sage)' });
  }
  const saves = gl.filter(g => g.type === 'save');
  if (saves.length) {
    const s = saves.reduce((a, g) => a + Math.min(g.balance, g.target), 0), t = saves.reduce((a, g) => a + g.target, 0);
    out.push({ k: 'Накопичення', v: t ? s / t : 0, txt: pctTxt(t ? s / t : 0), color: 'var(--sand)' });
  }
  const st = gl.filter(g => g.type === 'streak');
  if (st.length) {
    const v = st.reduce((a, g) => a + Math.min(1, g.days / g.target), 0) / st.length;
    out.push({ k: 'Серії', v, txt: st.length === 1 ? st[0].days + ' з ' + st[0].target + ' дн.' : pctTxt(v), color: 'var(--clay)' });
  }
  return out;
}
function ringsSvg(list) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'rings'); svg.setAttribute('aria-hidden', 'true');
  list.forEach((r, i) => {
    const rad = 52 - i * 15, c = 2 * Math.PI * rad;
    for (const [cls, len] of [['bg', c], ['fg', Math.min(1, Math.max(0, r.v)) * c]]) {
      const el = document.createElementNS(NS, 'circle');
      el.setAttribute('cx', '60'); el.setAttribute('cy', '60'); el.setAttribute('r', String(rad)); el.setAttribute('class', 'ring ' + cls);
      el.style.stroke = r.color; el.style.strokeDasharray = len + ' ' + c;
      if (cls === 'fg' && len < 0.5) el.style.opacity = '0';
      svg.append(el);
    }
  });
  return svg;
}

/* ---------- Екран ---------- */
function renderGoals() {
  const scr = h('main', { class: 'screen' + (S.prefs.hide ? ' hide' : ''), id: 'goals' });
  scr.append(topBar(), h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Цілі' }),
    h('button', { class: 'pchip', onclick: () => openGoalForm() }, icon('plus', 16), 'Ціль')));
  const all = insights().filter(x => x.lvl === 'bad' || x.lvl === 'warn');
  if (all.length) scr.append(h('button', { class: 'card attn', onclick: () => { S.tab = 'tips'; window.scrollTo(0, 0); render(); } },
    h('span', { class: 'ico ' + (all.some(x => x.lvl === 'bad') ? 'bad' : 'warn') }, icon('alert', 18)),
    h('span', { class: 't' }, h('b', { text: 'Потребує уваги · ' + all.length }), h('small', { text: all[0].title })), icon('chev', 16, 'chev')));
  const g = G(), list = g.list;
  if (g.err) scr.append(alertEl('bad', 'Цілі не прочитано: ' + g.err));
  const rings = ringsData();
  if (rings.length) {
    scr.append(h('section', { class: 'card ringcard' }, ringsSvg(rings),
      h('div', { class: 'rleg' }, h('div', { class: 'cap', text: cap(new Date().toLocaleDateString('uk-UA', { month: 'long' })) }),
        rings.map(r => { const d = h('span', { class: 'dot' }); d.style.background = r.color; return h('div', { class: 'ri' }, d, h('span', { class: 'k', text: r.k }), h('b', { text: r.txt })); }))));
  }
  scr.append(fundCard(g.fund));
  if (!list.length) {
    scr.append(h('div', { class: 'sec' }, h('h2', { text: 'З чого почати' })));
    scr.append(h('div', { class: 'card list' }, Object.keys(GOAL_TYPES).map(k => h('button', { class: 'row', onclick: () => openGoalForm({ type: k }) },
      h('span', { class: 'ico' }, icon(GOAL_TYPES[k].ic, 18)), h('span', { class: 't' }, h('b', { text: GOAL_TYPES[k].t }), h('small', { text: GOAL_TYPES[k].d })), icon('plus', 16, 'chev')))));
    return scr;
  }
  for (const [type, title] of [['save', 'Накопичення'], ['streak', 'Серії без витрат'], ['rate', 'Норма заощаджень']]) {
    const items = list.filter(x => x.type === type);
    if (!items.length) continue;
    scr.append(h('div', { class: 'sec' }, h('h2', { text: title })));
    for (const x of items) scr.append(type === 'save' ? saveCard(x) : type === 'streak' ? streakCard(x) : rateCard(x));
  }
  scr.append(h('p', { class: 'note', text: 'Прогрес рахує таблиця: накопичення — за залишком рахунку, серії — за журналом операцій, норма — за закритими місяцями. Цілі зберігаються в таблиці (аркуш Goals).' }));
  return scr;
}

function fundCard(f) {
  const recent = (f.log || []).slice(0, 3);
  return h('section', { class: 'card fund' },
    h('div', { class: 'fh' }, h('span', { class: 'ico sand' }, icon('gift', 20)), h('div', {}, h('div', { class: 'cap', text: 'ФОНД ЗАДОВОЛЕНЬ' }),
      h('div', { class: 'fsum' }, moneyEl(money(f.balance || 0), f.balance < 0 ? 'bad' : '')), h('small', { class: 'muted', text: 'можна чесно витратити на себе' }))),
    recent.length ? h('div', { class: 'flog' }, recent.map(x => h('div', { class: 'fl' }, h('span', { class: 't', text: x.note }),
      h('b', { class: x.kind === 'Витрата' ? '' : 'good' }, moneyEl((x.kind === 'Витрата' ? '−' : '+') + money(x.sum).replace(/^[−-]/, '')))))) : h('p', { class: 'muted small', text: 'Поповнюється, коли досягаєш цілей, тримаєш серії та перевиконуєш норму заощаджень.' }),
    h('div', { class: 'fbtn' },
      h('button', { class: 'btn soft', onclick: openSpend }, 'Витратив на себе'),
      (f.log || []).length > 3 ? h('button', { class: 'btn soft', onclick: () => openFundLog(f) }, 'Історія') : null));
}

function rewardLine(x) {
  if (!x.reward && !x.rewardSum) return null;
  return h('div', { class: 'reward' }, icon('gift', 14), h('span', { text: [x.reward, x.rewardSum ? '+' + money(x.rewardSum) + ' у фонд' : ''].filter(Boolean).join(' · ') }));
}

function saveCard(x) {
  const p = x.target ? Math.min(1, x.balance / x.target) : 0;
  const bar = h('div', { class: 'gbar' }, h('i'), h('em'));
  bar.firstChild.style.width = (p * 100).toFixed(1) + '%';
  if (x.date && x.plan > 0) bar.lastChild.style.left = Math.min(100, x.plan / x.target * 100).toFixed(1) + '%'; else bar.lastChild.hidden = true;
  const sub = x.done ? 'Досягнуто' + (x.achieved ? ' ' + dShort(x.achieved) : '')
    : [x.date ? 'до ' + dLong(x.date) : '', x.perMonth ? 'відкладай ~' + money(x.perMonth) + '/міс' : 'лишилось ' + money(x.left)].filter(Boolean).join(' · ');
  const tag = x.done ? ['готово', 'good'] : x.date ? (x.onTrack ? ['у графіку', 'good'] : ['відстаєш', 'warn']) : null;
  return h('button', { class: 'card goal', onclick: () => openGoalForm(x) },
    h('div', { class: 'gh' }, h('b', { text: x.name }), tag ? h('span', { class: 'mtag ' + tag[1], text: tag[0] }) : null),
    h('div', { class: 'gnum' }, moneyEl(money(x.balance)), h('span', { class: 'muted' }, ' з ', moneyEl(money(x.target)))),
    bar, h('small', { class: 'muted', text: sub + (x.account ? ' · ' + accShort(x.account) : '') }), rewardLine(x));
}

function streakCard(x) {
  const dots = h('div', { class: 'sdots', 'aria-label': 'Останні 14 днів' }, (x.dots || []).map((v, i, a) =>
    h('i', { class: v === -1 ? 'off' : v === 1 ? 'bad' : v === 2 ? 'frz' : i === a.length - 1 && x.today ? 'now' : 'ok' })));
  const card = h('section', { class: 'card goal streak' },
    h('button', { class: 'gh', onclick: () => openGoalForm(x) }, h('b', { text: x.name }), x.done ? h('span', { class: 'mtag good', text: 'ціль є' }) : null, icon('chev', 14, 'chev')),
    h('div', { class: 'srow' }, h('span', { class: 'ico clay' }, icon('flame', 22)),
      h('div', {}, h('div', { class: 'sbig' }, h('b', { text: String(x.days) }), h('span', { text: ' з ' + x.target + ' ' + plural(x.target, 'дня', 'днів', 'днів').replace(/^\d+\s/, '') })),
        h('small', { class: 'muted', text: (x.cats || []).join(', ') + (x.best > x.days ? ' · рекорд ' + x.best : '') }))),
    dots, rewardLine(x));
  if (x.brk && x.days < x.target) {
    const t = 'Перервано ' + dShort(x.brk.d) + ': ' + x.brk.cat + ' ' + money(x.brk.sum, { dec: true }) + (x.brk.who ? ' · ' + x.brk.who : '');
    card.append(h('div', { class: 'brk' }, h('small', { text: t }),
      x.freeze > 0 ? h('button', { class: 'chip', onclick: () => saveBg('goal', { op: 'freeze', id: x.id, row: x.brk.row }, null, 'Серію відновлено.') }, icon('snow', 14), 'Заморозити') : h('small', { class: 'muted', text: 'заморозку місяця використано' })));
  }
  return card;
}

function rateCard(x) {
  const hist = (x.hist || []).slice(-6), max = Math.max(x.target * 1.5, ...hist.map(m => Math.max(0, m.rate || 0)));
  const bars = h('div', { class: 'rbars' }, hist.map(m => {
    const col = h('div', { class: 'rb' }), bar = h('i', { class: m.rate === null ? '' : m.rate >= x.target ? 'ok' : m.rate < 0 ? 'bad' : 'low' });
    bar.style.height = (Math.max(0.03, Math.max(0, m.rate || 0) / max) * 100).toFixed(1) + '%';
    if (m.open) bar.classList.add('open');
    col.append(h('div', { class: 'rbi' }, bar), h('small', { text: new Date(m.ym + '-15').toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '') }),
      h('small', { class: 'rv', text: pctTxt(m.rate) }));
    return col;
  }));
  const line = h('div', { class: 'tline' }); line.style.bottom = 'calc(' + (x.target / max * 100).toFixed(1) + '% * .62 + 34px)';
  const cur = hist.find(m => m.open);
  return h('button', { class: 'card goal rate', onclick: () => openGoalForm(x) },
    h('div', { class: 'gh' }, h('b', { text: x.name }), h('span', { class: 'muted small', text: 'ціль ' + pctTxt(x.target) })),
    h('div', { class: 'rwrap' }, bars, line),
    h('small', { class: 'muted', text: (cur ? 'Цей місяць поки ' + pctTxt(cur.rate) + '. ' : '') + (x.share ? Math.round(x.share * 100) + '% перевиконання — у фонд.' : '') }),
    rewardLine(x));
}

/* ---------- Форми ---------- */
function openGoalForm(x) {
  x = x || {};
  if (!x.type) return pickType();
  const edit = !!x.id, type = x.type, T = GOAL_TYPES[type], n = NOW();
  const f = {
    name: x.name || (type === 'rate' ? 'Норма заощаджень' : ''),
    target: type === 'rate' ? String(Math.round((x.target || num((n.rate_target || {}).v) || 0.2) * 100)) : x.target ? String(x.target) : type === 'streak' ? '7' : '',
    date: x.date || '', account: x.account || '', cats: (x.cats || []).slice(), share: String(Math.round((x.share === undefined ? 0.25 : x.share) * 100)),
    reward: x.reward || '', rewardSum: x.rewardSum ? String(x.rewardSum) : ''
  };
  const fld = (label, el) => h('div', {}, h('div', { class: 'lbl', text: label }), el);
  const inp = (k, attrs) => h('label', { class: 'field' }, h('input', Object.assign({ value: f[k], oninput: e => { f[k] = e.target.value; } }, attrs)));
  sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: edit ? 'Ціль' : T.t }), h('span')));
    const body = h('div', { class: 'sbody' });
    if (!edit) body.append(h('p', { class: 'muted small', text: T.d }));
    body.append(fld('НАЗВА', inp('name', { maxlength: '60', placeholder: type === 'save' ? 'напр., Відпустка' : type === 'streak' ? 'напр., Без доставки' : '', 'aria-label': 'Назва' })));
    if (type === 'save') {
      const accs = T_accounts();
      const sel = h('select', { class: 'sel', 'aria-label': 'Рахунок', onchange: e => { f.account = e.target.value; } }, h('option', { value: '', text: 'Обери рахунок або банку' }),
        accs.map(a => h('option', { value: a.key, text: a.name + ' · ' + money(a.uah) })));
      sel.value = f.account;
      body.append(fld('СУМА ЦІЛІ, ₴', inp('target', { inputmode: 'decimal', placeholder: '40 000', 'aria-label': 'Сума цілі' })),
        fld('РАХУНОК', h('label', { class: 'field' }, sel)),
        h('p', { class: 'hint2 muted', text: 'Найкраще — окрема банка Mono або депозит: тоді прогрес видно без жодних дій.' }),
        fld('ДАТА (НЕОБОВ’ЯЗКОВО)', inp('date', { type: 'date', min: todayIso(), 'aria-label': 'Дата цілі', onchange: e => { f.date = e.target.value; } })));
    } else if (type === 'streak') {
      const days = h('div', { class: 'chips' });
      const paintDays = () => days.replaceChildren(...['3', '7', '14', '30'].map(d => h('button', { class: 'chip', 'aria-pressed': String(f.target === d), onclick: () => { f.target = d; paintDays(); } }, d + ' дн.')),
        h('label', { class: 'field mini2' }, h('input', { inputmode: 'numeric', value: ['3', '7', '14', '30'].includes(f.target) ? '' : f.target, placeholder: 'інше', 'aria-label': 'Днів', oninput: e => { f.target = e.target.value; } })));
      paintDays();
      const cats = h('div', { class: 'chips' }), opts = streakCats();
      const paintCats = () => cats.replaceChildren(...opts.map(c => catChipEl(c, f.cats.includes(c), () => { f.cats = f.cats.includes(c) ? f.cats.filter(z => z !== c) : f.cats.concat(c); paintCats(); })));
      paintCats();
      body.append(fld('СКІЛЬКИ ДНІВ', days), fld('БЕЗ ВИТРАТ НА', cats),
        h('p', { class: 'hint2 muted', text: 'Тут лише статті з пріоритетом «Бажане», без яких можна обійтися. Пропуск одного дня можна «заморозити» раз на місяць.' }));
    } else {
      body.append(h('div', { class: 'two' }, fld('ЦІЛЬ, % ДОХОДУ', inp('target', { inputmode: 'decimal', 'aria-label': 'Ціль, відсотків' })),
        fld('ПЕРЕВИКОНАННЯ У ФОНД, %', inp('share', { inputmode: 'decimal', 'aria-label': 'Частка у фонд' }))),
        h('p', { class: 'hint2 muted', text: 'Приклад: дохід 50 000 ₴, витрати 35 000 ₴ → норма 30%. Понад ціль 20% — 5 000 ₴, 25% з них (1 250 ₴) іде у фонд задоволень.' }));
    }
    body.append(fld(type === 'rate' ? 'БОНУС ЗА КОЖЕН УСПІШНИЙ МІСЯЦЬ' : 'НАГОРОДА', h('div', { class: 'two' },
      inp('reward', { maxlength: '120', placeholder: type === 'rate' ? 'на що' : 'напр., новий рюкзак', 'aria-label': 'Нагорода' }),
      inp('rewardSum', { inputmode: 'decimal', placeholder: '₴ у фонд', 'aria-label': 'Сума нагороди' }))));
    if (edit) body.append(h('button', { class: 'row danger del', onclick: () => saveBg('goal', { op: 'archive', id: x.id }, null, 'В архіві.') }, h('span', { class: 't' }, h('b', { text: 'Прибрати в архів' }))));
    b.append(body, h('div', { class: 'sfoot' }, h('button', { class: 'btn go', onclick: save, text: edit ? 'Зберегти' : 'Додати ціль' })));
  }, { full: true, label: T.t });
  function save() {
    if (!f.name.trim()) return toast('Дай цілі назву.');
    if (type === 'save' && !f.account) return toast('Обери рахунок.');
    if (type === 'streak' && !f.cats.length) return toast('Обери хоча б одну статтю.');
    const p = Object.assign({ op: edit ? 'edit' : 'add', type }, edit ? { id: x.id } : {}, {
      name: f.name.trim(), target: String(f.target).replace(/\s/g, ''), date: f.date, account: f.account, cats: f.cats,
      share: f.share, reward: f.reward.trim(), rewardSum: String(f.rewardSum).replace(/\s/g, '') });
    saveBg('goal', p, null, edit ? 'Збережено.' : 'Ціль додано.');
  }
}
function pickType() {
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Нова ціль' }), h('span')),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' }, Object.keys(GOAL_TYPES).map(k => h('button', { class: 'row', onclick: () => openGoalForm({ type: k }) },
      h('span', { class: 'ico' }, icon(GOAL_TYPES[k].ic, 18)), h('span', { class: 't' }, h('b', { text: GOAL_TYPES[k].t }), h('small', { text: GOAL_TYPES[k].d })), icon('chev', 16, 'chev')))))),
  { label: 'Нова ціль' });
}
function T_accounts() {
  return T('accounts').filter(a => a['Ключ'] && a['Вид'] !== 'Кредит').map(a => ({ key: a['Ключ'], name: a['Назва'] || a['Ключ'], uah: num(a['Екв. UAH']) }))
    .sort((a, b) => (/Банка|Депозит|ОВДП|Заощадж/i.test(b.name + b.key) - /Банка|Депозит|ОВДП|Заощадж/i.test(a.name + a.key)) || b.uah - a.uah);
}
function streakCats() {
  const meta = T('lists').filter(r => r['Тип'] === 'Витрата' && r['Активна'] !== false);
  // «Можна обійтися»: пріоритет «Бажане» і не фіксований платіж (підписки, оренда тут не підходять).
  const flex = meta.filter(r => r['Пріоритет'] === 'Бажане' && !/Фіксован/i.test(String(r['Тип бюджету'] || '')));
  return (flex.length ? flex : meta).sort((a, b) => num(b['Частота 90 днів']) - num(a['Частота 90 днів'])).map(r => r['Категорія']);
}
function openSpend() {
  const f = { amount: '', note: '' };
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Витратив на себе' }), h('span')),
    h('div', { class: 'sbody' }, h('p', { class: 'muted small', text: 'Сама покупка вже є в журналі — тут лише зменшуємо фонд задоволень, щоб чесно бачити, скільки лишилось.' }),
      h('div', { class: 'lbl', text: 'СУМА, ₴' }), h('label', { class: 'field' }, h('input', { inputmode: 'decimal', placeholder: '0', 'aria-label': 'Сума', 'data-autofocus': true, oninput: e => { f.amount = e.target.value; } })),
      h('div', { class: 'lbl', text: 'НА ЩО' }), h('label', { class: 'field' }, h('input', { maxlength: '120', placeholder: 'напр., концерт', 'aria-label': 'На що', oninput: e => { f.note = e.target.value; } }))),
    h('div', { class: 'sfoot' }, h('button', { class: 'btn go', text: 'Записати', onclick: () => { if (!(minor(f.amount) > 0)) return toast('Вкажи суму.'); saveBg('goal', { op: 'spend', amount: fromMinor(minor(f.amount)), note: f.note }, null, 'Записано.'); } }))),
  { label: 'Витратив на себе' });
}
function openFundLog(f) {
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Фонд задоволень' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' })),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' }, (f.log || []).map(x => h('div', { class: 'row tight' },
      h('span', { class: 't' }, h('b', { text: x.note }), h('small', { text: dShort(x.d) })),
      h('span', { class: 'r ' + (x.kind === 'Витрата' ? '' : 'good') }, moneyEl((x.kind === 'Витрата' ? '−' : '+') + money(x.sum).replace(/^[−-]/, '')))))))),
  { full: true, label: 'Фонд задоволень' });
}
