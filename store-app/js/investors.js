/* INVOXA investors: who put money in, which categories and products they share in, what they earned on every sale, payouts */
{
const IX = window.IX; const { $, $$, esc, num } = IX; const T = IX.DOC_TYPES;
const pctIn = v => v === '' || v === null || v === undefined ? null : Math.max(0, Math.min(100, num(v)));
const low = v => String(v ?? '').trim().toLowerCase();

/* ---------- maths ---------- */
/* terms are kept with the moment they were set, so a new % only touches sales recorded after it */
const compile = t => { const c = new Map(), p = new Map(); for (const x of t.cats || []) for (const n of [x.name, ...(x.aka || [])]) c.set(low(n), x); for (const x of t.prods || []) p.set(x.pid, x); return { at: t.at || 0, def: num(t.defPct), c, p }; };
const rateIn = (t, pid, cats) => { let cat = null; for (const c of cats) { const x = t.c.get(low(c)); if (x) { cat = x; break; } }
  const cp = cat ? (pctIn(cat.pct) ?? t.def) : null; const pr = t.p.get(pid); if (pr) return pctIn(pr.pct) ?? cp ?? t.def; return cp; };
const lineCats = it => { if (it.pcs && it.pcs.p === it.pid) return it.pcs.c; const p = IX.get('products', it.pid); return p ? IX.pcats(p) : []; };
const isSale = d => d && (d.type === 'invoice' || d.type === 'receipt') && !d.void && d.status !== 'draft';
const lineMoney = (d, i) => { const l = IX.calc(d).lines[i], it = d.items[i]; const p = IX.get('products', it.pid); const sale = l.total - l.tax; return { sale, profit: sale - num(it.qty) * num(it.cost ?? (p ? p.cost : 0)) }; };
IX.checkDays = pid => { const p = pid && IX.get('products', pid); return Math.max(0, num(p && p.checkDays !== undefined ? p.checkDays : IX.S.settings.checkDays ?? 3)); };
IX.checkLeft = (d, pid) => Math.max(0, IX.checkDays(pid) - IX.daysBetween(d.date, IX.today()));

/* what came back from each bill line: [{ doc, date, at, i (credit line), qty, line (bill line) }] */
IX.returnsMap = () => IX.memo('returns', () => { const m = new Map();
  for (const cn of IX.S.docs) { if (cn.type !== 'credit' || cn.void || cn.status === 'draft' || !cn.sourceId) continue; const src = IX.get('docs', cn.sourceId); if (!isSale(src)) continue;
    const list = m.get(src.id) || []; m.set(src.id, list);
    (cn.items || []).forEach((it, i) => { let q = num(it.qty); const lines = src.items.map((x, k) => ({ x, k })).filter(o => o.x.pid === it.pid && (it.pid || o.x.id === it.id)).sort((a, b) => (b.x.id === it.id) - (a.x.id === it.id));
      for (const { x, k } of lines) { const left = num(x.qty) - list.filter(r => r.line === k).reduce((a, r) => a + r.qty, 0); const take = Math.min(left, q); if (take > 0) { list.push({ doc: cn, date: cn.date, at: cn.createdAt, i, qty: take, line: k, damaged: !!it.damaged }); q -= take; } } }); }
  return m; });
IX.returnedQty = (d, line) => (IX.returnsMap().get(d.id) || []).filter(r => r.line === line).reduce((a, r) => a + r.qty, 0);

/* every earning of every investor, line by line */
IX.invLedger = () => IX.memo('invLedger' + IX.today(), () => {
  const out = new Map(IX.S.investors.map(v => [v.id, []]));
  const who = IX.S.investors.filter(v => (v.terms || []).length).map(v => ({ id: v.id, since: v.since || '0000', t: v.terms.map(compile).sort((a, b) => a.at - b.at) }));
  if (!who.length) return out;
  const termAt = (w, at) => { let i = 0; while (i + 1 < w.t.length && w.t[i + 1].at <= at) i++; return i; };
  const rets = IX.returnsMap();
  for (const d of IX.S.docs) {
    if (isSale(d)) { const back = rets.get(d.id) || [];
      (d.items || []).forEach((it, i) => { if (!it.pid || !(num(it.qty) > 0)) return; let mo = null; const cats = lineCats(it);
        for (const w of who) { if (d.date < w.since) continue; const ti = termAt(w, d.createdAt || 0); const pct = rateIn(w.t[ti], it.pid, cats); if (pct === null) continue;
          mo = mo || lineMoney(d, i); const q = num(it.qty); const earn = Math.max(0, mo.profit) * pct / 100; const rows = out.get(w.id);
          const base = { doc: d, number: d.number, pid: it.pid, name: it.name, cat: cats[0] || 'General', pct, ti };
          const mineBack = back.filter(r => r.line === i); const rq = mineBack.reduce((a, r) => a + r.qty, 0); const wait = IX.checkLeft(d, it.pid) > 0;
          let net = earn * (1 - rq / q); const extra = [];
          for (const r of mineBack) extra.push({ ...base, doc: r.doc, number: d.number, date: r.date, at: r.at, kind: 'return', status: 'return', qty: -r.qty, sale: -mo.sale * r.qty / q, profit: -mo.profit * r.qty / q, earn: -earn * r.qty / q });
          for (const c of d.claims || []) if (c.kind === 'repair' && c.line === it.id && num(c.cost) > 0) { const cut = Math.min(net, num(c.cost) * pct / 100); net -= cut; extra.push({ ...base, date: c.date, at: c.at, kind: 'repair', status: 'repair', qty: 0, sale: 0, profit: -num(c.cost), earn: -cut }); }
          rows.push({ ...base, date: d.date, at: d.createdAt, kind: 'sale', status: rq >= q ? 'returned' : wait ? 'pending' : 'confirmed', qty: q, sale: mo.sale, profit: mo.profit, earn, net, wait });
          rows.push(...extra); } }); }
    else if (d.type === 'credit' && !d.void && d.status !== 'draft' && !d.sourceId) /* a return typed by hand, not linked to a bill */
      (d.items || []).forEach((it, i) => { if (!it.pid) return; const cats = lineCats(it);
        for (const w of who) { if (d.date < w.since) continue; const ti = termAt(w, d.createdAt || 0); const pct = rateIn(w.t[ti], it.pid, cats); if (pct === null) continue; const mo = lineMoney(d, i); const earn = -Math.max(0, mo.profit) * pct / 100;
          out.get(w.id).push({ doc: d, number: d.number, pid: it.pid, name: it.name, cat: cats[0] || 'General', pct, ti, date: d.date, at: d.createdAt, kind: 'return', status: 'return', qty: -num(it.qty), sale: -mo.sale, profit: -mo.profit, earn, net: earn, wait: false }); } });
  }
  return out; });

/* records made before 1.5: amount × %, or a share of one product's sale profit */
/* realised profit of one product since a date (sales minus credit notes), cached per data version */
const soldProfit = (pid, from) => { const cache = IX.memo('invSold', () => new Map()); const key = pid + '|' + from; if (cache.has(key)) return cache.get(key);
  let qty = 0, profit = 0; const prod = IX.get('products', pid);
  for (const d of IX.S.docs) { const t = T[d.type]; if (!t || t.stock !== (d.type === 'credit' ? 1 : -1) || !t.sale || d.void || d.status === 'draft' || d.date < from) continue; const sg = d.type === 'credit' ? -1 : 1; let c = null;
    (d.items || []).forEach((it, i) => { if (it.pid !== pid) return; c = c || IX.calc(d); const l = c.lines[i]; const q = num(it.qty); qty += sg * q; profit += sg * (l.net - q * num(it.cost ?? (prod ? prod.cost : 0))); }); }
  const r = { qty, profit }; cache.set(key, r); return r; };
const oldRows = inv => (inv.investments || []).map(x => { const amount = num(x.amount); const pct = num(x.pct); let profit = 0, soldQty = 0, auto = false;
  if (x.basis === 'product' && x.mode !== 'fixed' && x.pid) { const sp = soldProfit(x.pid, x.date || '0000'); const units = num(x.units), lot = Math.max(num(x.lot) || units, 1); soldQty = sp.qty;
    const share = units / lot; const cap = sp.qty > lot ? lot / sp.qty : 1; profit = Math.max(0, sp.profit) * cap * share * pct / 100; auto = true; }
  else profit = amount * pct / 100;
  return { ...x, amount, pct, profit, soldQty, auto }; });
IX.invCalc = inv => { const M = IX.memo('invCalc' + IX.today(), () => new Map()); if (M.has(inv.id)) return M.get(inv.id);
  const rows = oldRows(inv), led = IX.invLedger().get(inv.id) || []; const add = (a, f) => a.reduce((x, r) => x + f(r), 0);
  const all = num(inv.amount) + add(rows, r => r.amount), old = add(rows, r => r.profit); const pending = add(led, r => r.wait ? r.net || 0 : 0), confirmed = old + add(led, r => r.wait ? 0 : r.net || 0);
  const pay = t => add((inv.payouts || []).filter(p => (p.type === 'capital') === t), p => num(p.amount)); const paidP = pay(false), paidC = pay(true);
  const r = { rows, led, all, old, pending, confirmed, paidP, paidC, due: confirmed - paidP, capLeft: all - paidC }; M.set(inv.id, r); return r; };

/* ---------- periods ---------- */
const PERIODS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'Last 7 Days'], ['month', 'This Month'], ['all', 'All Time']];
let period = 'today', tab = 'list';
const inP = d => { const t = IX.today(); return period === 'all' || (period === 'today' ? d === t : period === 'yesterday' ? d === IX.addDays(t, -1) : period === 'week' ? d > IX.addDays(t, -7) && d <= t : d.slice(0, 7) === t.slice(0, 7)); };
const pLabel = () => PERIODS.find(p => p[0] === period)[1];
const chips = () => `<div class="chips">${PERIODS.map(([k, l]) => `<button class="chip ${k === period ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}</div>`;
const sums = rows => rows.reduce((o, r) => { o.qty += r.qty; o.sale += r.sale; o.profit += r.profit; o.earn += r.earn; return o; }, { qty: 0, sale: 0, profit: 0, earn: 0 });
const qtyF = n => IX.fmtN(n, Number.isInteger(IX.round(n, 3)) ? 0 : 2);
const m$ = (n, cls = '') => { const v = Math.abs(n) < 0.005 ? 0 : n; return `<span class="money ${v < 0 ? 'inv-neg' : cls}">${esc(IX.money(v))}</span>`; };
const kpi = (l, v, cls = '') => `<div class="card kpi ${cls}"><div class="lbl">${l}</div><div class="val">${v}</div></div>`;
const earnKpis = o => `<div class="grid g4" style="margin-bottom:16px">${kpi(`Investor Earned, ${pLabel()}`, esc(IX.money(o.earn)), 'inv-main')}${kpi('Items Sold', esc(qtyF(o.qty)))}${kpi('Total Sales', esc(IX.money(o.sale)))}${kpi('Total Profit', esc(IX.money(o.profit)))}</div>`;
const STATUS = { pending: ['Pending', 'partial'], confirmed: ['Confirmed', 'paid'], returned: ['Returned', 'overdue'], return: ['Return', 'overdue'], repair: ['Repair', 'sent'] };
const pill = r => { const [l, c] = STATUS[r.status]; return `<span class="pill ${c}">${l}</span>`; };

/* ---------- investors page ---------- */
IX.route('investors', v => {
  let q = '';
  const draw = () => {
    const list = IX.S.investors.slice().sort((a, b) => a.name.localeCompare(b.name)); const calc = list.map(x => IX.invCalc(x)); const sum = f => calc.reduce((a, c) => a + f(c), 0);
    let body;
    if (tab === 'list') {
      const k = low(q); const shown = list.filter(x => !k || low([x.name, x.phone, ...(x.cats || []).map(c => c.name), ...(x.prods || []).map(c => c.name)].join(' ')).includes(k));
      const names = a => a.length ? a.slice(0, 4).map(c => esc(c.name) + (pctIn(c.pct) !== null ? ` <b>${esc(num(c.pct))}%</b>` : '')).join(', ') + (a.length > 4 ? ` <span class="dim">+${a.length - 4} More</span>` : '') : '<span class="dim">—</span>';
      body = `<div class="grid g4" style="margin-bottom:16px">${kpi('Investors', list.length)}${kpi('Total Invested', esc(IX.money(sum(c => c.all))))}${kpi('Pending (Check Warranty)', esc(IX.money(sum(c => c.pending))), 'amber')}${kpi('Can Pay Now', esc(IX.money(sum(c => Math.max(0, c.due)))))}</div>
        <div class="search-in" style="width:min(320px,100%);margin-bottom:12px"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="iq" placeholder="Search Investor, Mobile, Category…" value="${esc(q)}"></div>
        ${shown.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Investor</th><th class="r">Invested</th><th class="r">Default %</th><th>Categories</th><th>Products</th><th class="r">Can Pay Now</th><th>Action</th></tr></thead><tbody>${shown.map(x => { const c = IX.invCalc(x);
          return `<tr class="click" data-id="${x.id}"><td><b>${esc(x.name)}</b>${x.phone ? `<br><span class="dim">${esc(x.phone)}</span>` : ''}</td><td class="r">${m$(c.all)}</td><td class="r"><b class="inv-pos">${esc(num(x.defPct))}%</b></td><td>${names(x.cats || [])}</td><td>${names(x.prods || [])}</td><td class="r">${m$(c.due, c.due > 0 ? 'inv-pos' : '')}</td><td><button class="btn sm" data-edit="${x.id}">Edit</button></td></tr>`; }).join('')}</tbody></table></div>`
        : list.length ? IX.empty('No Match', 'Try Another Name, Mobile Or Category.') : IX.empty('No Investors Yet', 'Add An Investor And Choose The Categories Or Products They Share In.', '<button class="btn primary" data-new>Add Investor</button>')}`;
    } else {
      const rows = list.map((x, i) => ({ x, o: sums(calc[i].led.filter(r => inP(r.date))) })); const all = rows.reduce((a, r) => { for (const k in a) a[k] += r.o[k]; return a; }, sums([]));
      /* one sale can be shared by two investors: shop totals count it once */
      const seen = new Set(), shop = sums([]); calc.forEach(c => c.led.forEach(r => { const k = r.kind + r.doc.id + r.number + r.pid + r.at + r.qty + r.sale; if (!inP(r.date) || seen.has(k)) return; seen.add(k); shop.qty += r.qty; shop.sale += r.sale; shop.profit += r.profit; }));
      body = earnKpis({ ...shop, earn: all.earn }).replace('Investor Earned', 'Investors Earned') + (rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Investor</th><th class="r">Items Sold</th><th class="r">Sales</th><th class="r">Profit</th><th class="r">Investor Earned</th><th>Action</th></tr></thead><tbody>${rows.map(({ x, o }) => `<tr class="click" data-id="${x.id}"><td><b>${esc(x.name)}</b>${x.phone ? `<br><span class="dim">${esc(x.phone)}</span>` : ''}</td><td class="r">${esc(qtyF(o.qty))}</td><td class="r">${m$(o.sale)}</td><td class="r">${m$(o.profit)}</td><td class="r">${m$(o.earn, 'inv-pos')}</td><td><button class="btn sm" data-view="${x.id}">View Details</button></td></tr>`).join('')}</tbody></table></div>` : IX.empty('No Investors Yet', 'Add An Investor First, Then Every Sale Shows Here.', '<button class="btn primary" data-new>Add Investor</button>'));
    }
    const focus = document.activeElement && document.activeElement.id === 'iq';
    v.innerHTML = `<div class="page-h"><div><h1>${tab === 'list' ? 'Investors' : 'Investor Earnings'}</h1><p>${tab === 'list' ? 'Who Invested, How Much, And In Which Categories And Products.' : 'What Sold, And How Much Each Investor Earned.'}</p></div><div class="row"><button class="btn primary" data-new><svg class="i"><use href="#i-plus"/></svg>New Investor</button></div></div>
      <div class="row" style="justify-content:space-between;margin-bottom:16px"><div class="seg"><button data-tab="list" class="${tab === 'list' ? 'on' : ''}">Investors</button><button data-tab="earn" class="${tab === 'earn' ? 'on' : ''}">Earnings</button></div>${tab === 'earn' ? chips() : ''}</div>${body}`;
    const iq = $('#iq', v); if (iq) { iq.oninput = e => { q = e.target.value; draw(); }; if (focus) { iq.focus(); iq.setSelectionRange(q.length, q.length); } }
  };
  v.onclick = e => { const b = e.target.closest('button'); if (b) { if (b.dataset.new !== undefined) return IX.editInvestor(); if (b.dataset.edit) return IX.editInvestor(b.dataset.edit); if (b.dataset.tab) { tab = b.dataset.tab; return draw(); } if (b.dataset.per) { period = b.dataset.per; return draw(); } }
    const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewInvestor(tr.dataset.id); };
  IX.onData = draw; draw();
});

/* ---------- one investor ---------- */
IX.viewInvestor = id => IX.go('investor-' + id);
IX.route('investor', v => {
  const id = location.hash.slice(1).split('-').slice(1).join('-'); let shown = 60;
  const draw = () => {
    const inv = IX.get('investors', id); if (!inv) { v.innerHTML = IX.empty('Investor Not Found', 'It May Have Been Deleted.', '<a class="btn primary" href="#investors">All Investors</a>'); return; }
    const c = IX.invCalc(inv); const rows = c.led.filter(r => inP(r.date)).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)); const o = sums(rows);
    const by = new Map(); for (const r of rows) { const g = by.get(r.pid) || { name: r.name, cat: r.cat, pcts: new Set(), ...sums([]) }; g.pcts.add(r.pct); for (const k of ['qty', 'sale', 'profit', 'earn']) g[k] += r[k]; by.set(r.pid, g); }
    const when = r => { const t = r.at ? new Date(r.at) : null; const day = r.date === IX.today() ? 'Today' : r.date === IX.addDays(IX.today(), -1) ? 'Yesterday' : IX.fmtD(r.date, 'DD MMM YYYY'); return day + (t && IX.ymd(t) === r.date ? ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''); };
    const oldLbl = r => r.basis === 'product' ? `${esc(r.pname || (IX.get('products', r.pid) || {}).name || 'Product')} <span class="tag">${esc(num(r.units))} Of ${esc(num(r.lot) || num(r.units))} Units</span>` : r.basis === 'category' ? `Category: <b>${esc(r.cat || '')}</b>` : 'General Investment';
    const foot = (a, b) => `<tfoot><tr><td${a}>Total</td><td class="r">${esc(qtyF(o.qty))}</td><td class="r">${m$(o.sale)}</td><td class="r">${m$(o.profit)}</td>${b}</tr></tfoot>`;
    v.innerHTML = `<div class="page-h"><div class="row" style="flex-wrap:nowrap;align-items:center;justify-content:flex-start"><a class="icon-btn" href="#investors" aria-label="Back To All Investors" style="transform:rotate(180deg)"><svg class="i"><use href="#i-arrow"/></svg></a><div><h1>${esc(inv.name)}</h1><p>${[inv.phone && esc(inv.phone), 'Invested ' + esc(IX.money(c.all)), inv.notes && esc(inv.notes)].filter(Boolean).join(' · ')}</p></div></div>
        <div class="row"><button class="btn" data-ed><svg class="i"><use href="#i-edit"/></svg>Edit Investor</button><button class="btn primary" data-pay><svg class="i"><use href="#i-cash"/></svg>Record Payout</button></div></div>
      <div class="card inv-bal">${[['Pending (Check Warranty)', c.pending, 'inv-wait'], ['Confirmed Till Now', c.confirmed, ''], ['Already Paid', c.paidP, ''], [c.due < -0.005 ? 'Cut From Next Payout' : 'Can Pay Now', c.due, 'inv-pos']].map(([l, n, k]) => `<div><span>${l}</span><b>${m$(n, k)}</b></div>`).join('')}</div>
      <div style="margin:16px 0 12px">${chips()}</div>${earnKpis(o)}
      ${rows.length ? `<h3 class="inv-h">Earned On Each Product</h3><div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Product</th><th class="r">Sold</th><th class="r">Sales</th><th class="r">Profit</th><th class="r">Investor %</th><th class="r">Investor Earned</th></tr></thead><tbody>${[...by.values()].sort((a, b) => b.earn - a.earn).map(g => `<tr><td><b>${esc(g.name)}</b><br><span class="dim">${esc(g.cat)}</span></td><td class="r">${esc(qtyF(g.qty))}</td><td class="r">${m$(g.sale)}</td><td class="r">${m$(g.profit)}</td><td class="r">${[...g.pcts].map(p => esc(p) + '%').join(' / ')}</td><td class="r">${m$(g.earn, 'inv-pos')}</td></tr>`).join('')}</tbody>${foot('', `<td></td><td class="r">${m$(o.earn, 'inv-pos')}</td>`)}</table></div>
      <h3 class="inv-h">Every Sale</h3><div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Time</th><th>Bill</th><th>Product</th><th class="r">Qty</th><th class="r">Sale</th><th class="r">Profit</th><th class="r">Investor Earned</th><th>Status</th></tr></thead><tbody>${rows.slice(0, shown).map(r => `<tr class="click" data-doc="${r.doc.id}"><td>${esc(when(r))}</td><td>${esc(r.number)}</td><td><b>${esc(r.name)}</b></td><td class="r">${r.kind === 'repair' ? '—' : esc(qtyF(r.qty))}</td><td class="r">${r.kind === 'repair' ? '—' : m$(r.sale)}</td><td class="r">${m$(r.profit)}</td><td class="r">${m$(r.earn, 'inv-pos')}</td><td>${pill(r)}</td></tr>`).join('')}</tbody>${foot(' colspan="3"', `<td class="r">${m$(o.earn, 'inv-pos')}</td><td></td>`)}</table></div>${rows.length > shown ? `<div class="lazy-more"><button class="btn sm" data-more>Show More (${rows.length - shown} Left)</button></div>` : ''}`
      : `<div class="card">${(inv.cats || []).length + (inv.prods || []).length ? `<p class="muted" style="margin:0">No Sales For This Investor In This Period.</p>` : '<p class="muted" style="margin:0 0 10px">No Categories Or Products Chosen Yet, So Sales Do Not Count For This Investor.</p><button class="btn sm primary" data-ed>Choose Categories And Products</button>'}</div>`}
      ${c.rows.length ? `<h3 class="inv-h">Older Investments</h3><div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Invested In</th><th class="r">Amount</th><th>Return</th><th class="r">Profit</th><th></th></tr></thead><tbody>${c.rows.map(r => `<tr><td>${esc(IX.fmtD(r.date, 'DD MMM YYYY'))}</td><td>${oldLbl(r)}${r.closed ? ' <span class="tag">Closed</span>' : ''}</td><td class="r">${m$(r.amount)}</td><td>${esc(r.pct)}% ${r.auto ? 'Of Sale Profit' : 'On Amount'}</td><td class="r">${m$(r.profit)}</td><td class="r"><button class="btn sm ghost" data-ei="${r.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : ''}
      <h3 class="inv-h">Payouts</h3>${(inv.payouts || []).length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Type</th><th>Note</th><th class="r">Amount</th><th></th></tr></thead><tbody>${inv.payouts.slice().sort((a, b) => b.date.localeCompare(a.date)).map(p => `<tr><td>${esc(IX.fmtD(p.date, 'DD MMM YYYY'))}</td><td>${p.type === 'capital' ? 'Capital Returned' : 'Profit Paid'}</td><td>${esc(p.note || '')}</td><td class="r">${m$(num(p.amount))}</td><td class="r"><button class="btn sm ghost danger" data-dp="${p.id}" aria-label="Remove Payout"><svg class="i"><use href="#i-trash"/></svg></button></td></tr>`).join('')}</tbody></table></div>` : '<p class="dim">No Payouts Recorded.</p>'}`;
  };
  v.onclick = async e => { const b = e.target.closest('button'); if (b) { const d = b.dataset; if (d.per) { period = d.per; shown = 60; return draw(); } if (d.ed !== undefined) return IX.editInvestor(id); if (d.pay !== undefined) return payout(id); if (d.more !== undefined) { shown += 200; return draw(); } if (d.ei) return IX.editInvestment(id, d.ei);
      if (d.dp && await IX.confirm('Remove Payout?', 'This Payout Record Will Be Deleted.', 'Remove')) { const o = IX.clone(IX.get('investors', id)); o.payouts = o.payouts.filter(p => p.id !== d.dp); IX.save('investors', o); } return; }
    const tr = e.target.closest('tr[data-doc]'); if (tr) IX.viewDoc(tr.dataset.doc); };
  IX.onData = draw; draw();
});

/* ---------- investor form ---------- */
const words = n => { const f = x => String(IX.round(x, 2)); return n >= 1e7 ? f(n / 1e7) + ' Crore' : n >= 1e5 ? f(n / 1e5) + ' Lakh' : ''; };
IX.editInvestor = (id, after) => {
  const inv = id ? IX.clone(IX.get('investors', id)) : { name: '', phone: '', amount: 0, defPct: '', notes: '', investments: [], payouts: [] };
  const had = id ? IX.invCalc(IX.get('investors', id)) : null; const oldAmt = had ? had.all - num(inv.amount) : 0;
  let cats = IX.clone(inv.cats || []), prods = IX.clone(inv.prods || []); let open = '', qy = '';
  const m = IX.modal({ title: id ? 'Edit Investor' : 'New Investor', size: 'wide', body: `<div class="fg c2 inv-form">
    <div class="f"><label for="ivN">Investor Name *</label><input class="in" id="ivN" value="${esc(inv.name)}" placeholder="Enter Full Name" autocomplete="off"></div>
    <div class="f"><label for="ivP">Mobile No</label><input class="in" id="ivP" type="tel" value="${esc(inv.phone || '')}" placeholder="03XX XXXXXXX"></div>
    <div class="f"><label for="ivA">Investment Amount (${esc(IX.S.settings.symbol)})</label><input class="in" id="ivA" inputmode="decimal" value="${num(inv.amount) ? esc(num(inv.amount).toLocaleString('en-US')) : ''}" placeholder="500,000"><small class="dim" id="ivW"></small></div>
    <div class="f"><label for="ivD">Default Profit %</label><div class="row" style="flex-wrap:nowrap"><input class="in" id="ivD" inputmode="decimal" value="${esc(inv.defPct || '')}" placeholder="40">${[30, 40, 50].map(n => `<button class="btn inv-q" type="button" data-q="${n}">${n}%</button>`).join('')}</div><small class="dim" id="ivH"></small></div>
    <div class="f"><label>Categories</label><div id="ivC"></div></div><div class="f"><label>Products</label><div id="ivR"></div></div>
    <p class="muted span2" style="margin:0;font-size:13px" id="ivO">Product % Is Used First, Then Category %, Then Default %.</p>
    <div class="f"><label for="ivS">Count Sales From</label><input class="in" id="ivS" type="date" value="${esc(inv.since || IX.today())}"></div><div class="f"><label for="ivT">Notes</label><input class="in" id="ivT" value="${esc(inv.notes || '')}"></div>
    ${id && (inv.terms || []).length ? '<p class="muted span2" style="margin:0;font-size:13px">A Changed % Applies To New Sales Only. Past Earnings Stay The Same.</p>' : ''}</div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>${id ? 'Save Changes' : 'Save Investor'}</button>` });
  const E = k => m.querySelector('#' + k); const goods = IX.S.products.filter(p => !p.service || prods.some(x => x.pid === p.id)); const def = () => pctIn(E('ivD').value) ?? 0;
  const catOf = pid => { const p = IX.get('products', pid); if (!p) return null; for (const c of IX.pcats(p)) { const x = cats.find(y => low(y.name) === low(c)); if (x) return x; } return null; };
  const hints = () => { const a = num(E('ivA').value); E('ivW').textContent = [words(a) && words(a) + (IX.S.settings.symbol === 'Rs' ? ' Rupees' : ''), oldAmt > 0 ? `Plus ${IX.money(oldAmt)} In Older Investments` : ''].filter(Boolean).join(' · ');
    const d = def(); E('ivH').textContent = d ? `On Every ${IX.money(10000, { d: 0 })} Profit, Investor Gets ${IX.money(d * 100, { d: 0 })}` : 'Pick One Or Type Any Percentage'; m.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', num(b.dataset.q) === d)); };
  const inherit = (kind, x) => { if (kind === 'p') { const c = catOf(x.pid); if (c && pctIn(c.pct) !== null) return [num(c.pct), 'Category %']; } return [def(), 'Default %']; };
  const picked = (kind, arr) => arr.map((x, i) => { const [v, from] = inherit(kind, x); const own = pctIn(x.pct) !== null; return `<div class="inv-row" data-kind="${kind}" data-i="${i}"><div class="grow"><b>${esc(x.name)}</b><small class="${own ? 'inv-pos' : 'dim'}">${own ? 'Own %' : 'Same As ' + from}</small></div><input class="in sm ${own ? 'own' : ''}" inputmode="decimal" aria-label="Profit % For ${esc(x.name)}" value="${own ? esc(num(x.pct)) : ''}" placeholder="${esc(v)}"><span>%</span><button class="btn sm ghost" type="button" data-rm aria-label="Remove ${esc(x.name)}"><svg class="i"><use href="#i-x"/></svg></button></div>`; }).join('');
  const options = kind => { const k = low(qy); if (kind === 'c') { const n = IX.catCounts('products'); return IX.catList('products').filter(c => low(c).includes(k)).map(c => ({ id: c, l: c, h: `${n[c] || 0} Product${n[c] === 1 ? '' : 's'}`, on: cats.some(x => low(x.name) === low(c)) })); }
    const out = []; for (const p of goods) { if (!low(p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '') + ' ' + IX.pcats(p).join(' ')).includes(k)) continue; const c = catOf(p.id); out.push({ id: p.id, l: p.name, h: c ? 'Already In ' + c.name : IX.pcats(p)[0], on: prods.some(x => x.pid === p.id) }); if (out.length >= 80) break; } return out; };
  const optHTML = kind => options(kind).map(o => `<label class="inv-opt"><input type="checkbox" data-o="${esc(o.id)}" ${o.on ? 'checked' : ''}><span class="grow">${esc(o.l)}</span><small class="dim">${esc(o.h)}</small></label>`).join('') || '<p class="dim" style="margin:0;padding:12px">Nothing Found.</p>';
  const drawBox = kind => { const arr = kind === 'c' ? cats : prods; const box = E(kind === 'c' ? 'ivC' : 'ivR'); const what = kind === 'c' ? 'Categories' : 'Products';
    box.innerHTML = `<button class="in inv-pick" type="button" data-open="${kind}" aria-expanded="${open === kind}"><span>${arr.length ? arr.length + ' Selected, Add More' : 'Choose ' + what}</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      ${open === kind ? `<div class="inv-pop"><div style="padding:8px"><input class="in sm" data-find placeholder="Search ${what}" aria-label="Search ${what}" value="${esc(qy)}"></div><div class="inv-list">${optHTML(kind)}</div><div class="inv-pf"><span class="dim">${arr.length} Selected</span><button class="btn sm primary" type="button" data-open="${kind}">Done</button></div></div>` : ''}
      <div class="inv-rows">${picked(kind, arr)}</div>`; };
  const draw = () => { drawBox('c'); drawBox('p'); hints(); E('ivO').hidden = !(cats.length + prods.length); }; draw();
  const labels = () => { for (const r of m.querySelectorAll('.inv-row')) { const x = (r.dataset.kind === 'c' ? cats : prods)[+r.dataset.i]; const [v, from] = inherit(r.dataset.kind, x); const own = pctIn(x.pct) !== null; const inp = r.querySelector('input'); inp.placeholder = v; inp.classList.toggle('own', own); const s = r.querySelector('small'); s.textContent = own ? 'Own %' : 'Same As ' + from; s.className = own ? 'inv-pos' : 'dim'; } };
  m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.q) { E('ivD').value = d.q; hints(); labels(); }
    else if (d.open) { open = open === d.open ? '' : d.open; qy = ''; draw(); if (open) m.querySelector('[data-find]').focus(); }
    else if (d.rm !== undefined) { const r = b.closest('.inv-row'); (r.dataset.kind === 'c' ? cats : prods).splice(+r.dataset.i, 1); draw(); } });
  m.addEventListener('input', e => { const t = e.target;
    if (t.id === 'ivA') { const raw = t.value.replace(/[^\d.]/g, ''); if (!/\.\d*$/.test(raw)) t.value = raw ? num(raw).toLocaleString('en-US') : ''; hints(); }
    else if (t.id === 'ivD') { if (num(t.value) > 100) t.value = 100; hints(); labels(); }
    else if (t.dataset.find !== undefined) { qy = t.value; t.closest('.inv-pop').querySelector('.inv-list').innerHTML = optHTML(open); }
    else if (t.closest('.inv-row')) { const r = t.closest('.inv-row'); if (num(t.value) > 100) t.value = 100; (r.dataset.kind === 'c' ? cats : prods)[+r.dataset.i].pct = t.value.trim() === '' ? null : num(t.value); labels(); } });
  m.addEventListener('change', e => { const o = e.target.dataset.o; if (o === undefined) return; if (open === 'c') { const i = cats.findIndex(x => low(x.name) === low(o)); i >= 0 ? cats.splice(i, 1) : cats.push({ name: o, pct: null }); } else { const i = prods.findIndex(x => x.pid === o); i >= 0 ? prods.splice(i, 1) : prods.push({ pid: o, name: (IX.get('products', o) || {}).name || 'Product', pct: null }); }
    const top = m.querySelector('.inv-list').scrollTop; draw(); m.querySelector('.inv-list').scrollTop = top; });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await IX.confirm('Delete Investor?', `${inv.name} And All Their Earnings And Payouts Will Be Removed.`, 'Delete')) { m.close(); IX.remove('investors', id); IX.go('investors'); } });
  const save = () => {
    const name = E('ivN').value.trim(); if (!name) { IX.toast('Enter The Investor Name.', 'err'); E('ivN').focus(); return; }
    const t = { defPct: def(), cats, prods };
    const over = clash(t, id); if (over) { IX.toast(`${over.name}: Investors Would Get ${IX.round(over.sum, 2)}% In Total. Keep It At 100% Or Less.`, 'err'); return; }
    Object.assign(inv, { name, phone: E('ivP').value.trim(), amount: num(E('ivA').value), notes: E('ivT').value.trim(), since: E('ivS').value || IX.today(), ...t });
    const key = x => JSON.stringify([num(x.defPct), (x.cats || []).map(c => [low(c.name), pctIn(c.pct)]), (x.prods || []).map(c => [c.pid, pctIn(c.pct)])]);
    const terms = inv.terms = inv.terms || []; const last = terms[terms.length - 1];
    if (!last) { if (cats.length + prods.length) terms.push({ at: Date.now(), ...IX.clone(t) }); }
    else if (key(last) !== key(t)) { /* no sale used the last % yet: correct it in place, otherwise start a new one from now */
      if (!had.led.some(r => r.ti === terms.length - 1)) terms[terms.length - 1] = { at: last.at, ...IX.clone(t) }; else terms.push({ at: Date.now(), ...IX.clone(t) }); }
    const s = IX.save('investors', inv); m.close(); IX.toast(cats.length + prods.length ? 'Investor Saved' : 'Saved. Choose Categories Or Products So Sales Count.'); after ? after(s) : IX.viewInvestor(s.id); };
  m.querySelector('[data-ok]').onclick = save;
  m.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault(); if (e.target.dataset.find === undefined && e.target.type !== 'checkbox') save(); });
};
/* two investors may share a product, each with their own %, but never more than 100% together */
function clash(t, id) {
  const me = compile(t); const others = IX.S.investors.filter(v => v.id !== id && (v.cats || v.prods)).map(v => compile(v)); if (!others.length) return null;
  for (const p of IX.S.products) { const c = IX.pcats(p); const mine = rateIn(me, p.id, c); if (mine === null) continue; const sum = others.reduce((a, o) => a + (rateIn(o, p.id, c) || 0), mine); if (sum > 100.0001) return { name: p.name, sum }; }
  return null;
}
/* a renamed category keeps its investors, for old sales and new ones */
IX.renameInvestorCat = (old, nw) => { const hit = IX.S.investors.filter(v => [v, ...(v.terms || [])].some(t => (t.cats || []).some(c => low(c.name) === low(old))));
  for (const v of hit) for (const t of [v, ...(v.terms || [])]) for (const c of t.cats || []) if (low(c.name) === low(old)) { c.aka = [...new Set([...(c.aka || []), old])]; c.name = nw; }
  if (hit.length) IX.saveMany('investors', hit); };

IX.editInvestment = (invId, invtId) => {
  const inv = IX.clone(IX.get('investors', invId)); const x = invtId ? inv.investments.find(i => i.id === invtId) : { id: IX.uid('i'), date: IX.today(), amount: 0, basis: 'category', cat: '', pid: '', units: 0, lot: 0, mode: 'sales', pct: inv.defPct || 0, note: '' };
  const prods = IX.S.products.filter(p => !p.service);
  const m = IX.modal({ title: invtId ? 'Edit Investment' : 'Add Investment', size: 'wide', body: `<p class="muted" style="margin:0 0 12px;font-size:13px">Investor: <b>${esc(inv.name)}</b></p><div class="fg c2">
    <div class="f"><label>Date</label><input class="in" data-k="date" type="date" value="${esc(x.date)}"></div><div class="f"><label>Invested In</label><select class="in" data-k="basis"><option value="general">General (No Specific Item)</option><option value="category">A Category</option><option value="product">Specific Product(s)</option></select></div>
    <div class="f" id="fcat"><label>Category</label><input class="in" data-k="cat" list="iCL" value="${esc(x.cat || '')}" placeholder="E.g. Laptops"><datalist id="iCL">${IX.catList('products').map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="f" id="fprod" hidden><label>Product</label><input class="in" data-k="pname" list="iPL" value="${esc(x.pname || (IX.get('products', x.pid) || {}).name || '')}" placeholder="Start Typing A Product Name"><datalist id="iPL">${prods.slice(0, 4000).map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></div>
    <div class="f"><label>Amount Invested *</label><input class="in" data-k="amount" type="number" step="any" value="${esc(x.amount || '')}"></div>
    <div class="f" id="funits" hidden><label>Units Funded By Investor</label><input class="in" data-k="units" type="number" step="any" value="${esc(x.units || '')}"></div>
    <div class="f" id="flot" hidden><label>Total Units In The Lot <span class="dim" style="font-weight:500">(E.g. 10 Ordered, 5 Funded)</span></label><input class="in" data-k="lot" type="number" step="any" value="${esc(x.lot || '')}"></div>
    <div class="f" id="fmode" hidden><label>Return Type</label><select class="in" data-k="mode"><option value="sales">Share Of Actual Sale Profit</option><option value="fixed">Fixed % On Amount</option></select></div>
    <div class="f"><label id="lpct">Profit Return %</label><input class="in" data-k="pct" type="number" step="any" value="${esc(x.pct || '')}"></div>
    <div class="f span2"><label>Note</label><input class="in" data-k="note" value="${esc(x.note || '')}"></div>
    <label class="switch span2"><input type="checkbox" id="iclosed" ${x.closed ? 'checked' : ''}>Investment Closed (Capital Is Back)</label></div>
    <div class="sum-box" id="ipv" style="margin-top:12px"></div>`,
    foot: `${invtId ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save Investment</button>` });
  const g = k => m.querySelector(`[data-k=${k}]`); g('basis').value = x.basis; g('mode').value = x.mode || 'sales';
  const rateFor = c => { const r = (inv.catRates || []).find(r => r.cat.toLowerCase() === String(c).toLowerCase()); return r ? r.pct : inv.defPct || 0; };
  const prodByName = () => prods.find(p => p.name.toLowerCase() === g('pname').value.trim().toLowerCase());
  let pctTouched = !!invtId; g('pct').addEventListener('input', () => pctTouched = true);
  const show = () => { const b = g('basis').value; m.querySelector('#fcat').hidden = b !== 'category'; m.querySelector('#fprod').hidden = b !== 'product'; m.querySelector('#funits').hidden = b !== 'product'; m.querySelector('#flot').hidden = b !== 'product'; m.querySelector('#fmode').hidden = b !== 'product';
    const sales = b === 'product' && g('mode').value === 'sales'; m.querySelector('#lpct').textContent = sales ? 'Investor’s Share Of Sale Profit %' : 'Profit Return % On Amount'; };
  const preview = () => { const b = g('basis').value; const pct = num(g('pct').value), amt = num(g('amount').value); let txt;
    if (b === 'product' && g('mode').value === 'sales') { const p = prodByName(); const u = num(g('units').value), lot = num(g('lot').value) || u; txt = `<div><span>Investor Owns</span><span>${esc(u)} Of ${esc(lot)} Units${p ? ' · ' + esc(p.name) : ''}</span></div><div><span>Profit Is Calculated From Real Sales</span><span>${pct}% To Investor</span></div>`; }
    else txt = `<div><span>Expected Profit</span><b class="money">${esc(IX.money(amt * pct / 100))}</b></div><div><span>Capital + Profit</span><span class="money">${esc(IX.money(amt + amt * pct / 100))}</span></div>`;
    m.querySelector('#ipv').innerHTML = txt; };
  m.addEventListener('input', e => { const k = e.target.dataset.k; if (k === 'cat' && !pctTouched) g('pct').value = rateFor(g('cat').value) || '';
    if (k === 'pname') { const p = prodByName(); if (p && !pctTouched) g('pct').value = rateFor(IX.pcats(p)[0]) || g('pct').value; if (p && !num(g('units').value) && num(g('amount').value) && num(p.cost)) { g('units').value = Math.round(num(g('amount').value) / num(p.cost) * 100) / 100 || ''; } }
    show(); preview(); });
  m.addEventListener('change', () => { show(); preview(); }); show(); preview();
  m.querySelector('[data-c]').onclick = () => { m.close(); IX.viewInvestor(invId); };
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (!await IX.confirm('Delete Investment?', 'This Investment Record Will Be Removed.', 'Delete')) return; inv.investments = inv.investments.filter(i => i.id !== invtId); IX.save('investors', inv); m.close(); IX.viewInvestor(invId); });
  m.querySelector('[data-ok]').onclick = () => {
    const o = { id: x.id, date: g('date').value || IX.today(), basis: g('basis').value, amount: num(g('amount').value), pct: num(g('pct').value), note: g('note').value.trim(), closed: m.querySelector('#iclosed').checked };
    if (!(o.amount > 0) && !(o.basis === 'product' && num(g('units').value) > 0)) { IX.toast('Enter The Amount Invested.', 'err'); g('amount').focus(); return; }
    if (o.basis === 'category') { o.cat = g('cat').value.trim(); if (!o.cat) { IX.toast('Choose A Category.', 'err'); g('cat').focus(); return; } }
    if (o.basis === 'product') { const p = prodByName(); if (!p) { IX.toast('Pick A Product From The List.', 'err'); g('pname').focus(); return; } o.pid = p.id; o.pname = p.name; o.units = num(g('units').value); o.lot = num(g('lot').value) || o.units; o.mode = g('mode').value; if (!o.units) { IX.toast('Enter The Units The Investor Funded.', 'err'); g('units').focus(); return; } }
    inv.investments = inv.investments || []; const i = inv.investments.findIndex(r => r.id === o.id); if (i >= 0) inv.investments[i] = o; else inv.investments.push(o);
    IX.save('investors', inv); m.close(); IX.toast('Investment Saved'); IX.viewInvestor(invId); };
};

function payout(invId) {
  const inv = IX.get('investors', invId); const c = IX.invCalc(inv);
  const m = IX.modal({ title: 'Record Payout', body: `<p class="muted" style="margin:0 0 12px;font-size:13px">${esc(inv.name)} · Can Pay Now ${esc(IX.money(c.due))} · Pending ${esc(IX.money(c.pending))} · Capital Not Yet Returned ${esc(IX.money(c.capLeft))}</p><div class="fg c2"><div class="f"><label>Date</label><input class="in" id="pd" type="date" value="${IX.today()}"></div><div class="f"><label>Type</label><select class="in" id="pt"><option value="profit">Profit Paid</option><option value="capital">Capital Returned</option></select></div>
    <div class="f"><label>Amount *</label><input class="in" id="pa" type="number" step="any" value="${c.due > 0 ? IX.round(c.due, 2) : ''}"></div><div class="f"><label>Note</label><input class="in" id="pn" placeholder="E.g. Bank Transfer"></div></div>`, foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Save Payout</button>' });
  m.querySelector('#pt').onchange = e => { m.querySelector('#pa').value = IX.round(e.target.value === 'capital' ? c.capLeft : c.due, 2) || ''; };
  m.querySelector('[data-c]').onclick = () => { m.close(); IX.viewInvestor(invId); };
  const ok = () => { const a = num(m.querySelector('#pa').value); if (!(a > 0)) { IX.toast('Enter The Payout Amount.', 'err'); return; } const o = IX.clone(inv); o.payouts = (o.payouts || []).concat({ id: IX.uid('o'), date: m.querySelector('#pd').value || IX.today(), type: m.querySelector('#pt').value, amount: a, note: m.querySelector('#pn').value.trim() }); IX.save('investors', o); m.close(); IX.toast('Payout Recorded'); IX.viewInvestor(invId); };
  m.querySelector('[data-ok]').onclick = ok; m.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
}

/* investors created before the server knew this record type are pushed once more so nothing stays local-only */
setTimeout(() => { try { if (!localStorage.getItem('invoxa.invsync1') && IX.S.investors.length && IX.Account && IX.Account.license) { for (const x of IX.S.investors) IX.Store.queue('investors', x); localStorage.setItem('invoxa.invsync1', '1'); } } catch (e) {} }, 15000);
}
