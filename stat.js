/* Бюджет · М5: статистика статті з План-факту — де, коли, скільки, порівняння з попереднім періодом. */
const STAT = new Map();
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const WD_AT = ['у понеділок', 'у вівторок', 'у середу', 'у четвер', 'у п’ятницю', 'у суботу', 'у неділю'];
const dS = iso => dShort(iso).replace('.', '');

async function openCatStat(r) {
  const p = period(), inc = r['Тип'] === 'Дохід', name = r['Стаття'];
  const key = [r['Тип'], name, p.mode, p.y, p.m || 0].join('|');
  const box = sheet(b => {
    b.append(h('div', { class: 'shead' }, h('span'), h('h2', { text: name }), h('button', { class: 'sbtn', onclick: closeSheet, text: 'Готово' })));
    b.append(h('div', { class: 'sbody stat' }, h('div', { class: 'card tipshort' }, h('span', { class: 'spin' }), h('span', { class: 't', text: 'Рахую ' + periodName(p) + '…' }))));
  }, { full: true, label: 'Статистика: ' + name });
  let st = STAT.get(key);
  if (!st || st.ver !== S.ver || Date.now() - st.at > 600000) {
    try {
      const j = await api('catstat', { cat: name, kind: inc ? 'Дохід' : 'Витрата', mode: p.mode, y: p.y, m: p.m || 12 });
      st = { at: Date.now(), ver: S.ver, s: j.stat }; STAT.set(key, st);
    } catch (e) {
      if (!box.isConnected) return;
      const msg = e.code === 'net' ? 'Немає зв’язку — статистику рахує таблиця, спробуй пізніше.' : e.code === 'input' && /Невідома дія/.test(e.message) ? 'Онови Mobile.gs у таблиці — статистика з’явиться після нового розгортання.' : e.message;
      $('.stat', box).replaceChildren(h('div', { class: 'card tipshort' }, h('span', { class: 't', text: msg })));
      return;
    }
  }
  if (!box.isConnected) return;
  const body = paintStat(r, st.s, p);
  $('.stat', box).replaceWith(body);
  if (S.prefs.hide) wrapMoney(body);
}

function paintStat(r, s, p) {
  const inc = s.kind === 'Дохід', body = h('div', { class: 'sbody stat' });
  const plan = num(r['План']), fact = s.sum, fc = num(r['Прогноз']), running = s.running && p.mode === 'month';
  const word = inc ? ['надходження', 'надходження', 'надходжень'] : ['покупка', 'покупки', 'покупок'];
  // Шапка: факт, план, статус.
  const lvl = stLvl(r['Статус']);
  body.append(h('div', { class: 'opbig small' }, moneyEl(money(fact)),
    h('small', { text: cap(periodName(p)) + (running ? ' · по ' + dS(s.factTo) : '') + (plan ? ' · план ' + money(plan) : ' · без плану') + (running && fc ? ' · прогноз ' + money(fc) : '') })));
  if (plan) body.append(h('div', { class: 'statbar' }, bar(fact / plan, lvl === 'none' ? 'good' : lvl), tag(r['Статус'])));
  // Порівняння.
  const base = running && fc ? fc : fact;
  // Справа — сума того періоду, під нею — наскільки зараз (або прогноз) більше чи менше.
  const delta = (a, b, who) => {
    if (!(b > 0)) return a > 0 ? h('small', { class: 'muted', text: 'тоді не було' }) : null;
    const d = a / b - 1, up = d > 0.005, dn = d < -0.005;
    const cls = !up && !dn ? 'muted' : (up !== inc) ? 'warn' : 'good';
    return h('small', { class: cls, text: who + ' ' + (up || dn ? (up ? '+' : '−') + NF0.format(Math.abs(d) * 100) + ' %' : '≈ так само') });
  };
  const bw = running && fc ? 'прогноз' : running ? 'зараз' : p.mode === 'month' ? 'цей місяць' : 'цей рік';
  const cmp = [];
  if (s.same) cmp.push(['На ту саму дату', s.prev.label + ' · ' + plural(s.same.n, ...word), s.same.sum, delta(fact, s.same.sum, 'зараз')]);
  cmp.push([cap(s.prev.label), (running ? 'весь місяць · ' : '') + plural(s.prev.n, ...word), s.prev.sum, delta(base, s.prev.sum, bw)]);
  if (s.avg6) cmp.push(['Середнє за ' + plural(s.avg6.months, 'місяць', 'місяці', 'місяців'), 'на місяць', s.avg6.sum, delta(base, s.avg6.sum, bw)]);
  body.append(h('div', { class: 'sec' }, h('h3', { text: 'Порівняння' })),
    h('div', { class: 'card2 list' }, cmp.map(c => h('div', { class: 'row tight' },
      h('span', { class: 't' }, h('b', { text: c[0] }), h('small', { text: c[1] })),
      h('span', { class: 'r' }, moneyEl(money(c[2])), c[3])))));
  // Динаміка: 6 місяців до + цей, або місяці року з пунктиром торік.
  const ser = s.series.filter(x => !x.before);
  if (ser.length > 1) {
    const vals = ser.map(x => ({ v: x.future ? 0 : x.v, label: monShort(x.ym), cls: s.mode === 'month' ? (x.cur ? (lvl === 'bad' ? 'bad' : lvl === 'warn' ? 'warn' : 'good') : 'open') : x.future ? 'open' : '' }));
    const line = s.mode === 'month' ? null : ser.map(x => x.prev || 0);
    body.append(h('div', { class: 'sec' }, h('h3', { text: 'Динаміка' }), h('small', { class: 'muted', text: s.mode === 'month' ? 'по місяцях' : 'пунктир — ' + s.prev.label })),
      h('div', { class: 'card2 chartbox' }, barsSvg(vals, { line })));
  }
  if (!s.all) {
    body.append(h('div', { class: 'card2 tipshort' }, h('span', { class: 't', text: (inc ? 'Надходжень' : 'Операцій') + ' за ' + periodName(p) + ' немає.' })));
    return body;
  }
  // Показники.
  const cell = (k, a, b2) => h('div', { class: 'card' }, h('small', { text: k }), h('b', { class: 'n' }, a), h('em', { text: b2 || '' }));
  const every = s.every ? (s.every <= 1.05 ? 'у середньому раз на день' : 'раз на ' + NF1.format(s.every).replace(',0', '') + ' дн.') : '';
  body.append(h('div', { class: 'sum3 sum4' },
    cell(inc ? 'Надходжень' : 'Покупок', String(s.n), every),
    cell(inc ? 'Середнє надходження' : 'Середній чек', moneyEl(money(s.avg)), s.n > 2 ? 'медіана ' + money(s.median) : ''),
    cell('Найбільша', moneyEl(money(s.max ? s.max.uah : 0)), s.max ? dS(s.max.d) + (s.max.who ? ' · ' + s.max.who : '') : ''),
    s.refunds > 0 ? cell('Повернення', moneyEl(money(s.refunds)), 'уже враховано у факті') : cell(inc ? 'Днів із надходженнями' : 'Днів із покупками', String(s.buyDays), 'з ' + plural(s.days, 'дня', 'днів', 'днів'))));
  // Де / звідки.
  body.append(h('div', { class: 'sec' }, h('h3', { text: inc ? 'Звідки' : 'Де' }), h('small', { class: 'muted', text: s.whoAll > s.who.length ? plural(s.whoAll, 'місце', 'місця', 'місць') : '' })),
    h('div', { class: 'card2 list' }, s.who.map(w => h('div', { class: 'row tight who' },
      h('span', { class: 't' }, h('b', { text: w.name }), h('small', { text: plural(w.n, ...word) + (w.n > 1 ? ' · ≈ ' + money(w.avg) : '') + (w.last && !w.other ? ' · ост. ' + dS(w.last) : '') }),
        (() => { const b = bar(w.share, 'good'); b.classList.add('thin'); return b; })()),
      h('span', { class: 'r' }, moneyEl(money(w.sum)), h('small', { class: 'muted', text: pct(w.share, 0) }))))));
  // Коли.
  if (s.n >= 3) {
    const top = s.wd.indexOf(Math.max(...s.wd)), mx = Math.max(...s.wd);
    const ps = s.part.reduce((a, b) => a + b, 0) || 1;
    body.append(h('div', { class: 'sec' }, h('h3', { text: 'Коли' }), h('small', { class: 'muted', text: 'за кількістю' })),
      h('div', { class: 'card2 chartbox' }, barsSvg(s.wd.map((v, i) => ({ v, label: WD[i], cls: v === mx ? 'good' : 'open' })), {}),
        h('p', { class: 'muted small cap', text: 'Найчастіше — ' + WD_AT[top] + '.' + (s.running ? '' : ' За сумою: 1–10 число — ' + pct(s.part[0] / ps, 0) + ', 11–20 — ' + pct(s.part[1] / ps, 0) + ', 21–31 — ' + pct(s.part[2] / ps, 0) + '.') })));
  }
  // Операції.
  const recent = new Map(T('recent').map(x => [Number(x['Рядок']), x]));
  const opRow = o => {
    const rr = recent.get(Number(o.row)), tap = rr && typeof openTxItem === 'function';
    return h(tap ? 'button' : 'div', { class: 'row tight', onclick: tap ? () => openTxItem(rr) : null },
      h('span', { class: 't' }, h('b', { text: o.who || o.note || '—' }),
        h('small', { text: [dS(o.d), o.acc, o.cur !== 'UAH' ? NF2.format(Math.abs(o.amt)) + ' ' + o.cur : '', o.who && o.note ? o.note : ''].filter(Boolean).join(' · ') })),
      h('span', { class: 'r' + (o.uah < 0 ? ' good' : '') }, moneyEl(o.uah < 0 ? '+' + money(-o.uah) : money(o.uah))));
  };
  const list = h('div', { class: 'card2 list' }, s.ops.slice(0, 12).map(opRow));
  body.append(h('div', { class: 'sec' }, h('h3', { text: 'Операції' }), h('small', { class: 'muted', text: plural(s.all, 'операція', 'операції', 'операцій') })), list);
  if (s.ops.length > 12) {
    const more = h('button', { class: 'chip link', text: 'Показати всі ' + s.ops.length, onclick: () => { list.replaceChildren(...s.ops.map(opRow)); more.remove(); if (S.prefs.hide) wrapMoney(list); } });
    body.append(more);
  }
  if (s.more) body.append(h('p', { class: 'muted small', text: 'Ще ' + plural(s.more, 'старіша операція', 'старіші операції', 'старіших операцій') + ' — в аркуші «Операції» таблиці.' }));
  return body;
}
