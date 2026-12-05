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
IX.route('dashboard', v => {
  const s = IX.S.settings; const t = IX.today(); const [ms, me] = IX.rangeDates('month'); const [ls, le] = IX.rangeDates('lastmonth');
  const sd = salesDocs();
  const rev = (a, b) => sd.filter(d => d.date >= a && d.date <= b).reduce((x, d) => x + sign(d) * IX.calc(d).total, 0);
  const exp = (a, b) => IX.S.expenses.filter(x => x.date >= a && x.date <= b).reduce((y, x) => y + num(x.amount), 0);
  const cogs = (a, b) => sd.filter(d => d.date >= a && d.date <= b).reduce((x, d) => x + sign(d) * IX.calc(d).cost, 0);
  const revM = rev(ms, me), revL = rev(ls, le); const expM = exp(ms, me);
  const outstanding = sd.filter(d => d.type !== 'credit').reduce((x, d) => x + Math.max(0, IX.calc(d).due), 0);
  const overdueDocs = sd.filter(d => IX.status(d) === 'overdue'); const overdue = overdueDocs.reduce((x, d) => x + IX.calc(d).due, 0);
  const profitM = revM - cogs(ms, me) - expM;
  const chg = revL ? (revM - revL) / revL * 100 : 0;
  const months = lastMonths(12);
  const revS = months.map(([k]) => sd.filter(d => monthKey(d.date) === k).reduce((x, d) => x + sign(d) * IX.calc(d).total, 0));
  const expS = months.map(([k]) => IX.S.expenses.filter(x => monthKey(x.date) === k).reduce((y, x) => y + num(x.amount), 0) + IX.S.docs.filter(d => live(d) && d.type === 'bill' && monthKey(d.date) === k).reduce((y, d) => y + IX.calc(d).total, 0));
  const colS = months.map(([k]) => IX.S.docs.reduce((x, d) => x + (T[d.type].sale && d.type !== 'credit' ? (d.payments || []).filter(p => monthKey(p.date) === k).reduce((a, p) => a + num(p.amount), 0) : 0), 0));
  const firstName = (s.company.name || '').split(' ')[0];
  const hr = new Date().getHours(); const greet = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
  const st = { paid: 0, sent: 0, partial: 0, overdue: 0 }; for (const d of sd) { if (d.type === 'credit') continue; const x = IX.status(d); if (x in st) st[x] += IX.calc(d).total; }
  const custTotals = {}; for (const d of sd) { const n = IX.party(d).name || 'Walk-In'; custTotals[n] = (custTotals[n] || 0) + sign(d) * IX.calc(d).total; }
  const topC = Object.entries(custTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const prodTotals = {}; for (const d of sd) for (const [i, it] of (d.items || []).entries()) { const k = it.name || '—'; prodTotals[k] = (prodTotals[k] || 0) + sign(d) * IX.calc(d).lines[i].total; }
  const topP = Object.entries(prodTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const recent = IX.S.docs.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 7);
  const alerts = IX.alerts();

  v.innerHTML = `
  <div class="hero">
    <div style="position:relative;z-index:1">
      <div style="font-size:14px;color:#8fe8bd;font-weight:600">${greet}${firstName && firstName !== 'Your' ? ', ' + esc(firstName) : ''} · ${esc(IX.fmtD(t, 'DD MMM YYYY'))}</div>
      <h1 style="margin-top:8px">${revM >= revL ? 'Sales Are Up This Month' : 'This Month So Far'}</h1>
      <div class="big money" data-count="${revM}">${esc(IX.money(revM))}</div>
      <p style="margin:0">${revL ? `${chg >= 0 ? '▲' : '▼'} ${Math.abs(chg).toFixed(1)}% Vs Last Month (${esc(IX.short(revL))}) · ` : ''}${esc(IX.money(outstanding))} Waiting To Be Collected</p>
      <div class="actions"><button class="btn primary" data-act="new-invoice"><svg class="i"><use href="#i-plus"/></svg>New Invoice</button><a class="btn" href="#pos"><svg class="i"><use href="#i-scan"/></svg>Quick POS</a><button class="btn" data-act="new-quote">New Quote</button><button class="btn" data-act="new-expense">Add Expense</button></div>
    </div>
    <div class="hero-3d" id="h3d"><div class="hero-chip" style="top:6%;right:4%"><span>Collected This Month</span><b class="money">${esc(IX.short(colS[11]))}</b></div><div class="hero-chip" style="bottom:4%;left:6%;animation-delay:-2s"><span>Paid Invoices</span><b>${sd.filter(d => IX.status(d) === 'paid').length}</b></div></div>
  </div>

  <div class="grid g4" style="margin-top:16px">
    ${[['Revenue This Month', revM, 'chart', '', IX.spark(revS)], ['Outstanding', outstanding, 'wallet', 'blue', IX.spark(colS, '#2f7cf6')], ['Overdue', overdue, 'bell', 'coral', `<div class="chg">${overdueDocs.length} Invoice${overdueDocs.length === 1 ? '' : 's'} Past Due</div>`], ['Net Profit This Month', profitM, 'cash', 'amber', `<div class="chg">After Cost Of Goods And ${esc(IX.short(expM))} Expenses</div>`]].map(([l, n, ic, cls, extra]) =>
      `<div class="card kpi tilt ${cls}"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-${ic}"/></svg></span>${l}</div><div class="val money" data-count="${n}">${esc(IX.money(n))}</div>${extra}</div>`).join('')}
  </div>

  <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);margin-top:16px" id="dg1">
    <div class="card"><div class="card-h"><h3>Revenue, Collections And Spending · Last 12 Months</h3><div class="legend"><span><i style="background:#00a862"></i>Revenue</span><span><i style="background:#2f7cf6"></i>Collected</span><span><i style="background:#ff5a3c"></i>Spending</span></div></div><div class="fig" id="c1" style="min-height:290px"></div></div>
    <div class="card"><div class="card-h"><h3>Invoice Status</h3></div><div class="fig" id="c2" style="min-height:200px"></div>
      <div class="legend" style="justify-content:center;margin-top:8px">${[['Paid', '#00a862', st.paid], ['Unpaid', '#2f7cf6', st.sent], ['Partial', '#f2a900', st.partial], ['Overdue', '#ff5a3c', st.overdue]].map(([n, c, val]) => `<span><i style="background:${c}"></i>${n} · ${esc(IX.short(val))}</span>`).join('')}</div></div>
  </div>

  <div class="grid g3" style="margin-top:16px">
    <div class="card"><div class="card-h"><h3>Top Customers</h3><a href="#customers" style="font-size:13px">View All</a></div>${topC.length ? topC.map(([n, val]) => `<div class="hbar"><span>${esc(n)}</span><b class="money">${esc(IX.money(val))}</b><div class="t"><i style="width:${topC[0][1] ? val / topC[0][1] * 100 : 0}%"></i></div></div>`).join('') : '<p class="dim">No Sales Yet.</p>'}</div>
    <div class="card"><div class="card-h"><h3>Best Sellers</h3><a href="#reports" style="font-size:13px">Reports</a></div>${topP.length ? topP.map(([n, val]) => `<div class="hbar"><span>${esc(n)}</span><b class="money">${esc(IX.money(val))}</b><div class="t"><i style="width:${topP[0][1] ? val / topP[0][1] * 100 : 0}%;background:linear-gradient(90deg,#2f7cf6,#7ab3ff)"></i></div></div>`).join('') : '<p class="dim">No Sales Yet.</p>'}</div>
    <div class="card"><div class="card-h"><h3>Needs Attention</h3><span class="tag">${alerts.length}</span></div><div style="display:grid;gap:8px;max-height:300px;overflow:auto">${alerts.length ? alerts.slice(0, 8).map(alertRow).join('') : '<div class="empty" style="padding:20px"><h3 style="font-size:16px">All Clear</h3><p style="margin:0">No Overdue Invoices Or Stock Alerts.</p></div>'}</div></div>
  </div>

  <div class="card" style="margin-top:16px"><div class="card-h"><h3>Recent Activity</h3><a href="#invoices" style="font-size:13px">All Invoices</a></div>
    ${recent.length ? `<div class="tbl-wrap" style="border:0"><table class="tbl stack"><thead><tr><th>Document</th><th>Party</th><th>Date</th><th>Status</th><th class="r">Amount</th></tr></thead><tbody>${recent.map(d => `<tr class="click" data-doc="${d.id}"><td><b>${esc(d.number)}</b> <span class="tag">${esc(T[d.type].label)}</span></td><td>${esc(IX.party(d).name || '—')}</td><td>${esc(IX.fmtD(d.date, 'DD MMM YYYY'))}</td><td>${IX.pill(IX.status(d))}</td><td class="r money">${esc(IX.money(IX.calc(d).total))}</td></tr>`).join('')}</tbody></table></div>`
      : IX.empty('Your Desk Is Ready', 'Create An Invoice, Add A Product Or Load Sample Data From Settings To Explore.', '<button class="btn primary" data-act="new-invoice">Create First Invoice</button>')}</div>`;
  if (innerWidth < 1000) $('#dg1', v).style.gridTemplateColumns = 'minmax(0,1fr)';
  IX.lineChart($('#c1', v), months.map(m => m[1]), [{ name: 'Revenue', color: '#00a862', values: revS, area: true }, { name: 'Collected', color: '#2f7cf6', values: colS }, { name: 'Spending', color: '#ff5a3c', values: expS, dash: true, w: 2 }]);
  IX.donut($('#c2', v), [{ name: 'Paid', value: st.paid, color: '#00a862' }, { name: 'Unpaid', value: st.sent, color: '#2f7cf6' }, { name: 'Partial', value: st.partial, color: '#f2a900' }, { name: 'Overdue', value: st.overdue, color: '#ff5a3c' }],
    [String(sd.filter(d => d.type !== 'credit').length), 'Sales Documents']);
  v.addEventListener('click', e => { const r = e.target.closest('[data-doc]'); if (r) IX.viewDoc(r.dataset.doc); const p = e.target.closest('[data-prod]'); if (p) IX.editProduct(p.dataset.prod); });
  setTimeout(() => { const h = $('#h3d', v); if (h && h.isConnected && !IX.fx3d.start(h)) h.innerHTML += `<svg viewBox="0 0 120 120" style="width:70%;max-width:220px;display:block;margin:20px auto;filter:drop-shadow(0 20px 40px rgba(0,0,0,.5));animation:float 5s ease-in-out infinite"><use href="#ix-mark"/></svg>`; }, 30);
  IX.onData = () => IX.render();
});
function alertRow(a) {
  if (a.kind === 'overdue' || a.kind === 'billdue') { const c = IX.calc(a.doc); return `<div class="alert-it click" data-doc="${a.doc.id}" style="cursor:pointer"><span class="ic" style="background:rgba(255,90,60,.12);color:var(--coral)"><svg class="i" style="width:16px"><use href="#i-bell"/></svg></span><div class="grow"><b>${esc(a.doc.number)}</b> ${a.kind === 'billdue' ? 'Bill To Pay' : 'Overdue'} ${a.days} Day${a.days === 1 ? '' : 's'}<div class="dim" style="font-size:12px">${esc(IX.party(a.doc).name || '')} · ${esc(IX.money(c.due))}</div></div></div>`; }
  if (a.kind === 'stock') return `<div class="alert-it" data-prod="${a.p.id}" style="cursor:pointer"><span class="ic" style="background:rgba(242,169,0,.14);color:var(--amber)"><svg class="i" style="width:16px"><use href="#i-box"/></svg></span><div class="grow"><b>${esc(a.p.name)}</b><div class="dim" style="font-size:12px">${a.q <= 0 ? 'Out Of Stock' : 'Only ' + IX.fmtN(a.q, 0) + ' Left'} · Reorder Soon</div></div></div>`;
  return `<div class="alert-it" data-prod="${a.p.id}" style="cursor:pointer"><span class="ic" style="background:rgba(122,92,255,.12);color:var(--violet)"><svg class="i" style="width:16px"><use href="#i-bell"/></svg></span><div class="grow"><b>${esc(a.p.name)}</b><div class="dim" style="font-size:12px">${a.days < 0 ? 'Expired ' + (-a.days) + ' Days Ago' : 'Expires In ' + a.days + ' Days'}</div></div></div>`;
}
IX.alertsPanel = () => {
  const al = IX.alerts();
  const m = IX.modal({ title: 'Alerts & Reminders', size: 'wide', body: al.length ? `<div style="display:grid;gap:8px">${al.map(alertRow).join('')}</div>
    ${al.some(a => a.kind === 'overdue') ? `<div class="card" style="margin-top:14px;background:var(--mist);border:0"><b>Automatic Reminders</b><p class="muted" style="margin:6px 0 10px">Send A Polite WhatsApp Reminder To Every Overdue Customer With A Phone Number.</p><div style="display:grid;gap:6px">${al.filter(a => a.kind === 'overdue').map(a => { const p = IX.party(a.doc); return p.phone ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(String(p.phone).replace(/\D/g, '').replace(/^0/, '92'))}?text=${encodeURIComponent(`Assalam-o-Alaikum ${p.name}, a gentle reminder that invoice ${a.doc.number} of ${IX.money(IX.calc(a.doc).due)} was due on ${IX.fmtD(a.doc.due)}. Kindly arrange payment. Thank you! — ${IX.S.settings.company.name}`)}"><svg class="i"><use href="#i-whatsapp"/></svg>Remind ${esc(p.name)} · ${esc(a.doc.number)}</a>` : ''; }).join('')}</div></div>` : ''}`
    : IX.empty('All Clear', 'No Overdue Invoices, Low Stock Or Expiring Products.') });
  m.addEventListener('click', e => { const r = e.target.closest('[data-doc]'); if (r) { m.close(); IX.viewDoc(r.dataset.doc); } const p = e.target.closest('[data-prod]'); if (p) { m.close(); IX.editProduct(p.dataset.prod); } });
};

/* ================= REPORTS ================= */
const REPORTS = [
  ['sales', 'Sales Summary', 'Sales'], ['customer', 'Sales By Customer', 'Sales'], ['product', 'Sales By Product & Profit', 'Sales'], ['category', 'Sales By Category', 'Sales'], ['salesperson', 'Sales By Salesperson', 'Sales'], ['daily', 'Daily Cash Report', 'Sales'],
  ['aging', 'Receivables Aging', 'Money'], ['payments', 'Payments Received', 'Money'], ['payables', 'Payables (Bills To Pay)', 'Money'], ['tax', 'Tax Summary', 'Money'], ['pl', 'Profit & Loss', 'Money'],
  ['expenses', 'Expenses By Category', 'Spending'], ['purchases', 'Purchases By Supplier', 'Spending'],
  ['inventory', 'Inventory Valuation', 'Stock'], ['lowstock', 'Low Stock & Expiry', 'Stock'], ['movement', 'Stock Movement', 'Stock']
];
IX.route('reports', v => {
  let cur = 'sales', range = 'month', from = '', to = '';
  v.innerHTML = `<div class="page-h"><div><h1>Reports</h1><p>16 Live Reports — Pick A Period, Export To PDF Or CSV.</p></div></div>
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
    case 'customer': case 'salesperson': {
      const m = {}; for (const d of sd) { const key = k === 'customer' ? (IX.party(d).name || 'Walk-In') : (d.salesperson || 'Unassigned'); const c = IX.calc(d); const g = sign(d); const o = m[key] = m[key] || [key, 0, 0, 0, 0, 0]; o[1]++; o[2] += g * c.total; o[3] += g * c.paid; o[4] += g * c.due; o[5] += g * c.profit; }
      const rows = Object.values(m).sort((x, y) => y[2] - x[2]);
      return { cols: [[k === 'customer' ? 'Customer' : 'Salesperson'], ['Documents', 'r'], ['Sales', 'r', 'm'], ['Paid', 'r', 'm'], ['Balance', 'r', 'm'], ['Profit', 'r', 'm']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), tot(rows, 5)],
        chart: rows.length ? { type: 'bar', labels: rows.slice(0, 10).map(r => r[0].split(' ')[0]), series: [{ name: 'Sales', color: '#00a862', values: rows.slice(0, 10).map(r => r[2]) }, { name: 'Balance', color: '#ff5a3c', values: rows.slice(0, 10).map(r => r[4]) }] } : null };
    }
    case 'product': case 'category': {
      const m = {}; for (const d of sd) { const c = IX.calc(d); const g = sign(d); (d.items || []).forEach((it, i) => { const p = it.pid && IX.get('products', it.pid); const key = k === 'product' ? (it.name || '—') : ((p && p.category) || 'Uncategorised');
        const o = m[key] = m[key] || [key, 0, 0, 0, 0, 0]; const net = c.lines[i].total - c.lines[i].tax; const cost = num(it.qty) * num(it.cost ?? (p ? p.cost : 0)); o[1] += g * num(it.qty); o[2] += g * net; o[3] += g * cost; o[4] += g * (net - cost); }); }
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
      const te = Object.values(exps).reduce((x, y) => x + y, 0); const gp = sales - cogs; const np = gp - te;
      const rows = [['Revenue (Net Of Tax)', sales], ['Cost Of Goods Sold', -cogs], ['Gross Profit', gp], ...Object.entries(exps).map(([k2, val]) => ['Expense · ' + k2, -val]), ['Total Expenses', -te], ['Net Profit', np]];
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
      const m = new Map(IX.S.products.filter(p => !p.service).map(p => [p.id, [p.name, num(p.opening), 0, 0, 0, 0]]));
      for (const d of IX.S.docs) { if (!live(d) || !inR(d.date)) continue; for (const it of d.items || []) { const o = m.get(it.pid); if (!o) continue; const q = num(it.qty);
        if (d.type === 'bill') o[2] += q; else if (d.type === 'invoice' || d.type === 'receipt') o[3] += q; else if (d.type === 'credit') o[4] += q; else if (d.type === 'preturn') o[2] -= q; } }
      const sm = IX.stockMap(); const rows = [...m.entries()].map(([id, o]) => [o[0], o[1], o[2], o[3], o[4], sm.get(id) || 0]);
      return { cols: [['Product'], ['Opening', 'r'], ['Purchased', 'r'], ['Sold', 'r'], ['Returned', 'r'], ['Current Stock', 'r']], rows, foot: ['Total', tot(rows, 1), tot(rows, 2), tot(rows, 3), tot(rows, 4), tot(rows, 5)] };
    }
  }
  return { cols: [['—']], rows: [] };
}
}
