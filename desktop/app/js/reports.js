/* INVOXA dashboard + reports */
{
const IX = window.IX; const { $, $$, esc, num } = IX;
const T = IX.DOC_TYPES;
const live = d => !d.void && d.status !== 'draft';
const salesDocs = () => IX.S.docs.filter(d => live(d) && ['invoice', 'receipt', 'credit'].includes(d.type));
const sign = d => (d.type === 'credit' || d.type === 'preturn') ? -1 : 1;
const monthKey = s => s.slice(0, 7);
const lastMonths = n => { const out = []; const d = new Date(); d.setDate(1); for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push([`${x.getFullYear()}-${IX.pad(x.getMonth() + 1)}`, IX.MON[x.getMonth()]]); } return out; };

/* ================= DASHBOARD ================= */
const PERIODS = { month: ['This Month', 'lastmonth', 'Vs Last Month'], quarter: ['This Quarter', 'lastquarter', 'Vs Last Quarter'], year: ['This Year', 'lastyear', 'Vs Last Year'] };
const ini = n => esc(String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase());
const AV = ['#e7f6ee:#077e4d', '#e8f0fd:#2d6cdf', '#efecfe:#6a55f0', '#fdf3dc:#a96d00', '#fdece8:#c63c25'];
const avs = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) | 0; const [b, f] = AV[Math.abs(h) % AV.length].split(':'); return `background:${b};color:${f}`; };
const delta = (a, b) => { if (!b) return a ? '<span class="delta">New</span>' : '<span class="delta flat">—</span>'; const p = (a - b) / Math.abs(b) * 100; return `<span class="delta ${p < -0.5 ? 'neg' : p > 0.5 ? '' : 'flat'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%</span>`; };
IX.route('dashboard', v => {
  const s = IX.S.settings; const t = IX.today();
  const per = PERIODS[s.dashPeriod] ? s.dashPeriod : 'month'; const [plabel, prevKey, vsTxt] = PERIODS[per];
  const [ps, pe] = IX.rangeDates(per); const [qs, qe] = IX.rangeDates(prevKey);
  const sd = salesDocs(); const inR = (d, a, b) => d >= a && d <= b;
  const rev = (a, b) => sd.reduce((x, d) => x + (inR(d.date, a, b) ? sign(d) * IX.calc(d).total : 0), 0);
  const cogs = (a, b) => sd.reduce((x, d) => x + (inR(d.date, a, b) ? sign(d) * IX.calc(d).cost : 0), 0);
  const exp = (a, b) => IX.S.expenses.reduce((y, x) => y + (inR(x.date, a, b) ? num(x.amount) : 0), 0);
  const col = (a, b) => IX.S.docs.reduce((x, d) => x + (T[d.type]?.sale && d.type !== 'credit' && !d.void ? (d.payments || []).reduce((y, p) => y + (inR(p.date || '', a, b) ? num(p.amount) : 0), 0) : 0), 0);
  const revP = rev(ps, pe), revQ = rev(qs, qe), colP = col(ps, pe), colQ = col(qs, qe), expP = exp(ps, pe), expQ = exp(qs, qe);
  const profP = revP - cogs(ps, pe) - expP + IX.otherIncome(ps, pe), profQ = revQ - cogs(qs, qe) - expQ + IX.otherIncome(qs, qe);
  const open = sd.filter(d => d.type !== 'credit' && IX.calc(d).due > 0.004);
  const outstanding = open.reduce((x, d) => x + IX.calc(d).due, 0);
  const overdueDocs = open.filter(d => IX.status(d) === 'overdue'); const overdue = overdueDocs.reduce((x, d) => x + IX.calc(d).due, 0);
  const months = lastMonths(12); const mk = new Map(months.map(([k], i) => [k, i]));
  const revS = months.map(() => 0), expS = months.map(() => 0), colS = months.map(() => 0);
  for (const d of sd) { const i = mk.get(monthKey(d.date || '')); if (i !== undefined) revS[i] += sign(d) * IX.calc(d).total; }
  for (const x of IX.S.expenses) { const i = mk.get(monthKey(x.date || '')); if (i !== undefined) expS[i] += num(x.amount); }
  for (const d of IX.S.docs) { if (live(d) && d.type === 'bill') { const i = mk.get(monthKey(d.date || '')); if (i !== undefined) expS[i] += IX.calc(d).total; }
    if (T[d.type]?.sale && d.type !== 'credit' && !d.void) for (const p of d.payments || []) { const i = mk.get(monthKey(p.date || '')); if (i !== undefined) colS[i] += num(p.amount); } }
  const st = { paid: 0, sent: 0, partial: 0, overdue: 0 }; for (const d of sd) { if (d.type === 'credit') continue; const x = IX.status(d); if (x in st) st[x] += IX.calc(d).total; }
  const custTotals = {}; for (const d of sd) { if (!inR(d.date, ps, pe)) continue; const n = IX.party(d).name || 'Walk-In'; custTotals[n] = (custTotals[n] || 0) + sign(d) * IX.calc(d).total; }
  const topC = Object.entries(custTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const prodTotals = {}; for (const d of sd) { if (!inR(d.date, ps, pe)) continue; const c = IX.calc(d); for (const [i, it] of (d.items || []).entries()) { const k = it.name || '—'; prodTotals[k] = (prodTotals[k] || 0) + sign(d) * c.lines[i].total; } }
  const topP = Object.entries(prodTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const recent = IX.S.docs.filter(d => T[d.type]?.sale).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 6);
  const alerts = IX.alerts();
  const name = (s.company.name || '').trim(); const firstName = name && !/^your/i.test(name) ? name.split(' ')[0] : '';
  const hr = new Date().getHours(); const greet = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
  const fresh = !IX.hasLocalData();
  const setup = [['Business Details', !!(s.company.name && !/^your/i.test(s.company.name) && s.company.phone), "settings"], ['Add A Product', IX.S.products.length > 0, 'products'], ['Add A Customer', IX.S.customers.length > 0, 'customers'], ['Create An Invoice', IX.S.docs.length > 0, 'invoices']];
  const setupLeft = setup.filter(x => !x[1]).length;
  const sym = s.symbol || s.currency;
  const kpis = [
    ['Sales', revP, 'chart', '', delta(revP, revQ) + `<span>${vsTxt}</span>`, IX.spark(revS, '#0a9d61')],
    ['Collected', colP, 'cash', 'blue', delta(colP, colQ) + `<span>${vsTxt}</span>`, IX.spark(colS, '#2d6cdf')],
    ['Outstanding', outstanding, 'wallet', overdue > 0 ? 'coral' : 'amber', overdue > 0 ? `<b class="neg">${esc(IX.short(overdue))}</b><span>Overdue · ${overdueDocs.length} Invoice${overdueDocs.length === 1 ? '' : 's'}</span>` : `<span>${open.length} Open Invoice${open.length === 1 ? '' : 's'}</span>`, ''],
    ['Net Profit', profP, 'star', 'violet', delta(profP, profQ) + `<span>After Costs & Expenses</span>`, '']
  ];
  const lst = (rows, emptyTxt) => rows.length ? `<div class="list">${rows.join('')}</div>` : `<p class="dim" style="margin:6px 0 2px;font-size:13px">${emptyTxt}</p>`;

  v.innerHTML = `
  <div class="dash-h">
    <div><div class="dim" style="font-size:13px;font-weight:600">${greet}${firstName ? ', ' + esc(firstName) : ''} · ${esc(IX.fmtD(t, 'DD MMM YYYY'))}</div><h1 style="margin-top:4px">Business Overview</h1></div>
    <div class="row"><div class="seg" id="perSeg">${Object.entries(PERIODS).map(([k, [l]]) => `<button data-per="${k}" class="${k === per ? 'on' : ''}">${l}</button>`).join('')}</div>
    <button class="btn primary" data-act="new-invoice"><svg class="i"><use href="#i-plus"/></svg><span>New Invoice</span></button></div>
  </div>
  ${setupLeft && !s.hideSetup ? `<div class="welcome"><div><h2>${fresh ? 'Welcome To INVOXA — Let’s Set Up Your Desk' : 'Finish Setting Up Your Desk'}</h2><p>Everything Works Offline And Is Saved On This Device. Complete These Steps To Send Your First Invoice.</p>
    <div class="steps">${setup.map(([l, done, r]) => `<a class="step ${done ? 'done' : ''}" href="#${r}"><i></i>${l}</a>`).join('')}</div></div>
    <div class="row">${fresh ? '<button class="btn" data-sample><span>Load Sample Data</span></button>' : ''}<button class="btn ghost sm" data-hidesetup>Hide</button></div></div>` : ''}
  <div class="quick">
    ${[['new-invoice', 'New Invoice', 'Bill A Customer', 'doc', ''], ['pos', 'Quick POS', 'Counter Sale', 'scan', 'blue'], ['new-quote', 'Quotation', 'Send A Price Quote', 'receipt', 'violet'], ['new-customer', 'Customer', 'Add A Contact', 'users', 'amber'], ['new-product', 'Product', 'Add To Stock', 'box', ''], ['new-expense', 'Expense', 'Record Spending', 'wallet', 'coral']]
      .map(([a, l, sub, ic, c]) => `<button class="qa ${c}" data-q="${a}"><span class="qi"><svg class="i"><use href="#i-${ic}"/></svg></span><span>${l}<small>${sub}</small></span></button>`).join('')}
  </div>
  <div class="grid g4">
    ${kpis.filter(k => k[0] !== 'Net Profit' || IX.can('profit')).map(([l, n, ic, cls, sub, sp]) => `<div class="card kpi ${cls}"><div class="lbl"><span class="dot"><svg class="i"><use href="#i-${ic}"/></svg></span>${l} <span class="dim" style="margin-left:auto;font-size:11.5px">${l === 'Outstanding' ? 'All Time' : plabel}</span></div><div class="val money">${esc(IX.money(n))}</div><div class="chg">${sub}</div>${sp}</div>`).join('')}
  </div>
  <div class="dash-main">
    <div class="card"><div class="card-h"><div><h3>Sales & Spending</h3><p>Last 12 Months · ${esc(sym)}</p></div><div class="legend"><span><i style="background:#0a9d61"></i>Sales</span><span><i style="background:#2d6cdf"></i>Collected</span><span><i style="background:#e5482f"></i>Spending</span></div></div><div class="fig" id="c1" style="min-height:280px"></div></div>
    <div class="card"><div class="card-h"><div><h3>Money Snapshot</h3><p>Where Your Sales Stand</p></div></div>
      <div class="fig" id="c2" style="min-height:170px"></div>
      <div class="cash" style="margin-top:14px">
        ${[['Paid', st.paid, '#0a9d61', 'var(--mist)', 'check'], ['Unpaid', st.sent, '#2d6cdf', 'var(--blue-s)', 'clock'], ['Part Paid', st.partial, '#d48a00', 'var(--amber-s)', 'wallet'], ['Overdue', st.overdue, '#e5482f', 'var(--coral-s)', 'alert']]
          .map(([l, val, c, bg, ic]) => `<div class="cash-row"><span class="ic" style="background:${bg};color:${c}"><svg class="i"><use href="#i-${ic}"/></svg></span><div class="grow"><small>${l}</small><b>${esc(IX.money(val))}</b></div></div>`).join('')}
      </div></div>
  </div>
  <div class="dash-2">
    <div class="card"><div class="card-h"><div><h3>Recent Sales</h3><p>Latest Invoices And Receipts</p></div><a href="#invoices" class="btn ghost sm"><span>View All</span><svg class="i"><use href="#i-arrow"/></svg></a></div>
      ${lst(recent.map(d => { const c = IX.calc(d); const p = IX.party(d); const stt = IX.status(d); return `<div class="li" data-doc="${d.id}"><span class="li-av" style="${avs(p.name)}">${ini(p.name)}</span><div class="li-t"><b>${esc(p.name || 'Walk-In Customer')}</b><small>${esc(d.number)} · ${esc(IX.fmtD(d.date))}</small></div><div class="li-r"><b>${esc(IX.money(c.total))}</b><span class="pill ${stt}">${esc(IX.statusLabel(stt))}</span></div></div>`; }), 'No Sales Yet — Your Invoices Will Show Here.')}</div>
    <div class="card"><div class="card-h"><div><h3>Needs Attention</h3><p>Overdue, Low Stock And Expiry</p></div>${alerts.length ? `<span class="pill overdue">${alerts.length}</span>` : ''}</div>
      ${alerts.length ? `<div style="display:grid;gap:8px;max-height:330px;overflow:auto">${alerts.slice(0, 6).map(alertRow).join('')}</div>${alerts.length > 6 ? `<button class="btn sm" style="margin-top:10px;width:100%" data-allalerts><span>See All ${alerts.length}</span></button>` : ''}` : `<div class="empty" style="padding:22px 10px"><h3 style="font-size:15px">All Clear</h3><p style="margin:0;font-size:13px">Nothing Overdue Or Running Low.</p></div>`}</div>
    <div class="card"><div class="card-h"><div><h3>Top Performers</h3><p>${plabel}</p></div><div class="seg" id="topSeg"><button class="on" data-top="c">Customers</button><button data-top="p">Products</button></div></div>
      <div id="topC">${lst(topC.map(([n, val]) => `<div class="hbar"><span>${esc(n)}</span><b class="money">${esc(IX.money(val))}</b><div class="t"><i style="width:${topC[0][1] > 0 ? Math.max(2, val / topC[0][1] * 100) : 0}%"></i></div></div>`), 'No Customer Sales In This Period.')}</div>
      <div id="topP" hidden>${lst(topP.map(([n, val]) => `<div class="hbar"><span>${esc(n)}</span><b class="money">${esc(IX.money(val))}</b><div class="t"><i style="width:${topP[0][1] > 0 ? Math.max(2, val / topP[0][1] * 100) : 0}%;background:#6a55f0"></i></div></div>`), 'No Product Sales In This Period.')}</div></div>
  </div>`;
  IX.lineChart($('#c1', v), months.map(m => m[1]), [{ name: 'Sales', color: '#0a9d61', values: revS, area: true }, { name: 'Collected', color: '#2d6cdf', values: colS, w: 2 }, { name: 'Spending', color: '#e5482f', values: expS, dash: true, w: 2 }]);
  IX.donut($('#c2', v), [{ name: 'Paid', value: st.paid, color: '#0a9d61' }, { name: 'Unpaid', value: st.sent, color: '#2d6cdf' }, { name: 'Part Paid', value: st.partial, color: '#d48a00' }, { name: 'Overdue', value: st.overdue, color: '#e5482f' }],
    [IX.short(st.paid + st.sent + st.partial + st.overdue), 'Total Billed']);
  v.addEventListener('click', e => {
    const go = e.target.closest('[data-go]'); if (go) return IX.go(go.dataset.go);
    const r = e.target.closest('[data-doc]'); if (r) return IX.viewDoc(r.dataset.doc);
    const p = e.target.closest('[data-prod]'); if (p) return IX.editProduct(p.dataset.prod);
    const q = e.target.closest('[data-q]'); if (q) { const k = q.dataset.q; return k === 'new-invoice' ? IX.newDoc('invoice') : k === 'new-quote' ? IX.newDoc('quote') : k === 'pos' ? IX.go('pos') : k === 'new-customer' ? IX.editParty('customers') : k === 'new-product' ? IX.editProduct() : IX.editExpense(); }
    const pb = e.target.closest('[data-per]'); if (pb) { IX.saveSettings({ dashPeriod: pb.dataset.per }); return IX.render(); }
    const tb = e.target.closest('[data-top]'); if (tb) { $$('#topSeg button', v).forEach(b => b.classList.toggle('on', b === tb)); $('#topC', v).hidden = tb.dataset.top !== 'c'; $('#topP', v).hidden = tb.dataset.top !== 'p'; return; }
    if (e.target.closest('[data-sample]')) { IX.loadSample(); return IX.render(); }
    if (e.target.closest('[data-hidesetup]')) { IX.saveSettings({ hideSetup: true }); return IX.render(); }
    if (e.target.closest('[data-allalerts]')) return IX.alertsPanel();
  });
  IX.dashApply(v); IX.onData = () => IX.render();
});
function alertRow(a) {
  if (a.kind === 'note') return `<div class="alert-it click" data-go="${esc(a.go)}" style="cursor:pointer"><span class="ic" style="background:var(--${a.bad ? 'coral' : 'violet'}-s);color:var(--${a.bad ? 'coral' : 'violet'})"><svg class="i" style="width:16px"><use href="#i-${a.icon || 'bell'}"/></svg></span><div class="grow"><b>${esc(a.title)}</b><div class="dim" style="font-size:12px">${esc(a.sub || '')}</div></div></div>`;
  if (a.kind === 'cheque') return `<div class="alert-it click" data-go="cheques" style="cursor:pointer"><span class="ic" style="background:var(--amber-s);color:var(--amber)"><svg class="i" style="width:16px"><use href="#i-receipt"/></svg></span><div class="grow"><b>Cheque ${esc(a.c.no)} ${a.days > 0 ? 'Tomorrow' : a.days === 0 ? 'Today' : 'Date Passed'}</b><div class="dim" style="font-size:12px">${a.c.dir === 'in' ? 'From' : 'To'} ${esc(a.c.party)} · ${esc(IX.money(a.c.amount))}</div></div></div>`;
  if (a.kind === 'overdue' || a.kind === 'billdue') { const c = IX.calc(a.doc); return `<div class="alert-it click" data-doc="${a.doc.id}" style="cursor:pointer"><span class="ic" style="background:var(--coral-s);color:var(--coral)"><svg class="i" style="width:16px"><use href="#i-bell"/></svg></span><div class="grow"><b>${esc(a.doc.number)}</b> ${a.kind === 'billdue' ? 'Bill To Pay' : 'Overdue'} ${a.days} Day${a.days === 1 ? '' : 's'}<div class="dim" style="font-size:12px">${esc(IX.party(a.doc).name || '')} · ${esc(IX.money(a.late ? a.late.amount : c.due))}${a.late ? ' Installment' : ''}</div></div></div>`; }
  if (a.kind === 'stock') return `<div class="alert-it" data-prod="${a.p.id}" style="cursor:pointer"><span class="ic" style="background:var(--amber-s);color:var(--amber)"><svg class="i" style="width:16px"><use href="#i-box"/></svg></span><div class="grow"><b>${esc(a.p.name)}</b><div class="dim" style="font-size:12px">${a.q <= 0 ? 'Out Of Stock' : 'Only ' + IX.fmtN(a.q, 0) + ' Left'} · Reorder Soon</div></div></div>`;
  return `<div class="alert-it" data-prod="${a.p.id}" style="cursor:pointer"><span class="ic" style="background:var(--violet-s);color:var(--violet)"><svg class="i" style="width:16px"><use href="#i-bell"/></svg></span><div class="grow"><b>${esc(a.p.name)}</b><div class="dim" style="font-size:12px">${a.days < 0 ? 'Expired ' + (-a.days) + ' Days Ago' : 'Expires In ' + a.days + ' Days'}</div></div></div>`;
}
IX.alertsPanel = () => {
  const al = IX.alerts(); const seen = { ...IX.seenKeys() }; const fresh = a => !seen[IX.alertKey(a)]; const show = al.slice().sort((a, b) => fresh(b) - fresh(a)); IX.seeAll();
  const m = IX.modal({ title: 'Alerts & Reminders', size: 'wide', body: al.length ? `<div style="display:grid;gap:8px">${show.map(a => fresh(a) ? alertRow(a).replace('class="alert-it', 'class="alert-it new') : alertRow(a)).join('')}</div>
    ${al.some(a => a.kind === 'overdue') ? `<div class="card" style="margin-top:14px;background:var(--mist);border:0"><b>Automatic Reminders</b><p class="muted" style="margin:6px 0 10px">Send A Polite WhatsApp Reminder To Every Overdue Customer With A Phone Number.</p><div style="display:grid;gap:6px">${al.filter(a => a.kind === 'overdue').map(a => { const p = IX.party(a.doc); return p.phone ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(IX.waNumber(p.phone))}?text=${encodeURIComponent(`Assalam-o-Alaikum ${p.name}, a gentle reminder that ${a.late ? 'the installment for bill' : 'invoice'} ${a.doc.number} of ${IX.money(a.late ? a.late.amount : IX.calc(a.doc).due)} was due on ${IX.fmtD(a.late ? a.late.date : a.doc.due)}. Kindly arrange payment. Thank you! — ${IX.S.settings.company.name}`)}"><svg class="i"><use href="#i-whatsapp"/></svg>Remind ${esc(p.name)} · ${esc(a.doc.number)}</a>` : ''; }).join('')}</div></div>` : ''}`
    : IX.empty('All Clear', 'No Overdue Invoices, Low Stock Or Expiring Products.') });
  m.addEventListener('click', e => { const go = e.target.closest('[data-go]'); if (go) { m.close(); return IX.go(go.dataset.go); } const r = e.target.closest('[data-doc]'); if (r) { m.close(); IX.viewDoc(r.dataset.doc); } const p = e.target.closest('[data-prod]'); if (p) { m.close(); IX.editProduct(p.dataset.prod); } });
};

/* ================= REPORTS ================= */
const REPORTS = [
  ['sales', 'Sales Summary', 'Sales'], ['customer', 'Sales By Customer', 'Sales'], ['product', 'Sales By Product & Profit', 'Sales'], ['category', 'Sales By Category', 'Sales'], ['salesperson', 'Sales By Salesperson', 'Sales'], ['branch', 'Sales By Branch', 'Sales'], ['daily', 'Daily Cash Report', 'Sales'],
  ['aging', 'Receivables Aging', 'Money'], ['payments', 'Payments Received', 'Money'], ['payables', 'Payables (Bills To Pay)', 'Money'], ['tax', 'Tax Summary', 'Money'], ['pl', 'Profit & Loss', 'Money'],
  ['expenses', 'Expenses By Category', 'Spending'], ['purchases', 'Purchases By Supplier', 'Spending'],
  ['inventory', 'Inventory Valuation', 'Stock'], ['lowstock', 'Low Stock & Expiry', 'Stock'], ['movement', 'Stock Movement', 'Stock']
];
IX.route('reports', v => {
  let cur = 'sales', range = 'month', from = '', to = '';
  v.innerHTML = `<div class="page-h"><div><h1>Reports</h1><p>Pick A Report And A Period, Export To PDF Or CSV.</p></div></div>
  <div class="set-layout"><div class="set-nav" id="rn">${['Sales', 'Money', 'Spending', 'Stock'].map(g => `<div class="nav-h">${g}</div>` + REPORTS.filter(r => r[2] === g).map(([k, l]) => `<button data-r="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')).join('')}</div>
  <div><div class="card" style="margin-bottom:14px"><div class="row"><h3 id="rt" class="grow"></h3>
    <select class="in sm" id="rr" style="width:auto">${[['today', 'Today'], ['week', 'This Week'], ['month', 'This Month'], ['lastmonth', 'Last Month'], ['quarter', 'This Quarter'], ['lastquarter', 'Last Quarter'], ['year', 'This Year'], ['lastyear', 'Last Year'], ['30', 'Last 30 Days'], ['90', 'Last 90 Days'], ['365', 'Last 12 Months'], ['all', 'All Time'], ['custom', 'Custom Range']].map(([k, l]) => `<option value="${k}" ${k === range ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <input class="in sm" type="date" id="rf" hidden style="width:auto"><input class="in sm" type="date" id="rto" hidden style="width:auto">
    <button class="btn sm" id="rcsv">CSV</button><button class="btn sm primary" id="rpdf"><svg class="i"><use href="#i-pdf"/></svg>PDF</button></div></div>
    <div id="rk" class="grid g4" style="margin-bottom:14px"></div><div class="card" id="rcw" style="margin-bottom:14px"><div class="fig" id="rc" style="min-height:260px"></div></div><div id="rb"></div></div></div>`;
  let last = null;
  const dates = () => range === 'custom' ? [from || '0000-01-01', to || '9999-12-31'] : IX.rangeDates(range);
  const draw = () => {
    const [a, b] = dates(); const r = build(cur, a, b); last = { r, a, b };
    $('#rt', v).textContent = REPORTS.find(x => x[0] === cur)[1];
    $('#rk', v).innerHTML = (r.kpis || []).map(([l, n, f]) => `<div class="card kpi"><div class="lbl">${esc(l)}</div><div class="val ${f === 'int' ? '' : 'money'}" data-count="${n}" data-fmt="${f || 'money'}"></div></div>`).join('');
    $('#rk', v).hidden = !(r.kpis || []).length; IX.countUp($('#rk', v));
    IX.disposeCharts(); $('#rc', v).innerHTML = ''; $('#rcw', v).hidden = !r.chart;
    if (r.chart) { if (r.chart.type === 'bar') IX.barChart($('#rc', v), r.chart.labels, r.chart.series); else if (r.chart.type === 'donut') IX.donut($('#rc', v), r.chart.parts, r.chart.center); else IX.lineChart($('#rc', v), r.chart.labels, r.chart.series); }
    $('#rb', v).innerHTML = r.rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr>${r.cols.map(([h, al]) => `<th class="${al || ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row => `<tr>${row.map((c, i) => `<td class="${r.cols[i][1] || ''} ${r.cols[i][2] === 'm' ? 'money' : ''}">${esc(r.cols[i][2] === 'm' ? IX.money(c) : c)}</td>`).join('')}</tr>`).join('')}</tbody>
      ${r.foot ? `<tfoot><tr>${r.foot.map((c, i) => `<td class="${r.cols[i][1] || ''} ${r.cols[i][2] === 'm' && c !== '' ? 'money' : ''}">${esc(r.cols[i][2] === 'm' && c !== '' ? IX.money(c) : c)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>` : IX.empty('Nothing In This Period', 'Try A Wider Date Range Or Create Some Documents First.');
  };
  $('#rn', v).onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; cur = b.dataset.r; $$('#rn button', v).forEach(x => x.classList.toggle('on', x === b)); draw(); IX.sfx('tap'); };
  $('#rr', v).onchange = e => { range = e.target.value; $('#rf', v).hidden = $('#rto', v).hidden = range !== 'custom'; draw(); };
  $('#rf', v).onchange = e => { from = e.target.value; draw(); }; $('#rto', v).onchange = e => { to = e.target.value; draw(); };
  $('#rcsv', v).onclick = () => { const { r } = last; IX.saveFile(`${cur}-report-${IX.today()}.csv`, IX.toCSV([r.cols.map(c => c[0]), ...r.rows, ...(r.foot ? [r.foot] : [])]), 'text/csv'); };
  $('#rpdf', v).onclick = () => { const { r, a, b } = last; const s = IX.S.settings; IX.injectPaperCSS();
    const html = `<div class="paper t-aurora" style="width:794px;min-height:1123px;${IX.accentVars(s.accent)}"><div class="band"><div class="flex"><div>${s.company.logo ? `<div class="logo-box"><img class="logo" src="${s.company.logo}"></div>` : ''}<div class="co-name">${esc(s.company.name)}</div></div><div style="text-align:right"><div class="doc-t" style="font-size:24px">${esc(REPORTS.find(x => x[0] === cur)[1].toUpperCase())}</div><div class="meta"><span>Period</span><b>${a.startsWith('0000') ? 'All Time' : esc(IX.fmtD(a, 'DD MMM YYYY')) + ' – ' + esc(IX.fmtD(b > IX.today() ? IX.today() : b, 'DD MMM YYYY'))}</b><span>Generated</span><b>${esc(IX.fmtD(IX.today(), 'DD MMM YYYY'))}</b></div></div></div></div>
      <div class="pad">${(r.kpis || []).length ? `<div class="flex" style="flex-wrap:wrap;margin-bottom:10px">${r.kpis.map(([l, n, f]) => `<div><div class="lbl">${esc(l)}</div><div style="font:700 18px 'Space Grotesk',Arial">${esc(f === 'int' ? String(Math.round(n)) : f === 'pct' ? n.toFixed(1) + '%' : IX.money(n))}</div></div>`).join('')}</div>` : ''}
      <table class="it"><thead><tr>${r.cols.map(([h, al]) => `<th class="${al || ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row => `<tr>${row.map((c, i) => `<td class="${r.cols[i][1] || ''}">${esc(r.cols[i][2] === 'm' ? IX.money(c) : c)}</td>`).join('')}</tr>`).join('')}${r.foot ? `<tr>${r.foot.map((c, i) => `<td class="${r.cols[i][1] || ''}"><b>${esc(r.cols[i][2] === 'm' && c !== '' ? IX.money(c) : c)}</b></td>`).join('')}</tr>` : ''}</tbody></table></div>
      <div class="foot"><span>${esc(s.company.name)} · INVOXA Reports</span><span>Made By NEXORA LLC</span></div></div>`;
    IX.toPDF(html, `${cur}-report-${IX.today()}.pdf`); };
  IX.onData = draw; draw();
});

function build(k, a, b) {
  const inR = x => x >= a && x <= b; const sd = salesDocs().filter(d => inR(d.date)); const s = IX.S.settings;
  const tot = (arr, i) => arr.reduce((x, r) => x + (+r[i] || 0), 0);
  switch (k) {
    case 'sales': {
      const byM = {}; const multi = !(a.slice(0, 7) === b.slice(0, 7)) && (IX.daysBetween(a < '1900' ? '2000-01-01' : a, b) > 62);
      for (const d of sd) { const key = multi ? d.date.slice(0, 7) : d.date; const c = IX.calc(d); const g = sign(d); const o = byM[key] = byM[key] || [key, 0, 0, 0, 0, 0, 0]; o[1] += 1; o[2] += g * c.subtotal; o[3] += g * c.tax; o[4] += g * c.total; o[5] += g * c.paid; o[6] += g * c.profit; }
      const rows = Object.values(byM).sort((x, y) => x[0].localeCompare(y[0])).map(r => [multi ? IX.MON[+r[0].slice(5) - 1] + ' ' + r[0].slice(0, 4) : IX.fmtD(r[0], 'DD MMM YYYY'), r[1], r[2], r[3], r[4], r[5], r[6]]);
      return { cols: [['Period'], ['Documents', 'r'], ['Net Sales', 'r', 'm'], ['Tax', 'r', 'm'], ['Total', 'r', 'm'], ['Collected', 'r', 'm'], ['Gross Profit', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), tot(rows, 5), tot(rows, 6)],
        kpis: [['Total Sales', tot(rows, 4)], ['Collected', tot(rows, 5)], ['Gross Profit', tot(rows, 6)], ['Documents', tot(rows, 1), 'int']],
        chart: rows.length ? { type: 'bar', labels: rows.map(r => r[0].replace(/ \d{4}$/, '')), series: [{ name: 'Sales', color: '#00a862', values: rows.map(r => r[4]) }, { name: 'Profit', color: '#2f7cf6', values: rows.map(r => r[6]) }] } : null };
    }
    case 'customer': case 'salesperson': case 'branch': {
      const m = {}; for (const d of sd) { const key = k === 'customer' ? (IX.party(d).name || 'Walk-In') : k === 'branch' ? IX.branchName(d.branch) : (d.salesperson || 'Unassigned'); const c = IX.calc(d); const g = sign(d); const o = m[key] = m[key] || [key, 0, 0, 0, 0, 0]; o[1]++; o[2] += g * c.total; o[3] += g * c.paid; o[4] += g * c.due; o[5] += g * c.profit; }
      const rows = Object.values(m).sort((x, y) => y[2] - x[2]);
      return { cols: [[k === 'customer' ? 'Customer' : k === 'branch' ? 'Branch' : 'Salesperson'], ['Documents', 'r'], ['Sales', 'r', 'm'], ['Paid', 'r', 'm'], ['Balance', 'r', 'm'], ['Profit', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), tot(rows, 5)],
        chart: rows.length ? { type: 'bar', labels: rows.slice(0, 10).map(r => r[0].split(' ')[0]), series: [{ name: 'Sales', color: '#00a862', values: rows.slice(0, 10).map(r => r[2]) }, { name: 'Balance', color: '#ff5a3c', values: rows.slice(0, 10).map(r => r[4]) }] } : null };
    }
    case 'product': case 'category': {
      const m = {}; for (const d of sd) { const c = IX.calc(d); const g = sign(d); (d.items || []).forEach((it, i) => { const p = it.pid && IX.get('products', it.pid); const key = k === 'product' ? (it.name || '—') : ((p && p.category) || 'Uncategorised');
        const o = m[key] = m[key] || [key, 0, 0, 0, 0, 0]; const net = c.lines[i].total - c.lines[i].tax; const cost = num(it.qty) * num(it.cost ?? (p ? p.cost : 0)); o[1] += g * IX.sq(it); o[2] += g * net; o[3] += g * cost; o[4] += g * (net - cost); }); }
      const rows = Object.values(m).map(r => [r[0], r[1], r[2], r[3], r[4], r[2] ? (r[4] / r[2] * 100).toFixed(1) + '%' : '—']).sort((x, y) => y[2] - x[2]);
      return { cols: [[k === 'product' ? 'Product' : 'Category'], ['Qty Sold', 'r'], ['Revenue (Net)', 'r', 'm'], ['Cost', 'r', 'm'], ['Profit', 'r', 'm'], ['Margin', 'r']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), ''],
        kpis: [['Revenue', tot(rows, 2)], ['Cost Of Goods', tot(rows, 3)], ['Gross Profit', tot(rows, 4)], ['Margin', tot(rows, 2) ? tot(rows, 4) / tot(rows, 2) * 100 : 0, 'pct']],
        chart: rows.length ? { type: 'donut', parts: rows.slice(0, 8).map((r, i) => ({ name: r[0], value: Math.max(0, r[2]), color: ['#00a862', '#2f7cf6', '#f2a900', '#ff5a3c', '#7a5cff', '#0f766e', '#be185d', '#64748b'][i] })), center: [IX.short(tot(rows, 2)), 'Revenue'] } : null };
    }
    case 'daily': {
      const m = {}; for (const d of IX.S.docs) for (const p of d.payments || []) { if (!inR(p.date) || !T[d.type].sale) continue; const key = p.method || 'Other'; const o = m[key] = m[key] || [key, 0, 0]; o[1]++; o[2] += sign(d) * num(p.amount); }
      const rows = Object.values(m).sort((x, y) => y[2] - x[2]);
      return { cols: [['Payment Method'], ['Transactions', 'r'], ['Amount', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2)], kpis: [['Cash In', tot(rows, 2)], ['Transactions', tot(rows, 1), 'int']],
        chart: rows.length ? { type: 'donut', parts: rows.map((r, i) => ({ name: r[0], value: Math.max(0, r[2]), color: ['#00a862', '#2f7cf6', '#f2a900', '#ff5a3c', '#7a5cff', '#0f766e', '#be185d', '#64748b', '#19d27f'][i % 9] })), center: [IX.short(tot(rows, 2)), 'Collected'] } : null };
    }
    case 'aging': {
      const t = IX.today(); const m = {};
      for (const d of salesDocs().filter(d => d.type !== 'credit')) { const c = IX.calc(d); if (c.due <= .004) continue; const n = IX.party(d).name || 'Walk-In'; const o = m[n] = m[n] || [n, 0, 0, 0, 0, 0, 0]; const age = d.due ? IX.daysBetween(d.due, t) : 0;
        const col = age <= 0 ? 1 : age <= 30 ? 2 : age <= 60 ? 3 : age <= 90 ? 4 : 5; o[col] += c.due; o[6] += c.due; }
      const rows = Object.values(m).sort((x, y) => y[6] - x[6]);
      return { cols: [['Customer'], ['Not Due', 'r', 'm'], ['1–30 Days', 'r', 'm'], ['31–60 Days', 'r', 'm'], ['61–90 Days', 'r', 'm'], ['90+ Days', 'r', 'm'], ['Total', 'r', 'm']], rows, foot: ['Total', ...[1, 2, 3, 4, 5, 6].map(i => tot(rows, i))],
        kpis: [['Total Receivable', tot(rows, 6)], ['Overdue', tot(rows, 2) + tot(rows, 3) + tot(rows, 4) + tot(rows, 5)], ['90+ Days', tot(rows, 5)], ['Customers', rows.length, 'int']],
        chart: rows.length ? { type: 'bar', labels: ['Not Due', '1–30', '31–60', '61–90', '90+'], series: [{ name: 'Due', color: '#ff5a3c', values: [1, 2, 3, 4, 5].map(i => tot(rows, i)) }] } : null };
    }
    case 'payments': {
      const rows = []; for (const d of IX.S.docs) for (const p of d.payments || []) if (inR(p.date) && T[d.type].sale) rows.push([IX.fmtD(p.date, 'DD MMM YYYY'), d.number, IX.party(d).name || '—', p.method || '', p.ref || '', sign(d) * num(p.amount)]);
      rows.sort((x, y) => x[0].localeCompare(y[0]));
      return { cols: [['Date'], ['Document'], ['Customer'], ['Method'], ['Reference'], ['Amount', 'r', 'm']], rows, foot: ['Total', '', '', '', '', tot(rows, 5)], kpis: [['Received', tot(rows, 5)], ['Payments', rows.length, 'int']] };
    }
    case 'payables': {
      const rows = IX.S.docs.filter(d => live(d) && d.type === 'bill').map(d => ({ d, c: IX.calc(d) })).filter(x => x.c.due > .004).map(({ d, c }) => [d.number, IX.party(d).name || '—', IX.fmtD(d.date, 'DD MMM YYYY'), d.due ? IX.fmtD(d.due, 'DD MMM YYYY') : '—', IX.statusLabel(IX.status(d)), c.total, c.due]);
      return { cols: [['Bill'], ['Supplier'], ['Date'], ['Due'], ['Status'], ['Total', 'r', 'm'], ['Balance', 'r', 'm']], rows, foot: ['Total', '', '', '', '', tot(rows, 5), tot(rows, 6)], kpis: [['You Owe', tot(rows, 6)], ['Bills', rows.length, 'int']] };
    }
    case 'tax': {
      const m = {};
      for (const d of IX.S.docs.filter(d => live(d) && inR(d.date) && ['invoice', 'receipt', 'credit', 'bill', 'preturn'].includes(d.type))) { const c = IX.calc(d); const sale = T[d.type].sale; const g = sign(d);
        for (const [n, val] of Object.entries(c.taxBy)) { const o = m[n] = m[n] || [n, 0, 0, 0]; if (sale) o[1] += g * val; else o[2] += g * val; } }
      const expTax = IX.S.expenses.filter(x => inR(x.date)).reduce((y, x) => y + num(x.tax), 0); if (expTax) { m['Expenses (Input)'] = ['Expenses (Input)', 0, expTax, 0]; }
      const rows = Object.values(m).map(r => [r[0], r[1], r[2], r[1] - r[2]]);
      return { cols: [['Tax'], ['Collected On Sales', 'r', 'm'], ['Paid On Purchases', 'r', 'm'], ['Net Payable', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3)], kpis: [['Output Tax', tot(rows, 1)], ['Input Tax', tot(rows, 2)], ['Net Tax Payable', tot(rows, 3)]] };
    }
    case 'pl': {
      const sales = sd.reduce((x, d) => x + sign(d) * (IX.calc(d).subtotal + IX.calc(d).fees + IX.calc(d).ship), 0);
      const cogs = sd.reduce((x, d) => x + sign(d) * IX.calc(d).cost, 0);
      const exps = {}; for (const x of IX.S.expenses.filter(x => inR(x.date))) exps[x.category] = (exps[x.category] || 0) + num(x.amount) - num(x.tax);
      const te = Object.values(exps).reduce((x, y) => x + y, 0); const gp = sales - cogs; const oi = IX.otherIncome(a, b); const np = gp + oi - te;
      const rows = [['Revenue (Net Of Tax)', sales], ['Cost Of Goods Sold', -cogs], ['Gross Profit', gp], ...(oi ? [['Load And Wallet Commission', oi]] : []), ...Object.entries(exps).map(([k2, val]) => ['Expense · ' + k2, -val]), ['Total Expenses', -te], ['Net Profit', np]];
      return { cols: [['Line'], ['Amount', 'r', 'm']], rows, kpis: [['Revenue', sales], ['Gross Profit', gp], ['Expenses', te], ['Net Profit', np]],
        chart: { type: 'bar', labels: ['Revenue', 'COGS', 'Expenses', 'Net Profit'], series: [{ name: 'Amount', color: '#00a862', values: [sales, cogs, te, Math.max(0, np)] }] } };
    }
    case 'expenses': {
      const m = {}; for (const x of IX.S.expenses.filter(x => inR(x.date))) { const o = m[x.category] = m[x.category] || [x.category, 0, 0]; o[1]++; o[2] += num(x.amount); }
      const rows = Object.values(m).sort((x, y) => y[2] - x[2]);
      return { cols: [['Category'], ['Entries', 'r'], ['Amount', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2)], kpis: [['Total Expenses', tot(rows, 2)]],
        chart: rows.length ? { type: 'donut', parts: rows.map((r, i) => ({ name: r[0], value: r[2], color: ['#00a862', '#2f7cf6', '#f2a900', '#ff5a3c', '#7a5cff', '#0f766e', '#be185d', '#64748b', '#19d27f', '#d97706'][i % 10] })), center: [IX.short(tot(rows, 2)), 'Spent'] } : null };
    }
    case 'purchases': {
      const m = {}; for (const d of IX.S.docs.filter(d => live(d) && inR(d.date) && ['bill', 'preturn'].includes(d.type))) { const c = IX.calc(d); const n = IX.party(d).name || '—'; const o = m[n] = m[n] || [n, 0, 0, 0, 0]; const g = sign(d); o[1]++; o[2] += g * c.total; o[3] += g * c.paid; o[4] += g * c.due; }
      const rows = Object.values(m).sort((x, y) => y[2] - x[2]);
      return { cols: [['Supplier'], ['Bills', 'r'], ['Purchased', 'r', 'm'], ['Paid', 'r', 'm'], ['Balance', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4)], kpis: [['Purchased', tot(rows, 2)], ['Still Owed', tot(rows, 4)]] };
    }
    case 'inventory': {
      const sm = IX.stockMap(); const rows = IX.S.products.filter(p => !p.service).map(p => { const q = sm.get(p.id) || 0; return [p.name, p.sku || '', p.category || '', q, num(p.cost), num(p.price), q * num(p.cost), q * num(p.price)]; }).sort((x, y) => y[6] - x[6]);
      return { cols: [['Product'], ['SKU'], ['Category'], ['In Stock', 'r'], ['Cost', 'r', 'm'], ['Price', 'r', 'm'], ['Stock Value', 'r', 'm'], ['Retail Value', 'r', 'm']], rows, foot: ['Total', '', '', tot(rows, 3), '', '', tot(rows, 6), tot(rows, 7)],
        kpis: [['Stock Value', tot(rows, 6)], ['Retail Value', tot(rows, 7)], ['Potential Profit', tot(rows, 7) - tot(rows, 6)], ['Units', tot(rows, 3), 'int']] };
    }
    case 'lowstock': {
      const al = IX.alerts().filter(x => x.kind === 'stock' || x.kind === 'expiry');
      const rows = al.map(x => [x.p.name, x.kind === 'stock' ? 'Low Stock' : 'Expiry', x.kind === 'stock' ? IX.fmtN(x.q, 0) : '', x.kind === 'stock' ? String(x.p.low ?? s.lowStock) : '', x.kind === 'expiry' ? IX.fmtD(x.p.expiry, 'DD MMM YYYY') : '']);
      return { cols: [['Product'], ['Alert'], ['In Stock', 'r'], ['Alert Level', 'r'], ['Expiry']], rows };
    }
    case 'movement': {
      const m = new Map(IX.S.products.filter(p => !p.service).map(p => [p.id, [p.name, IX.openingOf(p, IX.branchOn() ? IX.branch() : ''), 0, 0, 0, 0]]));
      for (const d of IX.S.docs) { if (!live(d) || !inR(d.date)) continue; for (const it of d.items || []) { const o = m.get(it.pid); if (!o) continue; const q = IX.sq(it);
        if (d.type === 'bill') o[2] += q; else if (d.type === 'invoice' || d.type === 'receipt') o[3] += q; else if (d.type === 'credit') o[4] += q; else if (d.type === 'preturn') o[2] -= q; } }
      const sm = IX.stockMap(); const rows = [...m.entries()].map(([id, o]) => [o[0], o[1], o[2], o[3], o[4], sm.get(id) || 0]);
      return { cols: [['Product'], ['Opening', 'r'], ['Purchased', 'r'], ['Sold', 'r'], ['Returned', 'r'], ['Current Stock', 'r']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), tot(rows, 5)] };
    }
  }
  return { cols: [['—']], rows: [] };
}
}
