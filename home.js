/* Бюджет · Головна (М4): бюджет місяця з темпом (лінія витрат, як у найкращих застосунках), гроші зараз і на кінець,
 * сальдо з урахуванням залишків, розшифровки «Рік і капітал», свайп униз — синхронізація з таблицею та Monobank.
 */
'use strict';

/* ---------- Дані ---------- */
function dailyExpenses(y, m) {
  const out = new Map(), pre = y + '-' + String(m).padStart(2, '0');
  for (const r of T('recent')) {
    if (r['Тип'] !== 'Витрата' || String(r['Дата'] || '').slice(0, 7) !== pre) continue;
    const d = Number(String(r['Дата']).slice(8, 10));
    out.set(d, (out.get(d) || 0) + num(r['Сума UAH']));
  }
  return out;
}
function cumulative(map, days) { let s = 0; const a = []; for (let d = 1; d <= days; d++) { s += map.get(d) || 0; a.push(s); } return a; }
function balNow() {
  const n = NOW();
  return { start: (n.bal_start || {}).v, now: (n.bal_now || {}).v, end: (n.bal_end || {}).v };
}

/* ---------- Головний блок: бюджет місяця ---------- */
function budgetHero(cur) {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1, dim = new Date(y, m, 0).getDate(), day = d.getDate();
  const plan = num(cur.exp['План']), fact = num(cur.exp['Факт']), fc = num(cur.exp['Прогноз']);
  const left = plan - fact, daysLeft = dim - day + 1, used = plan > 0 ? fact / plan : null, timeShare = day / dim;
  const over = fc - plan, b = balNow();
  // Лінія витрат: розподіл по днях — з журналу, сума — як у План-факті.
  const raw = cumulative(dailyExpenses(y, m), day), scale = raw[day - 1] > 0 ? fact / raw[day - 1] : 1;
  const line = raw.map(v => v * scale);
  const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }, pdim = new Date(pm.y, pm.m, 0).getDate();
  const prevRaw = cumulative(dailyExpenses(pm.y, pm.m), pdim);
  const ideal = plan * timeShare, lvl = fact <= ideal * 1.02 ? 'good' : fact <= ideal * 1.12 ? 'warn' : 'bad';

  const hero = h('section', { class: 'hero budget', 'aria-label': 'Бюджет місяця' }, leatherTop());
  const head = h('div', { class: 'bh' }, h('span', { text: 'Бюджет ' + MONTHS_GEN[m - 1] }), h('span', { class: 'dd', text: 'день ' + day + ' з ' + dim }));
  const big = plan > 0
    ? [h('div', { class: 'big n' }, moneyEl(money(Math.abs(left), { noCur: true })), h('small', { text: '₴' })),
      h('div', { class: 'day', text: left >= 0 ? 'лишилось за планом · ≈ ' + money(left / daysLeft) + ' на день' : 'понад план місяця' })]
    : [h('div', { class: 'big n', text: '—' }), h('div', { class: 'day', text: 'План витрат на цей місяць не задано' })];
  const overLvl = over > plan * 0.01 ? 'bad' : 'good';
  hero.append(h('div', { class: 'in' }, head, ...big),
    h('div', { class: 'bd' + (plan > 0 ? '' : ' np') },
      plan > 0 ? paceChart({ dim, day, plan, line, fc, prev: prevRaw, prevName: MONTHS[pm.m - 1] }) : null,
      plan > 0 ? h('div', { class: 'pace' },
        h('span', { class: 'pill' }, h('i', { class: 'dot ' + lvl }), 'витрачено ' + Math.round(used * 100) + '% · минуло ' + Math.round(timeShare * 100) + '%'),
        h('span', { class: 'pill' }, h('i', { class: 'dot ' + overLvl }), overLvl === 'bad' ? 'прогноз +' + money(over, { k: true }) + ' понад план' : over < -plan * 0.01 ? 'запас до плану ' + money(-over) : 'прогноз у межах плану')) : null,
      h('div', { class: 'bal' },
        h('div', {}, h('small', { text: 'Гроші зараз' }), h('b', {}, moneyEl(isNum(b.now) ? money(b.now) : '—'))),
        h('div', {}, h('small', { text: 'На кінець місяця' }), h('b', {}, moneyEl(isNum(b.end) ? '≈ ' + money(b.end) : '—'))))));
  hero.addEventListener('click', e => { if (!e.target.closest('.money.peek')) explainBudget(cur, { plan, fact, fc, left, daysLeft, b }); });
  return hero;
}
const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

/** Шкіра з заставки, що «розчиняється» в картку. Шов малюється під фактичну ширину. */
function leatherTop() {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'stitch'); svg.setAttribute('aria-hidden', 'true');
  const box = h('div', { class: 'lth', 'aria-hidden': 'true' }, svg);
  const draw = () => {
    const w = box.clientWidth, ht = box.clientHeight; if (!w) return;
    const d = `M12 ${ht - 30} V30 Q12 12 30 12 H${w - 30} Q${w - 12} 12 ${w - 12} 30 V${ht - 30}`;
    svg.setAttribute('viewBox', `0 0 ${w} ${ht}`);
    svg.innerHTML = `<path d="${d}" class="st0" transform="translate(0 .8)"/><path d="${d}" class="st1"/>`;
  };
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(box); else requestAnimationFrame(draw);
  return box;
}

/** Ширина тексту в одиницях графіка — справжнім шрифтом пристрою. */
const textW = (() => {
  let c = null, f = '';
  return (t, size, weight = 700) => {
    if (!c) { c = document.createElement('canvas').getContext('2d'); f = getComputedStyle(document.documentElement).getPropertyValue('--sans').trim() || 'sans-serif'; }
    c.font = weight + ' ' + size + 'px ' + f;
    return c.measureText(t).width;
  };
})();

/** Графік темпу: без сітки й шкали — план, факт і прогноз підписані числами. Числа не перекриваються за побудовою: план — на своїй лінії,
 *  прогноз — праворуч від своєї точки, факт — у найвільнішому місці біля точки. Прогноз червоний лише понад план. «Око» ховає всі суми. */
function paceChart(o) {
  const hid = !!S.prefs.hide, NL = v => NF0.format(Math.round(v)), fact = o.line[o.day - 1] || 0;
  const factT = NL(fact), fcT = NL(o.fc), planT = 'план' + (hid ? '' : ' ' + NL(o.plan));
  // Останній день, прогноз збігся з фактом — друге таке саме число не потрібне.
  const showFc = o.day < o.dim || Math.abs(o.fc - fact) >= o.plan * 0.01;
  const W = 340, H = 150, L = 4, R = showFc ? (hid ? 12 : textW(fcT, 12) + 14) : 8, T = 18, B = 22, iw = W - L - R, ih = H - T - B;
  const max = Math.max(o.plan, o.fc, fact, o.prev[o.prev.length - 1] || 0) || 1, over = o.fc > o.plan * 1.01;
  const X = d => L + d / o.dim * iw, Y = v => T + ih - v / max * ih, f1 = v => v.toFixed(1);
  const xd = X(o.day), yd = Y(fact), xe = X(o.dim), ye = Y(o.fc), yp = Y(o.plan), y0 = Y(0);
  const act = [0].concat(o.line).map((v, i) => [X(i), Y(v)]), prev = o.prev.map((v, i) => [X(Math.min(o.dim, i + 1)), Y(v)]);
  const ideal = [[X(0), y0], [xe, yp]], planL = [[L, yp], [xe, yp]], fcL = [[xd, yd], [xe, ye]];
  const path = a => a.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join(' ');
  let g = '<defs><linearGradient id="pcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></linearGradient></defs>';
  g += `<line x1="${L}" x2="${f1(xe)}" y1="${f1(y0)}" y2="${f1(y0)}" class="gr"/>`;
  if (prev.length) g += `<path d="${path(prev)}" class="pv"/>`;
  g += `<path d="${path(ideal)}" class="id"/><path d="${path(planL)}" class="pl"/><path d="${path(act)} L${f1(xd)} ${f1(y0)} Z" class="ar"/>`;
  if (showFc) g += `<path d="${path(fcL)}" class="fc"/>`;
  g += `<path d="${path(act)}" class="ac"/><line x1="${f1(xd)}" x2="${f1(xd)}" y1="${f1(yd)}" y2="${f1(y0)}" class="gr"/>`;
  if (showFc) g += `<circle cx="${f1(xe)}" cy="${f1(ye)}" r="4" class="fd"/>` + (hid ? '' : `<text x="${W - 2}" y="${f1(ye + 4.3)}" class="lb f e">${fcT}</text>`);
  g += `<circle cx="${f1(xd)}" cy="${f1(yd)}" r="5.5" class="dt"/><text x="${L + 2}" y="${f1(yp - 6)}" class="lb pl">${planT}</text>`;
  if (!hid) {
    // Місця для факту: ліворуч над точкою, праворуч під нею, ліворуч під нею. Ціна — що число перекриє; рівні — з боку, де немає пунктиру.
    const fw = textW(factT, 12), pw = textW(planT, 11.5, 600), xa = Math.max(xd - 3, L + fw), rise = xe > xd ? Math.max(0, yd - ye) / (xe - xd) : 0;
    const at = (line, x) => { const i = line.findIndex((q, k) => k && q[0] >= x && line[k - 1][0] <= x); if (i < 0) return null; const [p, q] = [line[i - 1], line[i]]; return q[0] === p[0] ? q[1] : p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); };
    const hits = (line, x1, y) => { for (let x = x1 - fw; x <= x1; x += 3) { const v = at(line, x); if (v !== null && v > y - 11 && v < y + 2) return true; } return false; };
    const cost = ([x1, y]) => (x1 > xe + 2 || y > y0 - 4 || (x1 - fw < L + pw + 16 && Math.abs(y - (yp - 6)) < 15) ? 100 : 0) +
      (hits(act, x1, y) ? 8 : 0) + (hits(planL, x1, y) ? 5 : 0) + (showFc && hits(fcL, x1, y) ? 4 : 0) + (hits(ideal, x1, y) ? 3 : 0) + (prev.length && hits(prev, x1, y) ? 1 : 0);
    const spots = [[xa, yd - 11 - Math.max(0, xa - xd) * rise], [xd + 10 + fw, yd + 13], [xd - 9, yd + 17]];
    if (fact < o.plan * o.day / o.dim) spots.unshift(spots.splice(1, 1)[0]);
    const [fx, fy] = spots.reduce((a, b) => cost(b) < cost(a) ? b : a);
    g += `<text x="${f1(fx)}" y="${f1(fy)}" class="lb v e">${factT}</text>`;
  }
  for (const d of [1, 10, 20, o.dim]) if (Math.abs(d - o.day) > 2) g += `<text x="${f1(X(d))}" y="${H - 5}" class="ax m">${d}</text>`;
  g += `<text x="${f1(xd)}" y="${H - 5}" class="ax m td">${o.day}</text>`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'pacechart' + (over ? ' over' : '')); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = g;
  return h('div', { class: 'pacew' }, svg, h('div', { class: 'leg' },
    h('span', {}, h('i', { class: 'l ac' }), 'витрати'), h('span', {}, h('i', { class: 'l id' }), 'рівномірно'),
    prev.length ? h('span', {}, h('i', { class: 'l pv' }), o.prevName || 'минулий місяць') : null,
    showFc ? h('span', {}, h('i', { class: 'l fc' + (over ? ' over' : '') }), 'прогноз') : null));
}

/** «Ще попереду»: прогноз мінус факт по статтях — з чого складається решта місяця. */
function aheadBox(o) {
  const rest = o.fc - o.fact;
  const top = table(S.snap.month).filter(r => r['Вид'] === 'Стаття' && r['Тип'] === 'Витрата')
    .map(r => ({ t: r['Стаття'], v: num(r['Прогноз']) - num(r['Факт']) })).filter(x => x.v >= 1).sort((a, b) => b.v - a.v).slice(0, 4);
  if (rest < 1 || !top.length) return null;
  const other = rest - top.reduce((s, x) => s + x.v, 0), mx = Math.max(other, top[0].v);
  const row = (t, v, cls) => { const bar = h('b'); bar.style.width = (v / mx * 100).toFixed(1) + '%'; return h('div', { class: 'ahead' + cls }, h('span', { text: t }), h('i', { 'aria-hidden': 'true' }, bar), h('em', { text: money(v) })); };
  return h('div', { class: 'card2 aheadbox' }, h('div', { class: 'ah' }, h('span', { text: 'Ще попереду' }), h('b', { text: money(rest) })),
    ...top.map(x => row(x.t, x.v, '')), other >= 1 ? row('Решта статей', other, ' mut') : null);
}
function explainBudget(cur, o) {
  sheet(box => box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Бюджет місяця' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' }, aheadBox(o), h('div', { class: 'card2 list' },
      kvRow('План витрат (з резервом)', money(o.plan)), kvRow('Витрачено', money(o.fact)), kvRow('Лишилось за планом', money(o.left), o.left < 0 ? 'bad' : ''),
      kvRow('На день до кінця місяця', money(Math.max(0, o.left) / o.daysLeft)), kvRow('Прогноз витрат', money(o.fc), o.fc > o.plan ? 'bad' : 'good'),
      kvRow('Гроші зараз', isNum(o.b.now) ? money(o.b.now) : '—'), kvRow('Гроші на кінець, прогноз', isNum(o.b.end) ? money(o.b.end) : '—', num(o.b.end) < 0 ? 'bad' : ''),
      kvRow('Гроші на початок', isNum(o.b.start) ? money(o.b.start) : 'історія ще збирається')),
      h('p', { class: 'muted small', text: 'Лінія — твої витрати від 1-го числа; пунктир — рівномірний темп до плану; від сьогодні — прогноз: рахунки (комуналка, гараж, зв’язок) — план, доки не оплачено; щоденні статті — факт плюс решта місяця як суміш плану й поточного темпу (темпу довіряємо більше ближче до кінця місяця); решта — план; резерв — те, що вже з’їли перевитрати, плюс залишок резерву на дні, що лишились. Гроші — поточні рахунки й готівка; на кінець = зараз + ще очікувані доходи − ще очікувані витрати. Накопичення сюди не входять.' }))),
  { label: 'Бюджет місяця' });
}
function kvRow(k, v, cls) { return h('div', { class: 'kv' }, h('span', { text: k }), h('span', { class: cls || '', text: v })); }

/* ---------- Розшифровки «Рік і капітал» ---------- */
function drillFunds() {
  const n = NOW(), all = T('accounts').filter(a => a['Ключ']), acc = all.filter(a => num(a['Екв. UAH']) !== 0), empty = all.filter(a => !acc.includes(a));
  const rowOf = (a, sub) => h('button', { class: 'row tight' + (isPending('acct:' + a['Ключ']) ? ' pending' : ''), onclick: () => openAcctType(a) },
    h('span', { class: 't' }, h('b', { text: a['Назва'] || a['Ключ'] }), h('small', { text: sub || [a['Вид'], a['Валюта'] !== 'UAH' ? NF2.format(num(a['Залишок'])) + ' ' + a['Валюта'] : '', a['Стан']].filter(Boolean).join(' · ') })),
    h('span', { class: 'r' }, moneyEl(money(a['Екв. UAH']))), icon('chev', 14));
  const groups = new Map();
  for (const a of acc) { const g = a['Призначення'] || 'Інше'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(a); }
  const order = ['Оперативні кошти', 'Поточні заощадження', 'Довгострокові заощадження'];
  const keys = [...groups.keys()].sort((a, b) => (order.indexOf(a) + 9) % 12 - (order.indexOf(b) + 9) % 12);
  sheet(box => {
    box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Власні кошти' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    const body = h('div', { class: 'sbody' }, h('div', { class: 'opbig small' }, moneyEl(money((n.funds || {}).v)), h('small', { text: (n.funds || {}).t || '' })));
    for (const g of keys) {
      const list = groups.get(g).sort((a, b) => num(b['Екв. UAH']) - num(a['Екв. UAH'])), sum = list.reduce((s, a) => s + num(a['Екв. UAH']), 0);
      body.append(h('div', { class: 'sec' }, h('h3', { text: g }), h('b', { class: 'small' }, moneyEl(money(sum)))),
        h('div', { class: 'card2 list' }, list.map(a => rowOf(a))));
    }
    if (empty.length) {
      const btn = h('button', { class: 'chip link', onclick: () => btn.replaceWith(h('div', { class: 'sec' }, h('h3', { text: 'Порожні рахунки' })), h('div', { class: 'card2 list' }, empty.map(a => rowOf(a, a['Призначення'] || 'тип не вказано')))) }, 'Порожні рахунки · ' + empty.length);
      body.append(btn);
    }
    body.append(h('p', { class: 'muted small', text: 'Торкнись рахунку, щоб змінити його тип. Валютні рахунки — за курсом НБУ на сьогодні, кредитний ліміт не враховано.' }));
    box.append(body);
  }, { full: true, label: 'Власні кошти' });
}

function barsSvg(vals, opts) {
  const NS = 'http://www.w3.org/2000/svg', W = 320, H = 120, n = vals.length, svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (H + 18)); svg.setAttribute('class', 'bars2');
  const max = Math.max(1, ...vals.map(v => Math.abs(v.v)), ...(opts.line || []).map(Math.abs)), min = Math.min(0, ...vals.map(v => v.v));
  const span = max - min, Y = v => H - (v - min) / span * H, bw = W / n;
  vals.forEach((v, i) => {
    const r = document.createElementNS(NS, 'rect'), y0 = Y(Math.max(0, v.v)), y1 = Y(Math.min(0, v.v));
    r.setAttribute('x', (i * bw + bw * 0.18).toFixed(1)); r.setAttribute('width', (bw * 0.64).toFixed(1));
    r.setAttribute('y', y0.toFixed(1)); r.setAttribute('height', Math.max(1, y1 - y0).toFixed(1)); r.setAttribute('rx', '3');
    r.setAttribute('class', 'b ' + (v.cls || ''));
    svg.append(r);
    const t = document.createElementNS(NS, 'text'); t.setAttribute('x', (i * bw + bw / 2).toFixed(1)); t.setAttribute('y', String(H + 14)); t.textContent = v.label;
    svg.append(t);
  });
  if (opts.line) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', opts.line.map((v, i) => (i ? 'L' : 'M') + (i * bw + bw / 2).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ')); p.setAttribute('class', 'ln');
    svg.append(p);
  }
  if (min < 0) { const z = document.createElementNS(NS, 'path'); z.setAttribute('d', 'M0 ' + Y(0).toFixed(1) + ' H' + W); z.setAttribute('class', 'zero'); svg.append(z); }
  return svg;
}
const monShort = ym => new Date(ym + '-15').toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '');

function drillRate() {
  const n = NOW(), s = (S.snap.series || {}).months || [], tgt = num((n.rate_target || {}).v);
  const closed = s.filter(x => !x.open).slice(-12);
  sheet(box => {
    box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Норма заощадження' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    const body = h('div', { class: 'sbody' }, h('div', { class: 'opbig small' }, h('b', { class: 'n', text: pct((n.rate || {}).v) }), h('small', { text: (n.rate || {}).t || '' })));
    if (closed.length) {
      body.append(h('div', { class: 'lbl', text: 'ЗАОЩАДЖЕНО ЗА МІСЯЦЬ, ₴' }),
        h('div', { class: 'card2 chartbox' }, barsSvg(closed.map(x => { const sv = x.inc - x.exp, r = x.inc > 0 ? sv / x.inc : null;
          return { v: sv, label: monShort(x.ym), cls: sv < 0 ? 'bad' : r !== null && r >= tgt ? 'good' : 'warn' }; }), {})),
        h('div', { class: 'card2 list' }, closed.slice().reverse().map(x => { const sv = x.inc - x.exp, r = x.inc > 0 ? sv / x.inc : null;
          return h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: cap(new Date(x.ym + '-15').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })) }),
            h('small', { text: 'доходи ' + money(x.inc) + ' · витрати ' + money(x.exp) })), h('span', { class: 'r ' + (sv < 0 ? 'bad' : r >= tgt ? 'good' : 'warn') },
            moneyEl(money(sv, { sign: true })), h('small', { text: r === null ? '—' : Math.round(r * 100) + '%' }))); })));
    }
    body.append(h('p', { class: 'muted small', text: 'Заощаджено = доходи − витрати місяця за журналом. Зелений — норма не нижча за ціль ' + Math.round(tgt * 100) + '%, жовтий — нижча, червоний — витрати більші за доходи.' }));
    box.append(body);
  }, { full: true, label: 'Норма заощадження' });
}

function drillWage() {
  const n = NOW(), w = ((S.snap.series || {}).wage || []).slice(-12);
  sheet(box => {
    box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Реальна ЗП' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    const body = h('div', { class: 'sbody' }, h('div', { class: 'opbig small' }, moneyEl(money((n.wage || {}).v)), h('small', { text: (n.wage || {}).t || '' })));
    if (w.length) {
      body.append(h('div', { class: 'lbl', text: 'У ЦІНАХ СІЧНЯ 2026 · ЛІНІЯ — НОМІНАЛ' }),
        h('div', { class: 'card2 chartbox' }, barsSvg(w.map(x => ({ v: x.real, label: monShort(x.ym), cls: 'good' })), { line: w.map(x => x.nominal) })),
        h('div', { class: 'card2 list' }, w.slice().reverse().map(x => h('div', { class: 'row tight' },
          h('span', { class: 't' }, h('b', { text: cap(new Date(x.ym + '-15').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })) }), h('small', { text: 'номінал ' + money(x.nominal) })),
          h('span', { class: 'r' }, moneyEl(money(x.real)))))));
    } else body.append(h('p', { class: 'muted', text: 'Динаміка з’явиться після оновлення скрипта в таблиці.' }));
    body.append(h('p', { class: 'muted small', text: EXPLAIN.wage[2] }));
    box.append(body);
  }, { full: true, label: 'Реальна ЗП' });
}

/* ---------- Свайп униз: синхронізація ---------- */
function attachPull() {
  if (S.pullOn) return; S.pullOn = true;
  let y0 = null, dy = 0, ind = null;
  const reset = () => { y0 = null; dy = 0; if (ind && !S.syncing) { ind.remove(); ind = null; } };
  window.addEventListener('touchstart', e => {
    if (!S.hk || window.scrollY > 0 || $('.sheet') || S.syncing || !['home', 'ops', 'plan', 'goals'].includes(S.tab)) return;
    y0 = e.touches[0].clientY;
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) return;
    if (!ind) { ind = h('div', { class: 'ptr' }, h('span', { class: 'spin' }), h('span', { class: 't' })); document.body.append(ind); }
    const k = Math.min(1, dy / 90);
    ind.style.transform = 'translate(-50%,' + (Math.min(dy, 110) * 0.6) + 'px)'; ind.style.opacity = String(k);
    ind.classList.toggle('ready', dy > 90);
    ind.lastChild.textContent = dy > 90 ? 'Відпусти — оновлю з таблиці' : 'Потягни, щоб оновити';
  }, { passive: true });
  window.addEventListener('touchend', () => { if (y0 !== null && dy > 90) pullTable(ind); else reset(); y0 = null; dy = 0; }, { passive: true });
}
/** Свайп униз: лише свіжі дані з таблиці (швидко). Банк — окремою кнопкою в «Більше». */
async function pullTable(ind) {
  if (S.syncing) return;
  S.syncing = true;
  if (ind) { ind.classList.add('busy'); ind.lastChild.textContent = 'Оновлюю з таблиці…'; }
  try {
    await refresh(true);
    toast(S.offline ? 'Немає зв’язку з таблицею.' : 'Дані з таблиці оновлено.');
  } finally {
    S.syncing = false;
    const el = $('.ptr'); if (el) el.remove();
    S.keepScroll = true; render();
  }
}

/** Синхронізація з банком (кнопка в «Більше»): сервер лише ставить цикл у чергу й одразу відповідає. */
async function syncBank() {
  if (S.syncing || (S.sync || {}).run) return explainSync();
  S.syncing = true; S.keepScroll = true; render();
  try {
    const j = await api('sync', { have: S.ver });
    applySnap(j); await persist();
    toast(j.msg || 'Оновлено.', null, null, 6000);
  } catch (e) {
    if (e.code === 'auth') return lockOut('Телефон відключено в таблиці. Підключи його знову.');
    if (e.code === 'net') { toast('Таблиця не відповіла вчасно. Перевіряю, чи йде синхронізація з банком…'); pollSync(); }
    else toast(/Невідома дія/.test(e.message) ? 'Онови Mobile.gs у таблиці, щоб синхронізувати банк.' : e.message);
  } finally {
    S.syncing = false; S.keepScroll = true; render();
  }
}
function bankRow(n) {
  const st = S.sync || {}, run = !!st.run, busy = run || S.syncing, last = (n.sync || {}).t || '—';
  return h('button', { class: 'row' + (busy ? ' syncrow' : ''), onclick: syncBank, 'aria-busy': String(busy) },
    h('span', { class: 'ico' }, busy ? h('span', { class: 'spin', 'aria-hidden': 'true' }) : icon('sync', 18)),
    h('span', { class: 't' }, h('b', { text: run ? 'Синхронізація з банком триває' : S.syncing ? 'Запускаю синхронізацію…' : 'Синхронізувати з банком' }),
      h('small', { class: run ? '' : lvlOf((n.sync || {}).l) === 'bad' ? 'bad' : '', text: run ? syncText(st).replace('синхронізація з банком · ', '') + ' · зазвичай 3–7 хв' : 'востаннє: ' + last })));
}

/* ---------- Грошовий потік: доходи або витрати за 12 місяців ---------- */
function drillFlow(kind) {
  const inc = kind === 'inc', all = (S.snap.series || {}).months || [], list = all.slice(-13);
  const closed = list.filter(x => !x.open), cur = list.find(x => x.open);
  const val = x => inc ? x.inc : x.exp, avg = closed.length ? closed.slice(-12).reduce((s, x) => s + val(x), 0) / Math.min(12, closed.length) : 0;
  const t = totals(table(S.snap.month)), part = inc ? t.inc : t.exp;
  const title = inc ? 'Доходи' : 'Витрати';
  sheet(box => {
    box.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: title + ' · 12 місяців' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    const body = h('div', { class: 'sbody' });
    if (!list.length) { body.append(h('p', { class: 'muted', text: 'Динаміка з’явиться після оновлення скрипта в таблиці.' })); box.append(body); return; }
    body.append(h('div', { class: 'opbig small' }, moneyEl(money(avg)), h('small', { text: 'у середньому за місяць · ' + closed.slice(-12).length + ' завершених міс.' })));
    const bars = list.map(x => ({ v: val(x), label: monShort(x.ym), cls: x.open ? 'open' : val(x) > avg * 1.15 ? (inc ? 'good' : 'warn') : val(x) < avg * 0.85 ? (inc ? 'warn' : 'good') : '' }));
    body.append(h('div', { class: 'lbl', text: (inc ? 'НАДХОДЖЕННЯ' : 'ВИТРАТИ') + ' ЗА МІСЯЦЬ, ₴ · ЛІНІЯ — СЕРЕДНЄ' }),
      h('div', { class: 'card2 chartbox' }, barsSvg(bars, { line: list.map(() => avg) })));
    if (cur) body.append(h('div', { class: 'card2 list' }, h('div', { class: 'row tight' },
      h('span', { class: 't' }, h('b', { text: cap(new Date(cur.ym + '-15').toLocaleDateString('uk-UA', { month: 'long' })) + ' · зараз' }),
        h('small', { text: 'план ' + money(part['План']) + ' · прогноз ' + money(part['Прогноз']) })),
      h('span', { class: 'r' }, moneyEl(money(val(cur)))))));
    body.append(h('div', { class: 'card2 list' }, closed.slice().reverse().map(x => {
      const prev = all.find(z => z.ym === (Number(x.ym.slice(0, 4)) - 1) + x.ym.slice(4)), d = val(x) - avg;
      return h('div', { class: 'row tight' },
        h('span', { class: 't' }, h('b', { text: cap(new Date(x.ym + '-15').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })) }),
          h('small', { text: (Math.abs(d) < 1 ? 'як середнє' : (d > 0 ? '+' : '−') + money(Math.abs(d)) + ' до середнього') + (prev ? ' · торік ' + money(val(prev)) : '') })),
        h('span', { class: 'r' }, moneyEl(money(val(x)))));
    })));
    body.append(h('p', { class: 'muted small', text: (inc ? 'Доходи' : 'Витрати') + ' — сума за журналом операцій (у гривнях), без переказів між своїми рахунками. Поточний місяць — неповний.' }));
    box.append(body);
  }, { full: true, label: title });
}
