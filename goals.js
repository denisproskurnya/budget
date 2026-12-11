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
  if (C) out.push({ k: 'Подушка', v: C.months / C.target, txt: NF1.format(C.months) + ' з ' + C.target + ' міс.', color: 'var(--ink2)' });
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
  scr.append(topBar(), h('div', { class: 'h1row' }, h('h1', { class: 'h1', text: 'Цілі' }),
    h('button', { class: 'pchip', onclick: () => openGoalForm() }, icon('plus', 16), 'Покупка')));
  const all = insights().filter(x => x.lvl === 'bad' || x.lvl === 'warn');
  if (all.length) scr.append(h('button', { class: 'card attn', onclick: () => { S.tab = 'tips'; window.scrollTo(0, 0); render(); } },
    h('span', { class: 'ico ' + (all.some(x => x.lvl === 'bad') ? 'bad' : 'warn') }, icon('alert', 18)),
    h('span', { class: 't' }, h('b', { text: 'Потребує уваги · ' + all.length }), h('small', { text: all[0].title })), icon('chev', 16, 'chev')));
  const g = G();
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
  scr.append(h('div', { class: 'sec' }, h('h2', { text: 'Покупки' }), g.fundPool ? h('small', { class: 'muted', text: 'фонд ' + money(g.fundPool) }) : null));
  const act = (g.buys || []).filter(b => b.status === 'Активна'), done = (g.buys || []).filter(b => b.status === 'Куплено');
  if (!act.length) scr.append(h('button', { class: 'card goal empty', onclick: () => openGoalForm() }, h('span', { class: 'ico sand' }, icon('target', 18)),
    h('span', { class: 't' }, h('b', { text: 'На що відкладаєш?' }), h('small', { text: 'Рюкзак, відпустка, техніка — сума, валюта й дата. Гроші лежать у фонді покупок і рахуються як заощадження.' }))));
  act.forEach((b, i) => scr.append(buyCard(b, i ? 0 : g.streak)));
  if (done.length) scr.append(h('button', { class: 'card goal bought', onclick: () => openBought(done) }, h('span', { class: 'ico' }, icon('check', 18)),
    h('span', { class: 't' }, h('b', { text: 'Куплено · ' + done.length }), h('small', { text: done.slice(0, 3).map(b => b.name).join(', ') })), icon('chev', 16, 'chev')));
  scr.append(h('p', { class: 'note', text: 'Цілі рахує таблиця за журналом операцій і бюджетом: підсумок місяця — 1-го числа, норма — щокварталу, фонд задоволень змінюється лише нарахуваннями. Фонд покупок — рахунки з Settings B40' + (g.fundAcc && g.fundAcc.length ? ' (' + g.fundAcc.join(', ') + ')' : '') + '.' }));
  return scr;
}

/* «Скільки відкласти цього місяця» */
function recCard(r) {
  const card = h('section', { class: 'card rec' });
  if (!(r.left > 0)) {
    card.append(h('div', { class: 'rh' }, h('span', { class: 'ico good' }, icon('check', 18)), h('div', {},
      h('b', { text: r.want > 0 && r.done >= r.want ? 'Цього місяця вже відкладено ' + money(r.done) : 'Відкладати цього місяця нема з чого' }),
      h('small', { class: 'muted', text: r.want > 0 && r.done >= r.want ? 'План заощаджень місяця виконано.' : 'За прогнозом на поточних лишиться не більше буфера ' + money(5000) + '. Тримай витрати в плані — і наприкінці місяця щось лишиться.' }))));
    return card;
  }
  card.append(h('div', { class: 'cap', text: r.waitPayday ? 'ПІСЛЯ ЗАРПЛАТИ ' + r.payday + '-ГО ВІДКЛАДИ' : 'ВІДКЛАДИ ЦЬОГО МІСЯЦЯ' }),
    h('div', { class: 'fsum' }, moneyEl(money(r.left))),
    h('div', { class: 'rlines' }, r.lines.map(x => h('div', { class: 'rl' }, h('span', { class: 't' }, h('b', { text: x.to || 'рахунок заощаджень' }), h('small', { text: x.why })),
      h('b', { class: 'r' }, moneyEl(curMoney(x.amt, x.cur)))))),
    ...(r.hint ? [h('p', { class: 'muted small rhint', text: r.hint })] : []),
    h('button', { class: 'act', onclick: () => explainRec(r) }, 'Як порахували', icon('chev', 14)));
  return card;
}
function explainRec(r) {
  const row = (k, v) => h('div', { class: 'row tight' }, h('span', { class: 't', text: k }), h('span', { class: 'r' }, moneyEl(v)));
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: 'Скільки відкласти' }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })),
    h('div', { class: 'sbody' }, h('div', { class: 'card2 list' },
      row('Норма від прогнозу доходу', money(r.base)), r.extra ? row('З підсумків цілей (економія, штрафи)', '+' + money(r.extra)) : null,
      r.done ? row('Уже переказано цього місяця', '−' + money(r.done)) : null, row('Межа: поточні на кінець місяця − буфер', money(r.cap)), row('Лишилось відкласти', money(r.left))),
    h('p', { class: 'muted small', text: 'Порядок: спершу подушка, якщо доступних коштів менше ніж на місяць; далі внески на покупки (у валюті покупки); далі доступна подушка до 3 місяців; решта — довгострокові: гривня ' + pctTxt(r.uahShare) + ', долар — решта. Частку гривні таблиця перераховує щомісяця за обліковою ставкою НБУ, інфляцією й курсом (Settings B49).' }))),
  { label: 'Скільки відкласти' });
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
    ? 'Якщо так і буде: +' + money(L.fun) + ' у фонд, ' + money(L.save) + ' відкласти, решта — у резерв наступного місяця.'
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

/* 3) Подушка */
function cushionCard(C) {
  const line = (label, v, target, marks) => {
    const max = Math.max(target, v) || 1, bar = h('div', { class: 'gbar thin' }, h('i'), h('em'));
    bar.firstChild.style.width = (clamp01(v / max) * 100).toFixed(1) + '%';
    bar.firstChild.style.background = v >= target ? 'var(--sage)' : v < (marks || 0) ? 'var(--clay)' : 'var(--sand)';
    bar.lastChild.style.left = (clamp01(target / max) * 100).toFixed(1) + '%';
    return h('div', { class: 'cl' }, h('div', { class: 'clh' }, h('span', { text: label }), h('b', { text: NF1.format(v) + ' з ' + target + ' міс.' })), bar);
  };
  const ok = C.months >= C.target && C.liquidMonths >= C.liquidTarget;
  return h('section', { class: 'card goal' },
    h('div', { class: 'gh' }, h('span', { class: 'ico' }, icon('shield', 16)), h('b', { text: 'Подушка безпеки' }),
      h('span', { class: 'mtag ' + (ok ? 'good' : C.liquidMonths < C.critical ? 'bad' : 'warn'), text: ok ? 'в нормі' : C.liquidMonths < C.critical ? 'мало доступних' : 'добудовуємо' })),
    line('Усі заощадження', C.months, C.target), line('Доступні одразу (без ОВДП і депозитів)', C.liquidMonths, C.liquidTarget, C.critical),
    h('small', { class: 'muted', text: 'Місяць — ' + money(C.base) + ' базових витрат. Фонд покупок у подушку не входить: покупки не з’їдають запас.' }));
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
    if (!edit) body.append(h('p', { class: 'muted small', text: 'Гроші на покупку відкладай у фонд покупок (Settings B40) — це теж заощадження. Коли купиш, віднеси витрату до «Цільові покупки» й заплати з фонду: тоді вона не зачепить ні бюджет, ні норму.' }));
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
  const f = { paid: String(Math.round(x.targetUah || 0)) };
  sheet(b => b.append(h('div', { class: 'shead' }, h('button', { class: 'sbtn', onclick: closeSheet, text: 'Скасувати' }), h('h2', { text: 'Купив · ' + x.name }), h('span')),
    h('div', { class: 'sbody' }, h('div', { class: 'lbl', text: 'СКІЛЬКИ ЗАПЛАТИВ, ₴' }),
      h('label', { class: 'field' }, h('input', { inputmode: 'decimal', value: f.paid, 'aria-label': 'Ціна', 'data-autofocus': true, oninput: e => { f.paid = e.target.value; } })),
      h('p', { class: 'muted small', text: 'Ціль — ' + money(x.targetUah) + '. Якщо заплатив менше, половина різниці піде у фонд задоволень.' })),
    h('div', { class: 'sfoot' }, h('button', { class: 'btn go', text: 'Позначити купленим', onclick: () => {
      if (!(minor(f.paid) > 0)) return toast('Вкажи ціну.');
      saveBg('goal', { op: 'buy', id: x.id, paid: fromMinor(minor(f.paid)) }, null, 'Вітаю з покупкою!');
    } }))), { label: 'Купив' });
}
function openBoughtItem(x) {
  sheet(b => b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: x.name }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Закрити' })),
    h('div', { class: 'sbody' }, h('p', { text: 'Куплено ' + dShort(x.bought) + ' за ' + money(x.paid) + (x.early ? ', раніше строку' : '') + (x.bargain > 0 ? '; +' + money(x.bargain) + ' у фонд за вигідну ціну' : '') + '.' }),
      h('div', { class: 'card2 list' }, h('button', { class: 'row danger', onclick: () => saveBg('goal', { op: 'unbuy', id: x.id }, null, 'Покупку скасовано.') },
        h('span', { class: 't' }, h('b', { text: 'Скасувати покупку' }), h('small', { text: 'ціль знову стане активною; бонус за ціну повернеться' })))))),
  { label: x.name });
}
