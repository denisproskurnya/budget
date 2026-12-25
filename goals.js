/* Бюджет · М4: «Цілі» — три цілі, пов’язані з бюджетом (бюджет місяця, норма заощаджень, подушка),
 * фонд задоволень (лише нараховується таблицею), «скільки відкласти цього місяця» і цілі на покупки.
 * Усе рахує таблиця (Mobile.gs → snapshot.goals); тут — показ і форма покупки.
 */
'use strict';

function G() { return S.snap.goals || { buys: [], fun: { balance: 0, plan: 0, log: [] } }; }
const pctTxt = v => (v === null || v === undefined || !isFinite(v)) ? '—' : Math.round(v * 100) + '%';
const dShort = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' }) : '';
const dLong = iso => iso ? new Date((iso.length === 7 ? iso + '-15' : iso) + 'T12:00:00').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }).replace(' р.', '') : '';
const MON_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const byDate = iso => iso ? 'до ' + (+iso.slice(8, 10) > 1 ? +iso.slice(8, 10) + ' ' : '') + MON_GEN[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4) : '';
const CUR_SIGN = { UAH: '₴', USD: '$', EUR: '€' };
const curMoney = (v, c) => c === 'UAH' || !c ? money(v) : NF0.format(Math.round(v)) + ' ' + CUR_SIGN[c];
const clamp01 = v => Math.min(1, Math.max(0, isFinite(v) ? v : 0));

/* ---------- Кільця: три цілі місяця ---------- */
function ringsData(g) {
  const out = [], L = g.live, N = g.norm, C = g.cushion;
  if (L && L.plan > 0) out.push({ k: 'Бюджет', v: L.forecast <= L.plan ? 1 : L.plan / L.forecast, txt: money(L.econ, { sign: true, k: true }), color: L.econ >= 0 ? 'var(--sage)' : 'var(--clay)' });
  if (N) {
    const v = N.eligible ? (N.trajNow > 0 ? N.saved / N.trajNow : 0) : (N.rate !== null ? N.rate / N.target : 0);
    out.push({ k: 'Норма', v, txt: pctTxt(N.rate) + ' з ' + pctTxt(N.target), color: 'var(--sand)' });
  }
  if (C) out.push({ k: 'Подушка', v: C.target ? C.months / C.target : 0, txt: NF1.format(C.months) + ' з ' + C.target + ' міс.', color: 'var(--ink2)' });
  return out;
}
function ringsSvg(list) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'rings'); svg.setAttribute('aria-hidden', 'true');
  list.forEach((r, i) => {
    const rad = 52 - i * 15, c = 2 * Math.PI * rad;
    for (const [cls, len] of [['bg', c], ['fg', clamp01(r.v) * c]]) {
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
  const g = G();
  scr.append(topBar(), h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Цілі' }), infoBtn('Як рахуються цілі', goalsInfo(g)),
    h('button', { class: 'pchip', onclick: () => openGoalForm() }, icon('plus', 16), 'Покупка')));
  if (g.err) { scr.append(alertEl('bad', 'Цілі не прочитано: ' + g.err)); return scr; }
  if (g.v !== 2) { scr.append(alertEl('warn', 'Таблиця ще на старій версії цілей. Онови скрипт (Mobile.gs М4.0).')); return scr; }
  const rings = ringsData(g);
  if (rings.length) scr.append(h('section', { class: 'card ringcard' }, ringsSvg(rings),
    h('div', { class: 'rleg' }, h('div', { class: 'cap', text: cap(new Date().toLocaleDateString('uk-UA', { month: 'long' })) }),
      rings.map(r => { const d = h('span', { class: 'dot' }); d.style.background = r.color; return h('div', { class: 'ri' }, d, h('span', { class: 'k', text: r.k }), h('b', { text: r.txt })); }))));
  if (g.rec) scr.append(recCard(g.rec));
  scr.append(fundCard(g));
  scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Три цілі' })));
  if (g.live) scr.append(budgetCard(g));
  if (g.norm) scr.append(normCard(g.norm, g.cfg));
  if (g.cushion) scr.append(cushionCard(g.cushion));
  scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Покупки' }), h('small', { class: 'muted', text: g.fundPool ? 'понад подушку ' + money(g.fundPool) : 'після подушки' })));
  const act = (g.buys || []).filter(b => b.status === 'Активна'), done = (g.buys || []).filter(b => b.status === 'Куплено');
  if (!act.length) scr.append(h('button', { class: 'card goal empty', onclick: () => openGoalForm() }, h('span', { class: 'ico sand' }, icon('target', 18)),
    h('span', { class: 't' }, h('b', { text: 'На що відкладаєш?' }), h('small', { text: 'Рюкзак, відпустка, техніка — сума, валюта й дата. Гроші лежать на поточних заощадженнях понад подушку й рахуються як заощадження.' }))));
  act.forEach((b, i) => scr.append(buyCard(b, i ? 0 : g.streak)));
  if (done.length) scr.append(h('button', { class: 'card goal bought', onclick: () => openBought(done) }, h('span', { class: 'ico' }, icon('check', 18)),
    h('span', { class: 't' }, h('b', { text: 'Куплено · ' + done.length }), h('small', { text: done.slice(0, 3).map(b => b.name).join(', ') })), icon('chev', 16, 'chev')));
  return scr;
}

/* «Скільки відкласти цього місяця» */
const fxTxt = v => NF2.format(v).replace(/,?0+$/, m => (m.startsWith(',') ? '' : m));
function recLine(x) {
  const sub = [x.why];
  if (x.cur !== 'UAH' && (x.own > 0 || x.buy > 0)) {
    if (x.own > 0) sub.push('з поточних ' + curMoney(x.own, x.cur));
    if (x.buy > 0) sub.push('купити ' + curMoney(x.buy, x.cur) + ' за ' + fxTxt(x.rate) + ' (' + (x.src || 'НБУ') + ')');
  }
  return h('div', { class: 'rl' }, h('span', { class: 't' }, h('b', { text: x.to || 'рахунок заощаджень' }), h('small', { text: sub.join(' · ') })),
    h('b', { class: 'r' }, moneyEl(curMoney(x.amt, x.cur))));
}
function recCard(r) {
  const card = h('section', { class: 'card rec' }), C = G().cushion || {}, fp = r.floorParts || {};
  const keepTxt = 'На картці лишається ' + money(r.floor) + ': мінімум ' + money(fp.min || 0) + (fp.fun ? ' + фонд задоволень ' + money(fp.fun) : '') + (fp.econ ? ' + економія у фонд і резерв ' + money(fp.econ) : '') + '.';
  if (!(r.left > 0)) {
    const doneAll = r.want > 0 && r.done >= r.want;
    card.append(h('div', { class: 'rh' }, h('span', { class: 'ico ' + (doneAll ? 'good' : 'warn') }, icon(doneAll ? 'check' : 'shield', 18)), h('div', {},
      h('b', { text: doneAll ? 'Цього місяця вже відкладено ' + money(r.done) : 'Відкладати цього місяця нема з чого' }),
      h('small', { class: 'muted', text: doneAll ? 'План заощаджень місяця виконано.' : 'Оперативні кошти на кінець місяця за прогнозом: ' + (isNum(r.balEnd) ? money(r.balEnd) : 'мало') + '. ' + keepTxt }))),
      h('button', { class: 'act', onclick: () => explainRec(r) }, 'Як порахували', icon('chev', 14)));
    return card;
  }
  card.append(h('div', { class: 'cap', text: r.waitPayday ? 'ПІСЛЯ ЗАРПЛАТИ ' + r.payday + '-ГО ВІДКЛАДИ' : 'ВІДКЛАДИ ЦЬОГО МІСЯЦЯ' }),
    h('div', { class: 'fsum' }, moneyEl(money(r.left))),
    h('div', { class: 'rlines' }, r.lines.map(recLine)),
    h('p', { class: 'muted small rhint', text: (r.gap > 0 ? 'Спершу подушка: ' + NF1.format(C.months || 0) + ' з ' + (C.target || 3) + ' міс. ' : '') + keepTxt + (r.keep > 0 ? ' Понад це ще ' + money(r.keep) + ' — можеш відкласти більше.' : '') }),
    ...(r.hint ? [h('p', { class: 'muted small rhint', text: r.hint })] : []),
    h('button', { class: 'act', onclick: () => explainRec(r) }, 'Як порахували', icon('chev', 14)));
  return card;
}
function explainRec(r) {
  const fp = r.floorParts || {}, row = (k, v) => h('div', { class: 'row tight' }, h('span', { class: 't', text: k }), h('span', { class: 'r' }, moneyEl(v)));
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Куди відкласти' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' },
      row('Норма від прогнозу доходу', money(r.base)), r.extra ? row('З підсумків цілей (економія, штрафи)', '+' + money(r.extra)) : null,
      r.done ? row('Уже переказано цього місяця', '−' + money(r.done)) : null,
      r.gap ? row('Бракує до подушки', money(r.gap)) : null,
      isNum(r.balEnd) ? row('Оперативні на кінець місяця (прогноз)', money(r.balEnd)) : null,
      row('Лишити на картці: мінімум', money(fp.min || 0)), fp.fun ? row('… фонд задоволень', money(fp.fun)) : null, fp.econ ? row('… економія у фонд і резерв', money(fp.econ)) : null,
      row('Можна перекласти', money(r.cap)), row('Переказати', money(r.left))),
    h('p', { class: 'muted small', text: 'Відкладаємо з оперативних коштів (картка й готівка) те, що за прогнозом лишиться на кінець місяця понад залишок на картці. Сума — не менше норми; поки подушка неповна — стільки, скільки бракує. Черга: подушка (1 міс. у гривні, решта в доларі) → покупки з датою (щомісячний внесок) → покупки без дати → на довгострокові: гривня ' + pctTxt(r.uahShare) + ', долар — решта. Валюту спершу бери ту, що вже є на оперативних; решту — купити за курсом продажу ' + ((r.fx || {}).src || 'НБУ') + '.' }))),
  { label: 'Куди відкласти' });
}

/* Фонд задоволень — лише показ */
function fundCard(g) {
  const f = g.fun || {}, recent = (f.log || []).filter(x => x.kind === 'Фонд +' || x.kind === 'Фонд −').slice(0, 3);
  const left = Math.max(0, (f.plan || 0) - (f.spent || 0));
  return h('section', { class: 'card fund' },
    h('div', { class: 'fh' }, h('span', { class: 'ico sand' }, icon('gift', 20)), h('div', { class: 'fx' }, h('div', { class: 'cap', text: 'ФОНД ЗАДОВОЛЕНЬ' }),
      h('div', { class: 'fsum' }, moneyEl(money(f.balance || 0), f.balance < 0 ? 'bad' : '')),
      h('small', { class: 'muted', text: f.plan > 0 ? 'план статті цього місяця ' + money(f.plan) + (f.spent ? ' · витрачено ' + money(f.spent) + ' · лишилось ' + money(left) : '') : 'нараховується за дотримання бюджету й норми' }))),
    recent.length ? h('div', { class: 'flog' }, recent.map(x => h('div', { class: 'fl' }, h('span', { class: 't', text: x.note }),
      h('b', { class: x.kind === 'Фонд +' ? 'good' : '' }, moneyEl((x.kind === 'Фонд +' ? '+' : '−') + money(x.sum)))))) : null,
    h('button', { class: 'btn soft fmove', onclick: () => openFundMove(g) }, icon('gift', 18), 'Оплатити витрати з фонду'),
    h('div', { class: 'fbtn' },
      h('button', { class: 'btn soft', onclick: () => explainFund(g) }, 'Як нараховується'),
      (f.log || []).length ? h('button', { class: 'btn soft', onclick: () => openFundLog(f) }, 'Історія') : null));
}
function explainFund(g) {
  const c = g.cfg || {};
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Фонд задоволень' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' },
      h('p', { text: 'Гроші, які можна чесно витратити на себе. Витрачай їх із категорією «Фонд задоволень»: таблиця ставить план цієї статті рівним залишку фонду, тож бюджет місяця вони не псують. Невитрачене переходить на наступний місяць.' }),
      h('div', { class: 'card2 list' },
        h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: 'Бюджет місяця дотримано' }), h('small', { text: 'економія ділиться: ' + pctTxt(c.fun) + ' у фонд, ' + pctTxt(c.save) + ' — відкласти, ' + pctTxt(c.carry) + ' — у резерв наступного місяця' }))),
        h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: 'Перевитрата' }), h('small', { text: 'спершу її покриває перехідний залишок; понад допуск ' + pctTxt(c.tol) + ' — ' + pctTxt(c.pen) + ' перевитрати з фонду в заощадження' }))),
        h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: 'Норма за квартал' }), h('small', { text: 'не нижче траєкторії — ' + pctTxt(c.qReward) + ' заощадженого за квартал + ' + pctTxt(c.qBonus) + ' нового перевиконання; нижче — ' + pctTxt(c.qPen) + ' фонду в заощадження' }))),
        h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: 'Покупка дешевше' }), h('small', { text: 'половина різниці між ціллю і ціною — у фонд' })))),
      h('p', { class: 'muted small', text: 'Вручну фонд не змінюється — так чесніше. Перевитрата самої статті «Фонд задоволень» понад залишок рахується як звичайна перевитрата бюджету.' }))),
  { full: true, label: 'Фонд задоволень' });
}
function openFundLog(f) {
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Історія цілей' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' })),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' }, (f.log || []).map(x => {
      const sign = x.kind === 'Фонд +' ? '+' : x.kind === 'Фонд −' ? '−' : '', cls = x.kind === 'Фонд +' ? 'good' : x.kind === 'Фонд −' ? 'bad' : 'muted';
      return h('div', { class: 'row tight' }, h('span', { class: 't' }, h('b', { text: x.note }), h('small', { text: dShort(x.d) + ' · ' + (x.kind === 'Відкласти' ? 'відкласти' : x.kind === 'Перехідний' ? 'у резерв' : 'фонд') })),
        h('span', { class: 'r ' + cls }, moneyEl(sign + money(x.sum))));
    })))),
  { full: true, label: 'Історія цілей' });
}

/* 1) Бюджет місяця */
function budgetCard(g) {
  const L = g.live, c = g.cfg || {}, last = g.closing;
  const bar = h('div', { class: 'gbar' }, h('i'), h('em'));
  bar.firstChild.style.width = (clamp01(L.forecast / Math.max(L.plan, L.forecast)) * 100).toFixed(1) + '%';
  bar.lastChild.style.left = (clamp01(L.plan / Math.max(L.plan, L.forecast)) * 100).toFixed(1) + '%';
  if (L.econ < 0) bar.firstChild.style.background = 'var(--clay)'; else bar.firstChild.style.background = 'var(--sage)';
  const res = L.econ >= 0
    ? 'Якщо так і буде: +' + money(L.fun) + ' у фонд, ' + money(L.save) + ' відкласти, решта — у резерв наступного місяця.' +
      (isNum(L.saveCash) && L.saveCash < L.save ? ' Але живими грошима відкласти вийде лише ' + money(L.saveCash) + ': оперативних на кінець місяця за прогнозом ' + money(L.balEnd) + ' при «підлозі» ' + money(L.floor) + '.' : '')
    : (L.pen > 0 ? 'Перевитрата понад допуск: ≈ ' + money(L.pen) + ' піде з фонду в заощадження.' : 'Перевитрату покриє ' + (L.carryIn > 0 ? 'перехідний залишок і ' : '') + 'допуск ' + money(L.tol) + ' — без штрафу.');
  return h('section', { class: 'card goal' },
    h('div', { class: 'gh' }, h('span', { class: 'ico ' + (L.econ >= 0 ? 'good' : 'clay') }, icon('scale', 16)), h('b', { text: 'Бюджет місяця' }),
      h('span', { class: 'mtag ' + (L.econ >= 0 ? 'good' : L.pen > 0 ? 'bad' : 'warn'), text: L.econ >= 0 ? 'у межах' : 'понад план' })),
    h('div', { class: 'gnum' }, moneyEl(money(L.econ, { sign: true })), h('span', { class: 'muted', text: ' очікувана економія' })),
    bar, h('small', { class: 'muted', text: 'прогноз ' + money(L.forecast) + ' з плану ' + money(L.plan) + (L.carryIn ? ' · перехідний залишок ' + money(L.carryIn) : '') }),
    h('p', { class: 'gsub', text: res }),
    last && !last.skip ? h('small', { class: 'muted gl', text: cap(dLong(last.ym)) + ': ' + (last.econ >= 0 ? 'економія ' + money(last.econ) + ' → +' + money(last.fun || 0) + ' у фонд' : 'перевитрата ' + money(-last.econ) + (last.pen ? ' → −' + money(last.pen) + ' з фонду' : '')) }) : null);
}

/* 2) Норма заощаджень */
function normCard(N, c) {
  const sub = [];
  let body;
  if (N.eligible) {
    const max = Math.max(N.goal, N.saved, N.trajQ) || 1, bar = h('div', { class: 'gbar' }, h('i'), h('em'));
    bar.firstChild.style.width = (clamp01(N.saved / max) * 100).toFixed(1) + '%';
    bar.lastChild.style.left = (clamp01(N.trajNow / max) * 100).toFixed(1) + '%';
    const ahead = N.saved - N.trajNow;
    body = [h('div', { class: 'gnum' }, moneyEl(money(N.saved)), h('span', { class: 'muted' }, ' з ', moneyEl(money(N.goal)), ' за рік')), bar,
      h('small', { class: 'muted', text: (ahead >= 0 ? 'випереджаєш траєкторію на ' : 'відстаєш від траєкторії на ') + money(Math.abs(ahead)) + ' · перевірка ' + dShort(N.checkDate) })];
    if (N.used > 0) sub.push(h('div', { class: 'fl' }, h('span', { class: 't', text: 'Використано на покупки з накопиченого' }), h('b', {}, moneyEl('−' + money(N.used)))),
      h('div', { class: 'fl' }, h('span', { class: 't', text: 'Приріст капіталу' }), h('b', {}, moneyEl(money(N.capital)))));
    (N.checks || []).forEach(q => sub.push(h('div', { class: 'fl' }, h('span', { class: 't', text: (q.q === 4 ? 'Рік' : q.q + ' квартал') + ': ' + money(q.saved, { k: true }) + ' при ' + money(q.traj, { k: true }) }),
      h('b', { class: q.reward ? 'good' : '' }, moneyEl(q.reward ? '+' + money(q.reward) : q.pen ? '−' + money(q.pen) : '—')))));
  } else {
    body = [h('div', { class: 'gnum' }, moneyEl(pctTxt(N.rate)), h('span', { class: 'muted', text: ' за ' + N.y + ' рік при цілі ' + pctTxt(N.target) })),
      h('small', { class: 'muted', text: 'Квартальні перевірки — з ' + N.firstYear + ' року: перша 1 квітня. Траєкторія враховує сезонність плану: місяці з більшим запланованим профіцитом важать більше.' })];
  }
  return h('section', { class: 'card goal' },
    h('div', { class: 'gh' }, h('span', { class: 'ico sand' }, icon('leaf', 16)), h('b', { text: 'Норма заощаджень ' + pctTxt(N.target) }),
      N.eligible ? h('span', { class: 'mtag ' + (N.saved >= N.trajNow ? 'good' : 'warn'), text: N.saved >= N.trajNow ? 'у графіку' : 'відстаєш' }) : null),
    ...body, sub.length ? h('div', { class: 'flog' }, sub) : null);
}

/* 3) Подушка — поточні заощадження в місяцях базових витрат: 1 міс. у гривні, решта у валюті */
function cushionCard(C) {
  const max = Math.max(C.target, C.months) || 1, bar = h('div', { class: 'gbar' }, h('i'), h('em'));
  bar.firstChild.style.width = (clamp01(C.months / max) * 100).toFixed(1) + '%';
  bar.firstChild.style.background = C.months >= C.target ? 'var(--sage)' : C.months < C.critical ? 'var(--clay)' : 'var(--sand)';
  bar.lastChild.style.left = (clamp01(C.target / max) * 100).toFixed(1) + '%';
  const ok = C.months >= C.target, low = C.months < C.critical, u = C.uah || {}, x = C.fx || {};
  const kv = (k, v) => h('div', { class: 'fl' }, h('span', { class: 't', text: k }), h('b', {}, moneyEl(v)));
  return h('section', { class: 'card goal' },
    h('div', { class: 'gh' }, h('span', { class: 'ico' }, icon('shield', 16)), h('b', { text: 'Подушка безпеки' }),
      h('span', { class: 'mtag ' + (ok ? 'good' : low ? 'bad' : 'warn'), text: ok ? 'в нормі' : low ? 'менше місяця' : 'добудовуємо' })),
    h('div', { class: 'gnum' }, h('span', { text: NF1.format(C.months) + ' міс.' }), h('span', { class: 'muted', text: ' з ' + C.target + ' · поточні заощадження' })), bar,
    h('small', { class: 'muted' }, moneyEl(money(C.current)), ' з ', moneyEl(money(C.targetUah || 0)), ' · місяць — ', moneyEl(money(C.base)), ' базових витрат'),
    C.v === 3 ? h('div', { class: 'flog' },
      kv('У гривні (1 міс.)', money(u.have || 0) + ' з ' + money(u.target || 0)),
      kv('У валюті', money(x.have || 0) + ' з ' + money(x.target || 0)),
      C.over > 0 ? kv('Понад подушку (покупки)', money(C.over)) : null,
      kv('Довгострокові · друга лінія', money(C.long || 0)), kv('Оперативні (картка й готівка)', money(C.oper || 0))) : null);
}

/* Покупки */
function buyCard(b, streak) {
  const bar = h('div', { class: 'gbar' }, h('i'), h('em'));
  bar.firstChild.style.width = (clamp01(b.pct) * 100).toFixed(1) + '%'; bar.lastChild.hidden = true;
  const tag = b.left <= 0 ? ['вистачає', 'good'] : !b.date ? null : b.feasible ? ['реально', 'good'] : ['не встигаєш', 'warn'];
  const parts = [];
  if (b.left > 0 && b.date) parts.push(byDate(b.date) + ' · ' + money(b.perMonth) + '/міс');
  else if (b.left > 0) parts.push('лишилось ' + money(b.left));
  if (b.left > 0 && b.realYm) parts.push((b.date ? 'реально — ' : 'за планом бюджету — ') + dLong(b.realYm));
  if (b.cur !== 'UAH') parts.push('1 ' + CUR_SIGN[b.cur] + ' = ' + NF2.format(b.rate) + ' ₴');
  const ms = (b.marks || []).filter(m => m < 100).pop();
  return h('button', { class: 'card goal', onclick: () => openGoalForm(b) },
    h('div', { class: 'gh' }, h('b', { text: b.name }), tag ? h('span', { class: 'mtag ' + tag[1], text: tag[0] }) : null),
    h('div', { class: 'gnum' }, moneyEl(curMoney(b.cur === 'UAH' ? b.saved : b.savedCur, b.cur)), h('span', { class: 'muted' }, ' з ', moneyEl(curMoney(b.amount, b.cur))),
      b.cur !== 'UAH' ? h('span', { class: 'muted small', text: ' · ' + money(b.targetUah, { k: true }) }) : null),
    bar, h('small', { class: 'muted', text: parts.join(' · ') }),
    ms || streak > 1 ? h('div', { class: 'reward' }, icon('flame', 14), h('span', { text: [ms ? ms + '% зібрано' : '', streak > 1 ? plural(streak, 'місяць', 'місяці', 'місяців') + ' поспіль із внеском у фонд' : ''].filter(Boolean).join(' · ') })) : null);
}
function openBought(list) {
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Куплено' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' })),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' }, list.map(x => h('button', { class: 'row tight', onclick: () => openGoalForm(x) },
      h('span', { class: 't' }, h('b', { text: x.name }), h('small', { text: [dShort(x.bought), x.early ? 'раніше строку' : '', x.bargain > 0 ? '+' + money(x.bargain) + ' у фонд' : ''].filter(Boolean).join(' · ') })),
      h('span', { class: 'r' }, moneyEl(money(x.paid)))))))),
  { full: true, label: 'Куплено' });
}

/* ---------- Форма покупки ---------- */
const newGoalId = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(16).padStart(2, '0')).join('');
function openGoalForm(x) {
  x = x || {};
  const edit = !!x.id, bought = x.status === 'Куплено';
  if (bought) return openBoughtItem(x);
  const f = { name: x.name || '', amount: x.amount ? String(x.amount) : '', cur: x.cur || 'UAH', date: x.date || '', prio: x.prio || 1, note: x.note || '' };
  const fld = (label, el) => h('div', {}, h('div', { class: 'lbl', text: label }), el);
  const inp = (k, attrs) => h('label', { class: 'field' }, h('input', Object.assign({ value: f[k], oninput: e => { f[k] = e.target.value; } }, attrs)));
  sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: edit ? x.name : 'Нова покупка' }), h('span')));
    const body = h('div', { class: 'sbody' });
    if (!edit) body.append(h('p', { class: 'muted small', text: 'Гроші на покупку накопичуються на поточних заощадженнях після подушки — це теж заощадження. Коли купиш, переклади суму з банки на картку й прив’яжи витрату до покупки: тоді вона не зачепить бюджет місяця, а в «Цілях» з’явиться як використане з накопиченого.' }));
    const seg = h('div', { class: 'seg c3', role: 'tablist', 'aria-label': 'Валюта' }), paintSeg = () => seg.replaceChildren(...['UAH', 'USD', 'EUR'].map(c => h('button', { role: 'tab', 'aria-selected': String(f.cur === c), onclick: () => { f.cur = c; paintSeg(); } }, c)));
    paintSeg();
    const pr = h('div', { class: 'chips' }), paintPr = () => pr.replaceChildren(...[[1, 'Головна'], [2, 'Важлива'], [3, 'Колись']].map(([v, t]) =>
      h('button', { class: 'chip', 'aria-pressed': String(f.prio === v), onclick: () => { f.prio = v; paintPr(); } }, t)));
    paintPr();
    body.append(fld('НАЗВА', inp('name', { maxlength: '60', placeholder: 'напр., Рюкзак', 'aria-label': 'Назва' })),
      h('div', { class: 'two' }, fld('СУМА', inp('amount', { inputmode: 'decimal', placeholder: '10 000', 'aria-label': 'Сума' })), fld('ВАЛЮТА', seg)),
      fld('ДО ЯКОЇ ДАТИ (НЕОБОВ’ЯЗКОВО)', inp('date', { type: 'date', min: todayIso(), 'aria-label': 'Дата', onchange: e => { f.date = e.target.value; } })),
      fld('ПРІОРИТЕТ', pr), fld('ПРИМІТКА', inp('note', { maxlength: '120', placeholder: 'модель, посилання, розмір', 'aria-label': 'Примітка' })),
      h('p', { class: 'hint2 muted', text: 'Валютну ціль таблиця рахує в гривнях за курсом НБУ на сьогодні. Якщо дату не вказати — покажемо, коли покупка реальна за планом бюджету.' }));
    if (edit) body.append(h('div', { class: 'card2 list' },
      h('button', { class: 'row', onclick: () => openBuy(x) }, h('span', { class: 'ico good' }, icon('check', 16)), h('span', { class: 't' }, h('b', { text: 'Купив' }), h('small', { text: 'вкажи ціну — якщо дешевше, половина різниці у фонд' }))),
      h('button', { class: 'row danger', onclick: () => saveBg('goal', { op: 'archive', id: x.id }, null, 'Прибрано в архів.') }, h('span', { class: 't' }, h('b', { text: 'Прибрати в архів' })))));
    b.append(body, h('div', { class: 'sfoot' }, h('button', { class: 'btn go', onclick: save, text: edit ? 'Зберегти' : 'Додати покупку' })));
  }, { full: true, label: edit ? x.name : 'Нова покупка' });
  function save() {
    if (!f.name.trim()) return toast('Дай покупці назву.');
    if (!(minor(f.amount) > 0)) return toast('Вкажи суму.');
    if (f.date && f.date <= todayIso()) return toast('Дата має бути в майбутньому.');
    saveBg('goal', { op: edit ? 'edit' : 'add', id: edit ? x.id : newGoalId(), name: f.name.trim(), amount: fromMinor(minor(f.amount)), cur: f.cur, date: f.date, prio: f.prio, note: f.note.trim() },
      null, edit ? 'Збережено.' : 'Покупку додано.');
  }
}
function openBuy(x) {
  const list = buyCandidates(x);
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Купив · ' + x.name }), h('span')),
    h('div', { class: 'sbody' },
      h('p', { class: 'muted small', text: 'Обери операцію з журналу: стаття стане «Цільові покупки», ціна візьметься з операції, у бюджет і норму вона не піде. Якщо дешевше за ціль ' + money(x.targetUah) + ' — половина різниці у фонд задоволень.' }),
      list.length ? h('div', { class: 'card2 list' }, list.map(r => txPickRow(r, false, () => saveBg('goal', { op: 'link', id: x.id, row: num(r['Рядок']) }, null, 'Вітаю з покупкою!')))) : h('p', { class: 'note', text: 'За 60 днів витрат немає.' }),
      h('button', { class: 'btn soft', onclick: () => openBuyManual(x) }, 'Без операції — вкажу ціну'))), { full: true, label: 'Купив' });
}
function openBuyManual(x) {
  const f = { paid: String(Math.round(x.targetUah || 0)) };
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: () => b._close(), text: 'Назад' }), h('h2', { text: 'Ціна · ' + x.name }), h('span')),
    h('div', { class: 'sbody' }, h('div', { class: 'lbl', text: 'СКІЛЬКИ ЗАПЛАТИВ, ₴' }),
      h('label', { class: 'field' }, h('input', { inputmode: 'decimal', value: f.paid, 'aria-label': 'Ціна', 'data-autofocus': true, oninput: e => { f.paid = e.target.value; } })),
      h('p', { class: 'muted small', text: 'Ціль — ' + money(x.targetUah) + '. Операцію можна прив’язати пізніше: у журналі обери статтю «Цільові покупки» й покупку.' })),
    h('div', { class: 'sfoot' }, h('button', { class: 'btn go', text: 'Позначити купленим', onclick: () => {
      if (!(minor(f.paid) > 0)) return toast('Вкажи ціну.');
      saveBg('goal', { op: 'buy', id: x.id, paid: fromMinor(minor(f.paid)) }, null, 'Вітаю з покупкою!');
    } }))), { label: 'Ціна', stack: true });
}
function openBoughtItem(x) {
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: x.name }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' })),
    h('div', { class: 'sbody' }, h('p', { text: 'Куплено ' + dShort(x.bought) + ' за ' + money(x.paid) + (x.early ? ', раніше строку' : '') + (x.bargain > 0 ? '; +' + money(x.bargain) + ' у фонд за вигідну ціну' : '') + '.' }),
      (x.ops || []).length ? h('div', { class: 'lbl', text: 'ОПЕРАЦІЇ' }) : null,
      (x.ops || []).length ? h('div', { class: 'card2 list' }, x.ops.map(o => h('button', { class: 'row tight', onclick: () => saveBg('goal', { op: 'unlink', id: x.id, row: o.row }, null, 'Зв’язок прибрано.') },
        h('span', { class: 't' }, h('b', { text: dShort(o.d) + ' · рядок ' + o.row }), h('small', { text: 'торкнись, щоб відв’язати' })), h('span', { class: 'r' }, moneyEl(money(o.uah, { dec: true })))))) : null,
      (x.ops || []).length ? null : h('div', { class: 'card2 list' }, h('button', { class: 'row danger', onclick: () => saveBg('goal', { op: 'unbuy', id: x.id }, null, 'Покупку скасовано.') },
        h('span', { class: 't' }, h('b', { text: 'Скасувати покупку' }), h('small', { text: 'ціль знову стане активною; бонус за ціну повернеться' })))))),
  { label: x.name });
}


/* ---------- М4.2: пояснення за значком «i» ---------- */
function goalsInfo(g) {
  return [
    'Цілі рахує таблиця за журналом операцій і бюджетом: підсумок місяця — 1-го числа, норма заощаджень — щокварталу, фонд задоволень змінюється лише нарахуваннями.',
    'Рахунки мають три призначення: оперативні (картка й готівка на щодень), поточні заощадження (банки, валютні рахунки — доступні за день) і довгострокові (ОВДП, депозити).',
    'Подушка — поточні заощадження до цілі ' + ((g.cushion || {}).target || 3) + ' міс. базових витрат: 1 міс. у гривні, решта в доларі. Що понад подушку — на покупки, далі — кандидат у довгострокові.',
    'Норма заощаджень — частка доходу, яку відклав на будь-яку мету. Покупка з накопиченого — використання заощаджень: бюджет і норму не зачіпає, але зменшує приріст капіталу.'
  ];
}

/* ---------- М4.2: «Купив» → операція з журналу ---------- */
function buyCandidates(x) {
  const target = x.targetUah || 0, linked = new Set(((G().links) || []).map(l => String(l.row)));
  return T('recent').filter(r => r['Тип'] === 'Витрата' && r['Розділено'] !== true && !linked.has(String(r['Рядок'])) && r['Категорія'] !== 'Фонд задоволень')
    .map(r => ({ r, d: Math.abs(num(r['Сума UAH']) - target) / Math.max(1, target) + (r['Категорія'] === 'Цільові покупки' ? -1 : 0) }))
    .sort((a, b) => a.d - b.d).slice(0, 15).map(z => z.r);
}
function txPickRow(r, on, fn) {
  return h('button', { class: 'row tight pick', 'aria-pressed': String(!!on), onclick: fn },
    h('span', { class: 'chk', 'aria-hidden': 'true' }, on ? icon('check', 14) : null),
    h('span', { class: 't' }, h('b', { text: r['Продавець'] || r['Категорія'] || '—' }), h('small', { text: [fmtWhen(r['Дата']), r['Категорія']].filter(Boolean).join(' · ') })),
    h('span', { class: 'r' }, moneyEl(money(-num(r['Сума UAH']), { dec: true }))));
}

/* ---------- М4.2: перенести витрати у фонд задоволень ---------- */
function openFundMove(g) {
  const f = g.fun || {}, ym = todayIso().slice(0, 7), sel = new Set();
  const list = T('recent').filter(r => r['Тип'] === 'Витрата' && String(r['Дата'] || '').slice(0, 7) === ym && r['Розділено'] !== true &&
    !['Фонд задоволень', 'Цільові покупки'].includes(r['Категорія']) && !isPending(r['Рядок']));
  const moved = f.moved || [];
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'У фонд задоволень' }), h('span')));
    const body = h('div', { class: 'sbody' });
    body.append(h('p', { class: 'muted small', text: 'Обери витрати цього місяця, які оплачуєш із фонду: вони перейдуть у статтю «Фонд задоволень» і не зачеплять бюджет. Попередня стаття збережеться в журналі — можна повернути.' }),
      h('div', { class: 'card2 list picks' }),
      moved.length ? h('div', { class: 'lbl', text: 'УЖЕ З ФОНДУ' }) : null,
      moved.length ? h('div', { class: 'card2 list' }, moved.map(m => h('button', { class: 'row tight', onclick: () => saveBg('goal', { op: 'fundback', row: m.row }, null, 'Повернуто в «' + m.orig + '».') },
        h('span', { class: 't' }, h('b', { text: m.desc || m.orig }), h('small', { text: dShort(m.d) + ' · було «' + m.orig + '» · торкнись, щоб повернути' })), h('span', { class: 'r' }, moneyEl(money(-m.uah, { dec: true })))))) : null);
    b.append(body, h('div', { class: 'sfoot' }, h('button', { class: 'btn go', onclick: save })));
  }, { full: true, label: 'У фонд задоволень' });
  function paint() {
    const sum = list.filter(r => sel.has(r['Рядок'])).reduce((s, r) => s + num(r['Сума UAH']), 0);
    $('.picks', box).replaceChildren(...(list.length ? list.map(r => txPickRow(r, sel.has(r['Рядок']), () => { sel.has(r['Рядок']) ? sel.delete(r['Рядок']) : sel.add(r['Рядок']); paint(); }))
      : [h('p', { class: 'note', text: 'Цього місяця витрат для перенесення немає.' })]));
    const g2 = $('.go', box), left = (f.balance || 0) - sum;
    g2.textContent = sel.size ? 'Перенести · ' + money(sum) + (left < 0 ? ' (понад фонд ' + money(-left) + ')' : '') : 'Обери витрати';
    g2.disabled = !sel.size;
  }
  function save() { if (sel.size) saveBg('goal', { op: 'fundmove', rows: [...sel].map(num) }, null, 'Перенесено у фонд.'); }
  paint();
}
