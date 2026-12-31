/* INVOXA documents: lists, editor with live preview, viewer, payments, printing, POS, recurring */
{
const IX = window.IX; const { $, $$, esc, num } = IX;
const T = IX.DOC_TYPES; const live = d => !d.void && d.status !== 'draft';

/* ================= LISTS ================= */
function docList(v, types, opt) {
  let filter = opt.filter || 'all', q = '', range = 'all', limit = 120; let sort = (IX.S.settings.listSort || 'date:desc');
  v.innerHTML = `<div class="page-h"><div><h1>${esc(opt.title)}</h1><p>${esc(opt.sub)}</p></div>
    <div class="row">${opt.buttons}</div></div>
    <div class="seg" id="fseg" style="margin-bottom:12px"></div>
    <div class="row flt" style="margin-bottom:14px"><div class="search-in grow"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="q" placeholder="Search Number, Customer…" aria-label="Search"></div>
      <select class="in sm" id="rng" style="width:auto"><option value="all">All Time</option><option value="month">This Month</option><option value="lastmonth">Last Month</option><option value="quarter">This Quarter</option><option value="year">This Year</option></select>
      <select class="in sm" id="srt" style="width:auto" aria-label="Sort">${[['date:desc', 'Newest First'], ['date:asc', 'Oldest First'], ['total:desc', 'Amount: High To Low'], ['total:asc', 'Amount: Low To High'], ['due:asc', 'Due Date: Soonest'], ['bal:desc', 'Balance: Highest'], ['party:asc', 'Name: A To Z'], ['party:desc', 'Name: Z To A'], ['num:desc', 'Number: Descending'], ['num:asc', 'Number: Ascending']].map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <button class="btn sm" id="csv" aria-label="Export CSV"><svg class="i"><use href="#i-pdf"/></svg><span>Export CSV</span></button></div>
    <div id="sum" class="grid g4" style="margin-bottom:14px"></div><div id="lst"></div>`;
  const segs = opt.segs;
  const seg = $('#fseg', v); seg.innerHTML = segs.map(([k, l]) => `<button data-k="${k}" class="${k === filter ? 'on' : ''}">${l}</button>`).join('');
  seg.onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.k; $$('button', seg).forEach(x => x.classList.toggle('on', x === b)); draw(); IX.sfx('tap'); };
  let qt0; $('#q', v).oninput = e => { clearTimeout(qt0); qt0 = setTimeout(() => { q = e.target.value.toLowerCase(); limit = 120; draw(); }, 140); };
  $('#rng', v).onchange = e => { range = e.target.value; draw(); };
  const setSort = k => { sort = k; $('#srt', v).value = k; IX.S.settings.listSort = k; IX.save('settings', IX.S.settings, true); draw(); };
  $('#srt', v).value = sort; if (!$('#srt', v).value) { sort = 'date:desc'; $('#srt', v).value = sort; }
  $('#srt', v).onchange = e => setSort(e.target.value);
  const inRange = d => { if (range === 'all') return true; const [a, b] = IX.rangeDates(range); return d.date >= a && d.date <= b; };
  const rows = () => IX.S.docs.filter(d => types.includes(d.type) && inRange(d)).filter(d => {
    const st = IX.status(d); if (filter !== 'all' && !(filter === st || filter === d.type || (filter === 'unpaid' && ['sent', 'partial', 'overdue'].includes(st)))) return false;
    if (!q) return true; return (d.number + ' ' + (IX.party(d).name || '') + ' ' + (d.po || '')).toLowerCase().includes(q);
  }).sort((a, b) => {
    const [k, dir] = sort.split(':'); const m = dir === 'asc' ? 1 : -1;
    const key = d => k === 'total' ? IX.calc(d).total : k === 'bal' ? IX.calc(d).due : k === 'due' ? (d.due || '9999') : k === 'party' ? (IX.party(d).name || '').toLowerCase() : k === 'num' ? d.number : d.date;
    const x = key(a), y = key(b); let r = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
    if (!r) r = ((a.createdAt || 0) - (b.createdAt || 0)) || String(a.number).localeCompare(String(b.number), undefined, { numeric: true });
    return r * m; });
  const draw = () => {
    const list = rows(); const all = IX.S.docs.filter(d => types.includes(d.type) && inRange(d) && !d.void && d.status !== 'draft');
    const tot = all.reduce((a, d) => a + IX.calc(d).total * (d.type === 'credit' ? -1 : 1), 0);
    const paid = all.reduce((a, d) => a + IX.calc(d).paid * (d.type === 'credit' ? -1 : 1), 0);
    const od = all.filter(d => IX.status(d) === 'overdue').reduce((a, d) => a + IX.calc(d).due, 0);
    const by = (...k) => all.filter(d => k.includes(IX.status(d))).reduce((a, d) => a + IX.calc(d).total, 0); $('#sum', v).innerHTML = (types.includes('quote') ? [['Quoted Value', tot, 'doc'], ['Waiting For Answer', by('open', 'sent'), 'clock'], ['Accepted', by('accepted', 'converted'), 'check'], ['Declined', by('declined'), 'x']] : [[opt.kpi || 'Total Value', tot, 'doc'], [types.includes('bill') ? 'Paid To Suppliers' : 'Collected', paid, 'check'], [types.includes('bill') ? 'Left To Pay' : 'Outstanding', tot - paid, 'wallet'], ['Overdue', od, 'bell']]).map(([l, n, ic], i) =>
      `<div class="card kpi tilt ${i === 3 ? 'coral' : ''}"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-${ic}"/></svg></span>${l}</div><div class="val money" data-count="${n}">${esc(IX.money(n))}</div></div>`).join('');
    IX.countUp($('#sum', v));
    $('#lst', v).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr>${[['num', 'Number'], ['party', opt.party || 'Customer'], ['date', 'Date'], ['due', 'Due'], ['', 'Status'], ['total', 'Total', 'r'], ['bal', 'Balance', 'r']].map(([k, l, c]) => { const [sk, sd] = sort.split(':'); return k ? `<th class="sortable ${c || ''} ${sk === k ? 'on' : ''}" data-sort="${k}">${esc(l)}<span class="sa">${sk === k ? (sd === 'asc' ? '▲' : '▼') : '↕'}</span></th>` : `<th>${esc(l)}</th>`; }).join('')}<th></th></tr></thead><tbody>
      ${list.slice(0, limit).map(d => { const c = IX.calc(d); const st = IX.status(d); return `<tr class="click" data-id="${d.id}"><td><b>${esc(d.number)}</b>${types.length > 1 ? `<br><span class="tag">${esc(T[d.type].label)}</span>` : ''}${d.recurring?.active ? ' <span class="tag">Recurring</span>' : ''}</td><td>${esc(IX.party(d).name || '—')}</td><td>${esc(IX.fmtD(d.date, 'DD MMM YYYY'))}</td><td>${d.due ? esc(IX.fmtD(d.due, 'DD MMM YYYY')) : '—'}</td><td>${IX.pill(st)}</td><td class="r money">${esc(IX.money(c.total))}</td><td class="r money">${T[d.type].pay ? esc(IX.money(c.due)) : '—'}</td>
        <td class="r" style="white-space:nowrap">${T[d.type].sale ? `<button class="btn sm ghost wa-row" data-wa="${d.id}" title="Send On WhatsApp" aria-label="Send On WhatsApp"><svg class="i"><use href="#i-whatsapp"/></svg></button>` : ''}<button class="btn sm ghost" data-quick="${d.id}" aria-label="Quick Actions"><svg class="i"><use href="#i-dots"/></svg></button></td></tr>`; }).join('')}
      </tbody></table></div>`
      : IX.empty(opt.emptyT, opt.emptyX, `<button class="btn primary" data-new="${types[0]}"><svg class="i"><use href="#i-plus"/></svg>Create ${esc(T[types[0]].label)}</button>`);
    if (list.length > limit) IX.lazyMore($('#lst', v), list.length, limit, () => { limit += 150; draw(); });
  };
  v.addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]'); if (th) { const k = th.dataset.sort; const [sk, sd] = sort.split(':'); setSort(k + ':' + (sk === k ? (sd === 'asc' ? 'desc' : 'asc') : (['party', 'due', 'num'].includes(k) ? 'asc' : 'desc'))); return; }
    const wa = e.target.closest('[data-wa]'); if (wa) { e.stopPropagation(); IX.sendWhatsApp(wa.dataset.wa); return; }
    const qk = e.target.closest('[data-quick]'); if (qk) { e.stopPropagation(); quickMenu(qk, qk.dataset.quick); return; }
    const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewDoc(tr.dataset.id);
    const nb = e.target.closest('[data-new]'); if (nb) IX.newDoc(nb.dataset.new);
  });
  $('#csv', v).onclick = () => { const list = rows(); IX.saveFile(`${opt.title.replace(/\s/g, '-')}-${IX.today()}.csv`, IX.toCSV([['Type', 'Number', 'Party', 'Date', 'Due', 'Status', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance'], ...list.map(d => { const c = IX.calc(d); return [T[d.type].label, d.number, IX.party(d).name, d.date, d.due || '', IX.statusLabel(IX.status(d)), IX.round(c.gross), IX.round(c.discount), IX.round(c.tax), IX.round(c.total), IX.round(c.paid), IX.round(c.due)]; })]), 'text/csv'); };
  IX.onData = draw;
  draw();
  IX.selectable(v, { kind: 'docs', one: 'Document', many: 'Documents', extra: [
    { k: 'paid', l: 'Mark As Paid', fn: async ids => { let n = 0; for (const id of ids) { const d = IX.get('docs', id); if (!d || !IX.DOC_TYPES[d.type]?.pay || d.void) continue; const c = IX.calc(d); if (c.due <= 0.004) continue;
        d.payments = d.payments || []; d.payments.push({ id: IX.uid('p'), date: IX.today(), amount: IX.round(c.due, 4), method: 'Cash', ref: 'Bulk' }); IX.save('docs', d, true); n++; } IX.Store.emit('docs'); IX.toast(n ? `${n} Marked As Paid` : 'Nothing Left To Pay'); } },
    { k: 'csv', l: 'Export', fn: async ids => { const list = ids.map(i => IX.get('docs', i)).filter(Boolean); IX.saveFile(`Selected-${IX.today()}.csv`, IX.toCSV([['Type', 'Number', 'Party', 'Date', 'Due', 'Status', 'Total', 'Paid', 'Balance'], ...list.map(d => { const c = IX.calc(d); return [IX.DOC_TYPES[d.type]?.name || d.type, d.number, IX.party(d).name, d.date, d.due || '', IX.statusLabel(IX.status(d)), c.total, c.paid, c.due]; })])); } }
  ] });
}
function quickMenu(btn, id) {
  const d = IX.get('docs', id); if (!d) return; const t = T[d.type];
  const acts = [['View', () => IX.viewDoc(id)], ['Edit', () => IX.editDoc(id)], ['Print (Default)', () => IX.printDoc(d)], ['Print A4', () => IX.printDoc(d, 'a4')], ['Print Thermal', () => IX.printDoc(d, 'thermal')], ['Download PDF', () => IX.pdfDoc(d)]];
  if (t.pay && IX.calc(d).due > 0) acts.splice(2, 0, ['Record Payment', () => IX.payModal(d)]);
  acts.push(['Send On WhatsApp', () => IX.sendWhatsApp(id)], ['Duplicate', () => IX.duplicate(d)]);
  const m = IX.modal({ title: d.number, body: `<div style="display:grid;gap:6px">${acts.map((a, i) => `<button class="btn" data-i="${i}" style="justify-content:flex-start">${esc(a[0])}</button>`).join('')}</div>` });
  m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { m.close(); acts[+b.dataset.i][1](); } });
}
IX.rangeDates = (k) => {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth(); const f = IX.ymd;
  switch (k) {
    case 'today': return [IX.today(), IX.today()];
    case 'week': { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [f(s), IX.today()]; }
    case 'month': return [f(new Date(y, m, 1)), f(new Date(y, m + 1, 0))];
    case 'lastmonth': return [f(new Date(y, m - 1, 1)), f(new Date(y, m, 0))];
    case 'quarter': { const q = Math.floor(m / 3) * 3; return [f(new Date(y, q, 1)), f(new Date(y, q + 3, 0))]; }
    case 'lastquarter': { const q = Math.floor(m / 3) * 3 - 3; return [f(new Date(y, q, 1)), f(new Date(y, q + 3, 0))]; }
    case 'year': return [f(new Date(y, 0, 1)), f(new Date(y, 11, 31))];
    case 'lastyear': return [f(new Date(y - 1, 0, 1)), f(new Date(y - 1, 11, 31))];
    case '30': return [IX.addDays(IX.today(), -29), IX.today()];
    case '90': return [IX.addDays(IX.today(), -89), IX.today()];
    case '365': return [IX.addDays(IX.today(), -364), IX.today()];
    default: return ['0000-01-01', '9999-12-31'];
  }
};

IX.route('invoices', v => docList(v, ['invoice', 'receipt', 'credit', 'delivery'], {
  title: 'Invoices', sub: 'Every Sale In One Place — Invoices, Receipts, Credit Notes And Delivery Notes.', kpi: 'Total Billed', emptyT: 'No Invoices Yet', emptyX: 'Create Your First Invoice In Under A Minute.',
  buttons: `<button class="btn" data-new="receipt"><svg class="i"><use href="#i-receipt"/></svg>Sales Receipt</button><button class="btn" data-new="credit">Credit Note</button><button class="btn primary" data-new="invoice"><svg class="i"><use href="#i-plus"/></svg>New Invoice</button>`,
  segs: [['all', 'All'], ['unpaid', 'Unpaid'], ['overdue', 'Overdue'], ['partial', 'Partially Paid'], ['paid', 'Paid'], ['draft', 'Drafts'], ['receipt', 'Receipts'], ['credit', 'Credit Notes'], ['delivery', 'Delivery Notes']]
}));
IX.route('quotes', v => docList(v, ['quote', 'proforma'], {
  title: 'Quotations', sub: 'Quotes And Proforma Invoices — Convert To An Invoice With One Click.', kpi: 'Quoted Value', emptyT: 'No Quotations Yet', emptyX: 'Send A Professional Quote, Then Turn It Into An Invoice Instantly.',
  buttons: `<button class="btn" data-new="proforma">New Proforma</button><button class="btn primary" data-new="quote"><svg class="i"><use href="#i-plus"/></svg>New Quotation</button>`,
  segs: [['all', 'All'], ['open', 'Open'], ['accepted', 'Accepted'], ['declined', 'Declined'], ['converted', 'Converted'], ['quote', 'Quotations'], ['proforma', 'Proforma']]
}));
IX.route('purchases', v => docList(v, ['bill', 'po', 'preturn'], {
  title: 'Purchases', sub: 'Purchase Orders, Supplier Bills And Returns — Stock Updates Automatically.', kpi: 'Total Purchased', party: 'Supplier', emptyT: 'No Purchases Yet', emptyX: 'Record A Supplier Bill To Add Stock And Track What You Owe.',
  buttons: `<button class="btn" data-new="preturn">Purchase Return</button><button class="btn" data-new="po">Purchase Order</button><button class="btn primary" data-new="bill"><svg class="i"><use href="#i-plus"/></svg>New Purchase Bill</button>`,
  segs: [['all', 'All'], ['unpaid', 'Unpaid'], ['overdue', 'Overdue'], ['paid', 'Paid'], ['bill', 'Bills'], ['po', 'Orders'], ['preturn', 'Returns']]
}));

/* ================= EDITOR ================= */
const blankItem = () => ({ id: IX.uid('l'), pid: '', name: '', desc: '', qty: 1, unit: 'Pcs', price: 0, cost: 0, disc: 0, discType: 'pct', tax: IX.S.settings.defaultTax, sku: '' });
IX.newDoc = (type = 'invoice', preset = {}) => {
  if (IX.viewOnly()) return;
  const s = IX.S.settings; const t = T[type];
  const doc = { id: '', type, number: IX.nextNumber(type), date: IX.today(), due: t.pay || type === 'quote' ? IX.addDays(IX.today(), type === 'receipt' ? 0 : s.termsDays) : '', termsDays: type === 'receipt' ? 0 : s.termsDays,
    partyId: '', items: [blankItem()], discount: 0, discType: 'pct', shipping: 0, fees: [], notes: t.sale ? s.defaultNotes : '', terms: t.sale ? s.defaultTerms : '', payments: [], po: '', salesperson: IX.me ? IX.me.name : '', payMethod: '',
    template: s.template, accent: s.accent, custom: t.sale ? IX.billFields() : [], shipTo: '', status: 'sent', ...IX.clone(preset) };
  openEditor(doc, true);
};
IX.editDoc = id => { const d = IX.get('docs', id); if (!d || IX.viewOnly() || IX.fbrLocked(d)) return; if (d.status === 'draft' || IX.can('delete')) return openEditor(IX.clone(d), false); IX.ownerOK('delete', 'Changing A Saved Bill Needs The Owner PIN.').then(ok => ok && openEditor(IX.clone(d), false)); };
IX.duplicate = (d, asType) => { const c = IX.clone(d); delete c.id; delete c.createdAt; c.type = asType || d.type; c.number = IX.nextNumber(c.type); c.date = IX.today(); c.due = c.due ? IX.addDays(IX.today(), c.termsDays ?? IX.S.settings.termsDays) : ''; c.payments = []; c.status = 'sent'; c.converted = false; c.void = false; c.recurring = null; delete c.claims; delete c.exchangeOf; delete c.plan; delete c.tradeIn; delete c.jobId; delete c.usedBuy; delete c.branch; delete c.by; delete c.link; delete c.vt; delete c.fbr; delete c.timeIds; for (const it of c.items || []) if (c.type !== 'credit') delete it.bt; for (const it of c.items || []) if (!['credit', 'preturn', 'delivery'].includes(c.type)) delete it.imeis; if (c.type !== 'credit') for (const it of c.items || []) { delete it.pcs; delete it.damaged; } c.sourceId = d.id; openEditor(c, true); };

function openEditor(doc, isNew) {
  IX.liveDoc(doc);
  const s = IX.S.settings; let dirty = false;
  const t = () => T[doc.type];
  const typeOpts = Object.entries(T).map(([k, v]) => `<option value="${k}" ${k === doc.type ? 'selected' : ''}>${v.label}</option>`).join('');
  const m = IX.modal({ title: `${isNew ? 'New' : 'Edit'} ${t().label}`, size: 'xl', body: `<div class="editor">
    <div class="ed-form">
      <div class="card ed-sec"><div class="fg c3">
        <div class="f"><label>Document Type</label><select class="in" id="eType">${typeOpts}</select></div>
        <div class="f"><label>Number</label><input class="in" id="eNum" value="${esc(doc.number)}"></div>
        <div class="f"><label>Date</label><input class="in" type="date" id="eDate" value="${esc(doc.date)}"></div>
        <div class="f"><label id="eDueL">Payment Terms</label><select class="in" id="eTerms"><option value="0">Due On Receipt</option>${[7, 14, 15, 30, 45, 60, 90].map(n => `<option value="${n}">Net ${n} Days</option>`).join('')}<option value="custom">Custom Date</option></select></div>
        <div class="f"><label>Due / Valid Until</label><input class="in" type="date" id="eDue" value="${esc(doc.due)}"></div>
        <div class="f"><label>PO / Reference</label><input class="in" id="ePo" value="${esc(doc.po)}" placeholder="Optional"></div>
      </div></div>

      <div class="card ed-sec"><h4><svg class="i"><use href="#i-users"/></svg><span id="ePartyL">Customer</span></h4>
        <div class="f"><input class="in" id="eParty" placeholder="Search Or Type A New Name…" autocomplete="off"></div>
        <div id="ePartyBox" class="sm muted" style="margin-top:8px"></div>
        <div class="row" style="margin-top:8px"><label class="switch"><input type="checkbox" id="eShipT" ${doc.shipTo ? 'checked' : ''}>Different Shipping Address</label></div>
        <textarea class="in" id="eShip" placeholder="Shipping Address" ${doc.shipTo ? '' : 'hidden'}>${esc(doc.shipTo || '')}</textarea>
      </div>

      <div class="card ed-sec"><h4><svg class="i"><use href="#i-box"/></svg>Items<span class="grow"></span>
        <span class="search-in" style="width:220px"><svg class="i"><use href="#i-scan"/></svg><input class="in sm" id="eScan" placeholder="Scan Or Type Code"></span></h4>
        <div class="items-h"><span>Item</span><span>Qty</span><span>Price</span><span class="disc">Disc %</span><span class="tax">Tax</span><span></span></div>
        <div class="items" id="eItems"></div>
        <div class="row" style="margin-top:10px"><button class="btn sm" id="eAdd"><svg class="i"><use href="#i-plus"/></svg>Add Item</button><button class="btn sm ghost" id="eAddMany">Add From Products</button>${IX.feat('bundles') && IX.S.bundles.some(b => b.active !== false) ? '<button class="btn sm ghost" id="eBun">Add Bundle</button>' : ''}</div>
      </div>
      <div class="card ed-sec" id="eTrade" hidden></div>

      <div class="card ed-sec"><h4>Discount, Fees & Totals</h4>
        <div class="fg c3">
          <div class="f"><label>Discount</label><div class="row" style="flex-wrap:nowrap"><input class="in" id="eDisc" type="number" step="any" value="${esc(doc.discount)}"><select class="in" id="eDiscT" style="width:90px"><option value="pct">%</option><option value="flat">${esc(s.symbol)}</option></select></div></div>
          <div class="f"><label>Shipping</label><input class="in" id="eShipAmt" type="number" step="any" value="${esc(doc.shipping)}"></div>
          <div class="f"><label>Salesperson</label><input class="in" id="eSales" value="${esc(doc.salesperson)}" list="spList"><datalist id="spList">${s.salespeople.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
        </div>${IX.me && !IX.can('price') ? '<p class="dim" style="margin:8px 0 0;font-size:13px">You Can Not Change Prices Or Give Discount.</p>' : IX.me && IX.can('price') ? `<p class="dim" style="margin:8px 0 0;font-size:13px">You Can Give Up To ${num(IX.me.maxDisc)}% Discount.</p>` : ''}
        <div class="lbl" style="font-size:13px;font-weight:600;color:var(--ink2);margin:12px 0 6px">Quick Fees</div>
        <div class="row" id="eFees"></div>
        <div class="row" style="margin-top:10px"><label class="switch"><input type="checkbox" id="eIncl" ${(doc.taxInclusive ?? s.taxInclusive) ? 'checked' : ''}>Prices Include Tax</label><label class="switch"><input type="checkbox" id="eRound" ${(doc.roundTotal ?? s.auto.roundTotal) ? 'checked' : ''}>Round Total</label></div>
        <div class="sum-box card" style="margin-top:12px;background:var(--card2)" id="eSum"></div>
      </div>

      <div class="card ed-sec"><h4>Notes & Terms</h4><div class="fg c2"><div class="f"><label>Notes</label><textarea class="in" id="eNotes">${esc(doc.notes)}</textarea></div><div class="f"><label>Terms & Conditions</label><textarea class="in" id="eTermsT">${esc(doc.terms)}</textarea></div></div>
        <div class="lbl" style="font-size:13px;font-weight:600;color:var(--ink2);margin:12px 0 6px">Custom Fields</div><div id="eCustom" class="fg"></div><button class="btn sm ghost" id="eAddCF"><svg class="i"><use href="#i-plus"/></svg>Add Custom Field</button>
      </div>

      <div class="card ed-sec" id="ePaySec"><h4><svg class="i"><use href="#i-cash"/></svg>Payments</h4><div id="ePays"></div>
        <div class="fg c3"><label class="switch spanall"><input type="checkbox" id="ePaid">${isNew ? 'Payment Received Now' : 'Add A New Payment'}</label>
        <div class="f"><label>Payment Date</label><input class="in" id="ePayD" type="date" value="${isNew ? esc(doc.date) : IX.today()}"></div>
        <div class="f"><label>Amount Received</label><input class="in" id="ePayAmt" type="number" step="any" placeholder="Full Amount"></div>
        <div class="f"><label>Method</label><select class="in" id="ePayM">${s.payMethods.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>
        <div class="f"><label>Cash Tendered (Change Calc)</label><input class="in" id="eTender" type="number" step="any" value="${esc(doc.tendered || '')}"></div></div>
      </div>

      <div class="card ed-sec" id="eRecSec"><h4><svg class="i"><use href="#i-repeat"/></svg>Recurring (Auto-Create)</h4>
        <div class="fg c3"><label class="switch spanall"><input type="checkbox" id="eRec" ${doc.recurring?.active ? 'checked' : ''}>Create This Invoice Automatically On A Schedule</label>
        <div class="f"><label>Repeat Every</label><select class="in" id="eRecF">${[['weekly', 'Week'], ['monthly', 'Month'], ['quarterly', 'Quarter'], ['yearly', 'Year']].map(([k, l]) => `<option value="${k}" ${doc.recurring?.freq === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="f"><label>Next Invoice Date</label><input class="in" type="date" id="eRecN" value="${esc(doc.recurring?.next || IX.addMonths(doc.date, 1))}"></div>
        <div class="f"><label>Ends On (Optional)</label><input class="in" type="date" id="eRecE" value="${esc(doc.recurring?.end || '')}"></div></div>
      </div>
    </div>

    <div class="ed-prev">
      <div class="card ed-sec" style="margin-bottom:12px"><div class="prev-tools"><b style="font-family:var(--f1)">Design</b><span class="grow"></span>
        <div class="seg" id="ePM"><button data-m="a4" class="on">A4 Paper</button><button data-m="thermal">Thermal</button></div></div>
        <div class="tpl-pick" id="eTpl"></div>
        <div class="row" style="margin-top:10px"><div class="sw" id="eSw"></div><input type="color" class="in" id="eAcc" value="${esc(doc.accent || s.accent)}" aria-label="Custom Colour"></div>
      </div>
      <div class="paper-wrap" id="ePW"><div class="paper-scale" id="ePS"></div></div>
    </div></div>`,
    foot: `<span class="grow dim" id="eHint" style="align-self:center;font-size:13px">Ctrl+S Saves · Live Preview Updates As You Type</span>
      <button class="btn" data-a="draft">Save Draft</button><button class="btn" data-a="pdf"><svg class="i"><use href="#i-pdf"/></svg>Save & PDF</button>
      <button class="btn" data-a="${IX.defaultPrintKind() === 'thermal' ? 'print' : 'thermal'}"><svg class="i"><use href="#i-${IX.defaultPrintKind() === 'thermal' ? 'print' : 'receipt'}"/></svg>Save & ${IX.defaultPrintKind() === 'thermal' ? 'A4' : 'Thermal'}</button><button class="btn" data-a="dprint"><svg class="i"><use href="#i-${IX.defaultPrintKind() === 'thermal' ? 'receipt' : 'print'}"/></svg>Save & Print (${IX.defaultPrintKind() === 'thermal' ? 'Thermal' : 'A4'})</button>
      <button class="btn primary" data-a="save"><svg class="i"><use href="#i-check"/></svg>Save</button>`,
    onClose: () => { document.removeEventListener('keydown', ks); ro.disconnect(); }
  });
  let pmode = doc.type === 'receipt' ? 'thermal' : 'a4';
  const E = id => m.querySelector('#' + id);

  /* party */
  const partyKind = () => t().sale ? 'customers' : 'suppliers';
  const setParty = (p) => { doc.partyId = p ? p.id : ''; doc.partySnap = p ? { name: p.name, company: p.company, address: p.address, city: p.city, phone: p.phone, email: p.email, taxNo: p.taxNo } : null;
    E('eParty').value = p ? p.name : ''; E('ePartyBox').innerHTML = p ? esc([p.company, p.address, p.city, p.phone, p.email].filter(Boolean).join(' · ')) + (p.balance ? '' : '') : `<span class="dim">${IX.DOC_TYPES[doc.type].sale ? 'Walk-In Customer' : 'No Supplier Chosen'}</span>`;
    if (p && doc.type !== 'receipt' && p.terms !== undefined && p.terms !== '' && isNew) { doc.termsDays = +p.terms; E('eTerms').value = String(p.terms); doc.due = IX.addDays(doc.date, +p.terms); E('eDue').value = doc.due; }
    upd(); };
  IX.autocomplete(E('eParty'), q => IX.S[partyKind()].filter(c => !q || (c.name + ' ' + (c.company || '') + ' ' + (c.phone || '')).toLowerCase().includes(q)).map(c => ({ label: c.name, hint: c.phone || c.company || '', c })),
    it => setParty(it.c), { create: 'Add New', onCreate: name => IX.editParty(partyKind(), null, { name }, p => setParty(p)) });
  E('eParty').addEventListener('change', () => { if (!E('eParty').value.trim()) setParty(null); });

  /* type / dates */
  const syncType = () => {
    E('ePartyL').textContent = t().sale ? 'Customer' : 'Supplier';
    E('ePaySec').hidden = !t().pay; E('eRecSec').hidden = doc.type !== 'invoice' || !!doc.plan; { const h = E('eTrade'); const show = IX.feat('used') && ['invoice', 'receipt'].includes(doc.type); h.hidden = !show; if (show && !h.firstChild) IX.tradeForm(h, doc, () => upd()); }
    m.querySelector('.modal-h h3').textContent = `${isNew ? 'New' : 'Edit'} ${t().label}`;
    if (doc.type === 'receipt' && isNew) { E('ePaid').checked = true; E('eTerms').value = '0'; }
  };
  E('eType').onchange = e => { doc.type = e.target.value; if (isNew) { doc.number = IX.nextNumber(doc.type); E('eNum').value = doc.number; } syncType(); setParty(null); upd(); };
  E('eTerms').value = [0, 7, 14, 15, 30, 45, 60, 90].includes(+doc.termsDays) && doc.termsDays !== '' ? String(doc.termsDays) : 'custom';
  E('eTerms').onchange = e => { if (e.target.value !== 'custom') { doc.termsDays = +e.target.value; doc.due = IX.addDays(doc.date, doc.termsDays); E('eDue').value = doc.due; upd(); } };
  E('eDate').onchange = e => { if (isNew && E('ePayD').value === doc.date) E('ePayD').value = e.target.value; doc.date = e.target.value; if (E('eTerms').value !== 'custom') { doc.due = IX.addDays(doc.date, +E('eTerms').value); E('eDue').value = doc.due; } upd(); };
  E('eDue').onchange = e => { doc.due = e.target.value; E('eTerms').value = 'custom'; upd(); };
  [['eNum', 'number'], ['ePo', 'po'], ['eNotes', 'notes'], ['eTermsT', 'terms'], ['eSales', 'salesperson'], ['eShip', 'shipTo']].forEach(([id, k]) => E(id).addEventListener('input', e => { doc[k] = e.target.value; upd(); }));
  E('eShipT').onchange = e => { E('eShip').hidden = !e.target.checked; if (!e.target.checked) { doc.shipTo = ''; upd(); } };
  E('eDisc').oninput = e => { doc.discount = e.target.value; upd(); }; E('eDiscT').value = doc.discType || 'pct'; E('eDiscT').onchange = e => { doc.discType = e.target.value; upd(); };
  E('eShipAmt').oninput = e => { doc.shipping = e.target.value; upd(); };
  E('eIncl').onchange = e => { doc.taxInclusive = e.target.checked; upd(); }; E('eRound').onchange = e => { doc.roundTotal = e.target.checked; upd(); };
  /* payments already received: every one keeps its own date, and can be corrected or removed */
  const drawPays = () => { const list = IX.payList(doc); E('ePays').innerHTML = list.length ? list.map(p => `<div class="pay-row" data-pid="${p.id}"><input class="in sm" type="date" data-pk="date" aria-label="Payment Date" value="${esc(p.date || '')}" ${p.cn || p.for || p.used || p.chq ? 'disabled' : ''}><input class="in sm" type="number" step="any" data-pk="amount" aria-label="Amount" value="${esc(num(p.amount))}" ${p.cn || p.for || p.used || p.chq ? 'disabled' : ''}><span class="tag">${esc(p.method || 'Paid')}</span>${p.cn || p.for || p.used || p.chq ? '' : '<button class="btn sm ghost" type="button" data-prm aria-label="Remove Payment"><svg class="i"><use href="#i-x"/></svg></button>'}</div>`).join('') : ''; };
  E('ePays').addEventListener('input', e => { const r = e.target.closest('[data-pid]'); const p = r && doc.payments.find(x => x.id === r.dataset.pid); if (!p) return; if (e.target.dataset.pk === 'date') { if (e.target.value) p.date = e.target.value; } else p.amount = Math.max(0, num(e.target.value)); upd(); });
  E('ePays').addEventListener('click', e => { if (!e.target.closest('[data-prm]')) return; const id = e.target.closest('[data-pid]').dataset.pid; doc.payments = doc.payments.filter(x => x.id !== id); drawPays(); upd(); });
  E('ePayD').onchange = () => { E('ePaid').checked = true; }; E('ePayAmt').addEventListener('input', () => { if (num(E('ePayAmt').value) > 0) E('ePaid').checked = true; }); drawPays();
  E('eTender').oninput = e => { doc.tendered = e.target.value; upd(); };

  /* fees */
  const drawFees = () => { E('eFees').innerHTML = s.fees.filter(f => f.name).map((f, i) => { const on = (doc.fees || []).some(x => x.name === f.name);
    return `<button class="btn sm ${on ? 'primary' : ''}" data-f="${i}">${on ? '✓ ' : '+ '}${esc(f.name)} (${f.type === 'pct' ? f.amount + '%' : esc(IX.money(f.amount))})</button>`; }).join(''); };
  E('eFees').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = s.fees[+b.dataset.f]; doc.fees = doc.fees || [];
    const i = doc.fees.findIndex(x => x.name === f.name); if (i >= 0) doc.fees.splice(i, 1); else doc.fees.push({ ...f }); drawFees(); upd(); IX.sfx('tap'); };

  /* custom fields */
  const drawCF = () => { E('eCustom').innerHTML = (doc.custom || []).map((c, i) => `<div class="row" style="flex-wrap:nowrap"><input class="in sm" data-cf="${i}" data-k="label" value="${esc(c.label)}" placeholder="Label (E.g. Vehicle No)"><input class="in sm" data-cf="${i}" data-k="value" value="${esc(c.value)}" placeholder="Value"><button class="btn sm ghost" data-cfx="${i}" aria-label="Remove"><svg class="i"><use href="#i-x"/></svg></button></div>`).join(''); };
  E('eCustom').addEventListener('input', e => { const el = e.target.closest('[data-cf]'); if (!el) return; doc.custom[+el.dataset.cf][el.dataset.k] = el.value; upd(); });
  E('eCustom').addEventListener('click', e => { const b = e.target.closest('[data-cfx]'); if (b) { doc.custom.splice(+b.dataset.cfx, 1); drawCF(); upd(); } });
  E('eAddCF').onclick = () => { doc.custom = doc.custom || []; if (doc.custom.length < 8) { doc.custom.push({ label: '', value: '' }); drawCF(); } };

  /* items */
  const taxOpts = sel => s.taxes.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.rate + '%')}</option>`).join('');
  const lastPrice = pid => { if (!s.auto.lastPrice || !doc.partyId) return null; const c = IX.get(partyKind(), doc.partyId); return c && c.lastPrices && c.lastPrices[pid] != null ? c.lastPrices[pid] : null; };
  const pickProduct = (it, p) => { it.pid = p.id; it.name = p.name; it.desc = p.desc || ''; it.unit = p.unit || 'Pcs'; it.sku = p.sku || ''; it.cost = num(p.cost); for (const k of ['per', 'dim', 'roll', 'bt', 'btm', 'batch', 'exp', 'rc']) delete it[k];
    const lp = lastPrice(p.id); it.price = t().sale ? (lp ?? num(p.price)) : num(p.cost || p.price); it.tax = p.tax || s.defaultTax; if (lp != null) IX.toast(`Using Last Price For This Customer: ${IX.money(lp)}`); };
  const drawItems = () => {
    E('eItems').innerHTML = doc.items.map((it, i) => `<div class="item ${it.desc ? 'showdesc' : ''}" data-i="${i}">
      <input class="in sm" data-k="name" value="${esc(it.name)}" placeholder="Item Or Service Name" autocomplete="off">
      <input class="in sm" data-k="qty" type="number" step="any" value="${esc(it.qty)}" aria-label="Quantity">
      <input class="in sm" data-k="price" type="number" step="any" value="${esc(it.price)}" aria-label="Price">
      <input class="in sm disc" data-k="disc" type="number" step="any" value="${esc(it.disc)}" aria-label="Discount Percent">
      <select class="in sm tax" data-k="tax" aria-label="Tax">${taxOpts(it.tax)}</select>
      <button class="btn sm ghost" data-del="${i}" aria-label="Remove Item" style="padding:0;justify-content:center"><svg class="i"><use href="#i-trash"/></svg></button>
      <textarea class="in sm desc" data-k="desc" rows="2" placeholder="Description (Optional)">${esc(it.desc)}</textarea>
      ${IX.imeiBox(it, i, doc.type)}${IX.lineBox(it, i, doc.type)}
      <div class="tot"><span><a href="#" data-dt="${i}" style="font-size:12px">${it.desc ? 'Hide' : 'Add'} Description</a> · ${esc(it.unit || '')}${it.pid ? ' · Stock ' + IX.fmtN(IX.stockMap().get(it.pid) || 0, 0) : ''}</span><b data-lt="${i}"></b></div></div>`).join('');
    $$('[data-k=name]', E('eItems')).forEach(inp => { const i = +inp.closest('.item').dataset.i;
      IX.autocomplete(inp, q => { const sm = IX.stockMap(); return IX.S.products.filter(p => (!q || (p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '')).toLowerCase().includes(q)) && !(p.used && t().sale && (sm.get(p.id) || 0) <= 0)).map(p => ({ label: p.name, hint: IX.money(t().sale ? p.price : p.cost), p })); },
        x => { delete doc.items[i].imeis; pickProduct(doc.items[i], x.p); drawItems(); upd(); E('eItems').querySelectorAll('[data-k=qty]')[i]?.focus(); },
        { create: 'Save As New Product', onCreate: name => IX.editProduct(null, { name }, p => { pickProduct(doc.items[i], p); drawItems(); upd(); }) }); });
    if (IX.me && !IX.can('price') && t().sale) $$('[data-k=price],[data-k=disc]', E('eItems')).forEach(x => { if (IX.get('products', doc.items[+x.closest('.item').dataset.i].pid)) x.readOnly = true; });
    lineTotals();
  };
  /* IMEI / serial numbers: scan, press Enter, scan the next */
  const imeiAdd = (inp, quiet) => { const i = +inp.dataset.imin, it = doc.items[i]; if (!inp.value.trim()) return false; let er = ''; const ks = inp.value.split(/[\s,;]+/).filter(Boolean); inp.value = ''; for (const k of ks) er = IX.addImei(doc, it, k) || er; if (er) IX.toast(er, 'err'); drawItems(); upd(); if (!quiet) (E('eItems').querySelector(`[data-imin="${i}"]`) || E('eScan')).focus(); return true; };
  E('eItems').addEventListener('keydown', e => { if (e.target.dataset.imin !== undefined && e.key === 'Enter') { e.preventDefault(); imeiAdd(e.target); } });
  E('eItems').addEventListener('change', e => { if (e.target.dataset.imin !== undefined && e.target.isConnected && e.target.value.trim()) imeiAdd(e.target, true); if (e.target.dataset.k === 'qty' && IX.needsImei(doc.items[+e.target.closest('.item').dataset.i])) { const i = e.target.closest('.item').dataset.i; drawItems(); const b = E('eItems').querySelector(`[data-imin="${i}"]`); b && b.focus(); } });
  E('eItems').addEventListener('click', e => { const x = e.target.closest('[data-imx]'); if (!x) return; const it = doc.items[+x.closest('[data-im]').dataset.im]; it.imeis = it.imeis.filter(k => k !== x.dataset.imx); drawItems(); upd(); });
  IX.lineBoxEvents(E('eItems'), i => doc.items[i], () => { drawItems(); upd(); }, () => doc.type);
  const lineTotals = () => { const c = IX.calc(doc); c.lines.forEach((l, i) => { const el = E('eItems').querySelector(`[data-lt="${i}"]`); if (el) el.textContent = IX.money(l.total); }); };
  E('eItems').addEventListener('input', e => { const el = e.target.closest('[data-k]'); if (!el) return; const it = doc.items[+el.closest('.item').dataset.i]; it[el.dataset.k] = el.value; if (el.dataset.k === 'name' && it.pid) { const p = IX.get('products', it.pid); if (!p || p.name !== el.value) { it.pid = ''; delete it.warranty; } } upd(true); });
  E('eItems').addEventListener('change', e => { const el = e.target.closest('select[data-k]'); if (el) { doc.items[+el.closest('.item').dataset.i].tax = el.value; upd(); } });
  E('eItems').addEventListener('click', e => {
    const d = e.target.closest('[data-del]'); if (d) { doc.items.splice(+d.dataset.del, 1); if (!doc.items.length) doc.items.push(blankItem()); drawItems(); upd(); IX.sfx('pop'); }
    const dt = e.target.closest('[data-dt]'); if (dt) { e.preventDefault(); const row = dt.closest('.item'); row.classList.toggle('showdesc'); }
  });
  E('eAdd').onclick = () => { doc.items.push(blankItem()); drawItems(); upd(); E('eItems').querySelectorAll('[data-k=name]')[doc.items.length - 1].focus(); IX.sfx('tap'); };
  E('eAddMany').onclick = () => productPicker(ps => { doc.items = doc.items.filter(i => i.name); for (const p of ps) { const it = blankItem(); pickProduct(it, p); doc.items.push(it); } if (!doc.items.length) doc.items.push(blankItem()); drawItems(); upd(); });
  if (E('eBun')) E('eBun').onclick = () => { const L = IX.S.bundles.filter(b => b.active !== false); const bm = IX.modal({ title: 'Add Bundle', body: `<div style="display:grid;gap:8px">${L.map(b => `<button class="btn" data-b="${b.id}" style="justify-content:space-between"><span>${esc(b.name)}</span><b class="money">${esc(IX.money(b.price))}</b></button>`).join('')}</div>` }); bm.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; bm.close(); doc.items = doc.items.filter(i => i.name).concat(IX.bundleLines(IX.get('bundles', b.dataset.b))); drawItems(); upd(); }); };
  E('eScan').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const code = e.target.value.trim().toLowerCase(); if (!code) return;
    { const r = IX.feat('imei') && IX.serials().get(IX.imeiKey(code)); const rp = r && r.known && IX.get('products', r.pid); if (rp) { let it = doc.items.find(i => i.pid === rp.id); const fresh = !it; if (fresh) { it = doc.items.find(i => !i.name) || blankItem(); pickProduct(it, rp); it.qty = 1; if (!doc.items.includes(it)) doc.items.push(it); } const er = IX.addImei(doc, it, code); if (er) { if (fresh) { doc.items = doc.items.filter(x => x !== it); if (!doc.items.length) doc.items.push(blankItem()); } IX.toast(er, 'err'); } e.target.value = ''; drawItems(); upd(); return; } }
    const fc = IX.findCode(code); const p = fc ? fc.p : IX.S.products.find(x => x.name.toLowerCase() === code), u = fc && fc.u;
    if (!p) { IX.toast('No Product With That Barcode Or SKU.', 'err'); return; }
    const ex = doc.items.find(i => i.pid === p.id && !i.dim && (num(i.per) || 1) === (u ? num(u.per) : 1)); if (ex) ex.qty = num(ex.qty) + 1; else { const empty = doc.items.find(i => !i.name); const it = empty || blankItem(); pickProduct(it, p); if (u) IX.useUnit(it, p, u, t().sale); if (!empty) doc.items.push(it); }
    e.target.value = ''; drawItems(); upd(); IX.sfx('tap'); });

  IX.camButton(E('eScan'));

  /* design */
  E('eTpl').innerHTML = IX.TEMPLATES.map(([k, l]) => `<button data-t="${k}" class="${k === doc.template ? 'on' : ''}"><div class="thumb">${thumb(k, doc.accent || s.accent)}</div>${l}</button>`).join('');
  E('eTpl').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; doc.template = b.dataset.t; $$('#eTpl button', m).forEach(x => x.classList.toggle('on', x === b)); setMode('a4'); upd(); IX.sfx('tap'); };
  const SW = ['#00a862', '#0f766e', '#2f7cf6', '#4338ca', '#0b0b10', '#e5482c', '#d97706', '#be185d', '#7c3aed', '#64748b'];
  E('eSw').innerHTML = SW.map(c => `<button data-c="${c}" style="background:${c}" class="${c === doc.accent ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('');
  E('eSw').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; doc.accent = b.dataset.c; E('eAcc').value = doc.accent; $$('#eSw button', m).forEach(x => x.classList.toggle('on', x === b)); upd(); };
  E('eAcc').oninput = e => { doc.accent = e.target.value; upd(); };
  const setMode = md => { pmode = md; $$('#ePM button', m).forEach(b => b.classList.toggle('on', b.dataset.m === md)); upd(); };
  E('ePM').onclick = e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); };

  /* preview + summary */
  const ps = E('ePS'), pw = E('ePW'); let raf = 0;
  const fit = () => { const el = ps.firstElementChild; if (!el) return; const W = el.offsetWidth; const avail = pw.clientWidth - 36; const k = Math.min(1, avail / W);
    ps.style.transform = `scale(${k})`; ps.style.width = W + 'px'; pw.style.height = (el.offsetHeight * k + 36) + 'px'; if (pmode === 'thermal') ps.style.marginLeft = Math.max(0, (avail - W * k) / 2) + 'px'; else ps.style.marginLeft = 0; };
  const ro = new ResizeObserver(fit); ro.observe(pw);
  const upd = (light) => { dirty = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    const c = IX.calc(doc);
    E('eSum').innerHTML = `<div><span>Subtotal</span><span class="money">${esc(IX.money(c.gross))}</span></div>${c.discount ? `<div><span>Discount</span><span class="money">-${esc(IX.money(c.discount))}</span></div>` : ''}
      ${Object.entries(c.taxBy).map(([k, v]) => `<div><span>${esc(k)}</span><span class="money">${esc(IX.money(v))}</span></div>`).join('')}${c.feeRows.map(f => `<div><span>${esc(f.name)}</span><span class="money">${esc(IX.money(f.amount))}</span></div>`).join('')}
      ${c.ship ? `<div><span>Shipping</span><span class="money">${esc(IX.money(c.ship))}</span></div>` : ''}${c.roundOff ? `<div><span>Round Off</span><span class="money">${esc(IX.money(c.roundOff))}</span></div>` : ''}
      <div class="gt"><span>Total</span><span class="money">${esc(IX.money(c.total))}</span></div>${c.paid ? `<div><span>Already Paid</span><span class="money">${esc(IX.money(c.paid))}</span></div><div><b>Balance</b><b class="money">${esc(IX.money(c.due))}</b></div>` : ''}
      ${num(doc.tendered) ? `<div><span>Change To Return</span><b class="money">${esc(IX.money(Math.max(0, num(doc.tendered) - c.total)))}</b></div>` : ''}
      ${IX.tradeValue(doc) ? `<div><span>Old Phone</span><span class="money">-${esc(IX.money(IX.tradeValue(doc)))}</span></div><div><b>Customer Pays</b><b class="money">${esc(IX.money(Math.max(0, c.due - IX.tradeValue(doc))))}</b></div>` : ''}${t().sale ? `<div class="dim x-profit" style="font-size:12px"><span>Estimated Profit</span><span class="money">${esc(IX.money(c.profit))}</span></div>` : ''}`;
    if (light) lineTotals();
    const tv = IX.tradeValue(doc); const pd = tv ? { ...doc, payments: (doc.payments || []).concat({ id: 'trade', date: doc.date, amount: tv, method: 'Exchange', ref: doc.tradeIn.model }) } : doc;
    ps.innerHTML = pmode === 'thermal' ? IX.thermalHTML(pd) : IX.paperHTML(pd); fit();
  }); };

  /* save */
  const collect = () => {
    doc.items = doc.items.filter(i => String(i.name).trim() || num(i.price)); doc.payments = (doc.payments || []).filter(p => num(p.amount));
    if (!doc.items.length) { IX.toast('Add At Least One Item.', 'err'); doc.items.push(blankItem()); drawItems(); return false; }
    if (!String(doc.number).trim()) { IX.toast('Document Number Is Required.', 'err'); return false; }
    const dup = IX.S.docs.find(d => d.type === doc.type && d.number === doc.number && d.id !== doc.id); if (dup) { IX.toast('This Number Is Already Used.', 'err'); return false; }
    if (doc.payments.some(p => num(p.amount) < 0)) { IX.toast('A Payment Can Not Be Less Than Zero.', 'err'); return false; }
    if (E('eRec').checked && doc.type === 'invoice' && !doc.plan) doc.recurring = { active: true, freq: E('eRecF').value, next: E('eRecN').value, end: E('eRecE').value }; else if (doc.recurring) doc.recurring.active = false;
    IX.applyExchange(doc);
    { const er = IX.checkTrade(doc); if (er) { IX.toast(er, 'err'); return false; } }
    if (t().pay && E('ePaid').checked) { const c = IX.calc(doc); const amt = num(E('ePayAmt').value) || IX.round(c.due - IX.tradeValue(doc), 4); if (amt > 0) { doc.payments = doc.payments || []; doc.payments.push({ id: IX.uid('p'), date: E('ePayD').value || (isNew ? doc.date : IX.today()), amount: IX.round(Math.min(amt, Math.max(c.due, amt)), 4), method: E('ePayM').value, ref: '' }); } doc.payMethod = E('ePayM').value; }
    return true;
  };
  let saving = false;
  const doSave = async (mode) => { if (saving) return; saving = true; try { await doSave1(mode); } finally { saving = false; } };
  const doSave1 = async (mode) => {
    /* questions first: nothing is written until every answer is yes */
    if (mode !== 'draft') {
      const over = IX.imeiOver(doc); if (over) { IX.toast(`${over.name} Has More Numbers Than Pieces.`, 'err'); return; }
      const mi = IX.imeiMissing(doc); if (mi && !await IX.confirm(`${mi.n} IMEI Missing`, `${mi.it.name}: You Will Not Be Able To Find ${mi.n > 1 ? 'These Pieces' : 'This Piece'} By Number.`, 'Save Anyway', false)) return;
      const ov = IX.discountOver(doc); if (ov && !await IX.ownerOK('owner', `${ov.name} Is ${ov.off.toFixed(1)}% Below Its Price. You May Give ${ov.max}%.`)) return;
    }
    if (!collect()) return;
    if (mode === 'draft') doc.status = 'draft'; else if (doc.status === 'draft') doc.status = 'sent';
    if (isNew) { IX.nextNumber(doc.type, false); }
    // learn customer prices + salesperson
    if (doc.partyId && t().sale) { const c = IX.get('customers', doc.partyId); if (c) { c.lastPrices = c.lastPrices || {}; for (const it of doc.items) if (it.pid) c.lastPrices[it.pid] = num(it.price); IX.save('customers', c, true); } }
    if (doc.salesperson && !s.salespeople.includes(doc.salesperson)) { s.salespeople.push(doc.salesperson); IX.save('settings', s, true); }
    // negative stock guard
    if (!s.allowNegativeStock && T[doc.type].stock < 0 && doc.status !== 'draft') { const sm = IX.stockMap(); const old = isNew ? null : IX.get('docs', doc.id); const prev = old && old.status !== 'draft' ? IX.stockNeed(old.items) : new Map(); for (const [pid, n] of IX.stockNeed(doc.items)) { const p = IX.get('products', pid); if (!p || p.service) continue; if ((sm.get(pid) || 0) + (prev.get(pid) || 0) - n < -1e-6) { IX.toast(`Not Enough Stock For ${p.name}.`, 'err'); return; } } }
    const saved = IX.save('docs', doc); dirty = false; isNew = false; IX.settleExchange(saved); IX.saveTrade(saved); if (saved.status !== 'draft' && ['invoice', 'receipt'].includes(saved.type)) IX.fbrAuto(saved.id);
    m.close(); IX.sfx('ok');
    if (IX.status(saved) === 'paid' && T[saved.type].pay) { IX.confetti(); IX.sfx('cash'); }
    IX.toast(`${T[saved.type].label} ${saved.number} Saved`);
    if (mode === 'print') await IX.printDoc(saved, 'a4'); else if (mode === 'thermal') await IX.printDoc(saved, 'thermal'); else if (mode === 'dprint') await IX.printDoc(saved, IX.defaultPrintKind());
    if (IX.autoPDF && mode !== 'draft' && IX.S.settings.printers?.autoPdf !== false) { if (mode === 'pdf') { const p = await IX.autoPDF(saved); if (p) { IX.toast('PDF Saved In Your PDF Folder'); IX.viewDoc(saved.id); return; } } else setTimeout(() => IX.autoPDF(saved), 400); /* PDF copy is made in the background, saving never waits for it */ }
    const after = () => { if (saved.status !== 'draft' && T[saved.type].sale) IX.savedDialog(saved.id); else IX.viewDoc(saved.id); };
    if (mode === 'print' || mode === 'thermal' || mode === 'dprint') { if (T[saved.type].sale) after(); return; }
    if (mode === 'pdf') IX.pdfDoc(saved);
    else if (s.auto.printAfterSave && mode === 'save') { await IX.printDoc(saved, IX.defaultPrintKind()); if (T[saved.type].sale) after(); }
    else after();
  };
  m.querySelector('.modal-f').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) doSave(b.dataset.a); });
  const ks = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSave('save'); } };
  document.addEventListener('keydown', ks);

  // init
  syncType(); drawFees(); drawCF(); drawItems();
  const p0 = doc.partyId ? IX.get(partyKind(), doc.partyId) : null; if (p0) { E('eParty').value = p0.name; E('ePartyBox').textContent = [p0.company, p0.address, p0.phone, p0.email].filter(Boolean).join(' · '); } else E('ePartyBox').innerHTML = `<span class="dim">${IX.DOC_TYPES[doc.type].sale ? 'Walk-In Customer' : 'No Supplier Chosen'}</span>`;
  if (pmode === 'thermal') setMode('thermal'); else upd();
}
function thumb(k, a) {
  const bar = (x, y, w, h, c = '#e3e8ec') => `<i style="position:absolute;left:${x}%;top:${y}%;width:${w}%;height:${h}%;background:${c};border-radius:2px"></i>`;
  const lines = [52, 60, 68].map(y => bar(10, y, 80, 4)).join('');
  const map = { aurora: bar(0, 0, 100, 30, a) + lines, classic: bar(10, 12, 40, 6, '#333') + bar(10, 30, 80, 2, a) + lines, bold: bar(0, 0, 6, 100, a) + bar(14, 10, 40, 14, '#111') + lines,
    minimal: bar(10, 12, 30, 5, '#111') + bar(10, 40, 80, 1, '#ccc') + lines, elegant: bar(5, 5, 90, 90, 'transparent') + bar(35, 14, 30, 6, a) + lines + `<i style="position:absolute;inset:6%;border:1px solid ${a};border-radius:2px"></i>`,
    corporate: bar(0, 0, 62, 30, '#0f1720') + bar(62, 0, 38, 30, a) + lines };
  return map[k] || '';
}
function productPicker(cb) {
  const sm = IX.stockMap(); const sel = new Set();
  const m = IX.modal({ title: 'Add Products', size: 'wide', body: `<div class="search-in" style="margin-bottom:10px"><svg class="i"><use href="#i-search"/></svg><input class="in" id="ppq" placeholder="Search Products"></div><div id="ppl" style="max-height:55vh;overflow:auto"></div>`,
    foot: `<button class="btn" data-x2>Cancel</button><button class="btn primary" id="ppok">Add Selected</button>` });
  const draw = q => { m.querySelector('#ppl').innerHTML = IX.S.products.filter(p => !q || p.name.toLowerCase().includes(q)).map(p => `<label class="switch" style="padding:8px;border-bottom:1px solid var(--line)"><input type="checkbox" data-id="${p.id}" ${sel.has(p.id) ? 'checked' : ''}><span class="grow">${esc(p.name)}</span><span class="dim">${p.service ? 'Service' : 'Stock ' + IX.fmtN(sm.get(p.id) || 0, 0)}</span><b class="money">${esc(IX.money(p.price))}</b></label>`).join('') || IX.empty('No Products', 'Add Products First From Products & Stock.'); };
  m.querySelector('#ppq').oninput = e => draw(e.target.value.toLowerCase());
  m.querySelector('#ppl').addEventListener('change', e => { const c = e.target.closest('[data-id]'); if (c) c.checked ? sel.add(c.dataset.id) : sel.delete(c.dataset.id); });
  m.querySelector('[data-x2]').onclick = () => m.close();
  m.querySelector('#ppok').onclick = () => { m.close(); cb([...sel].map(id => IX.get('products', id)).filter(Boolean)); };
  draw('');
}

/* ================= VIEWER ================= */
IX.viewDoc = (id) => {
  const d = IX.get('docs', id); if (!d) return; const t = T[d.type];
  document.querySelector('.drawer-bg')?.remove(); document.querySelector('.drawer')?.remove();
  const bg = document.createElement('div'); bg.className = 'drawer-bg'; const dr = document.createElement('div'); dr.className = 'drawer';
  document.body.append(bg, dr);
  const close = () => { bg.remove(); dr.remove(); document.removeEventListener('keydown', esck); IX.Store.listeners.delete(refresh); };
  const esck = e => { if (e.key === 'Escape' && !document.querySelector('.modal-bg')) close(); };
  bg.onclick = close; document.addEventListener('keydown', esck);
  let mode = d.type === 'receipt' ? 'thermal' : 'a4';
  const refresh = () => { const dd = IX.get('docs', id); if (!dd) { close(); return; } draw(dd); };
  IX.Store.onChange(refresh);
  const draw = (d) => {
    const c = IX.calc(d); const st = IX.status(d); const p = IX.party(d);
    const acts = [];
    if (t.pay && c.due > 0.004 && !d.void) acts.push(`<button class="btn primary" data-a="pay"><svg class="i"><use href="#i-cash"/></svg>Record Payment</button>`);
    if (['quote', 'proforma'].includes(d.type) && !d.converted) acts.push(`<button class="btn primary" data-a="convert">Convert To Invoice</button>`);
    if (d.type === 'po' && !d.converted) acts.push(`<button class="btn primary" data-a="convertbill">Convert To Bill</button>`);
    dr.innerHTML = `<div class="drawer-h"><button class="icon-btn" data-a="close" aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button>
      <div class="grow"><h3 style="font-size:20px">${esc(t.label)} ${esc(d.number)}</h3><div class="dim" style="font-size:13px">${esc(p.name || 'Walk-In')} · ${esc(IX.fmtD(d.date))}</div></div>
      ${IX.pill(st)}${acts.join('')}<button class="btn" data-a="edit"><svg class="i"><use href="#i-edit"/></svg>Edit</button></div>
      <div class="drawer-b"><div><div class="row" style="margin-bottom:10px"><div class="seg" id="vm"><button data-m="a4" class="${mode === 'a4' ? 'on' : ''}">A4 Document</button><button data-m="thermal" class="${mode === 'thermal' ? 'on' : ''}">Thermal Receipt</button><button data-m="packing" class="${mode === 'packing' ? 'on' : ''}">Packing Slip</button></div></div>
        <div class="paper-wrap" id="vPW"><div class="paper-scale" id="vPS"></div></div></div>
      <div style="display:grid;gap:14px">
        <div class="card"><div class="lbl dim" style="font-size:12px">${t.pay ? 'Balance Due' : 'Total'}</div><div style="font:600 30px var(--f1)" class="money">${esc(IX.money(t.pay ? c.due : c.total))}</div>
          <div class="sum-box" style="margin-top:10px"><div><span class="muted">Total</span><span class="money">${esc(IX.money(c.total))}</span></div>${t.pay ? `<div><span class="muted">Paid</span><span class="money">${esc(IX.money(c.paid))}</span></div>` : ''}${t.sale ? `<div class="x-profit"><span class="muted">Profit</span><span class="money">${esc(IX.money(c.profit))}</span></div>` : ''}${d.due ? `<div><span class="muted">Due</span><span>${esc(IX.fmtD(d.due))}</span></div>` : ''}</div>
          ${t.pay ? `<div class="meter" style="height:8px;margin-top:12px"><i style="width:${c.total ? Math.min(100, c.paid / c.total * 100) : 0}%"></i></div>` : ''}</div>
        <div class="card"><h3 style="margin-bottom:10px">Print & Share</h3><div style="display:grid;gap:8px">
          <button class="btn primary" data-a="dprint"><svg class="i"><use href="#i-print"/></svg>Print (${IX.defaultPrintKind() === 'thermal' ? 'Thermal' : 'A4'})</button>
          ${IX.defaultPrintKind() === 'thermal' ? '<button class="btn" data-a="print"><svg class="i"><use href="#i-print"/></svg>Print A4</button>' : ''}
          ${IX.defaultPrintKind() === 'thermal' ? '' : `<button class="btn" data-a="thermal"><svg class="i"><use href="#i-receipt"/></svg>Print Thermal (${IX.thermalWidthMM()}mm)</button>`}
          <button class="btn" data-a="pdf"><svg class="i"><use href="#i-pdf"/></svg>Download PDF</button>
          <button class="btn" data-a="tpdf"><svg class="i"><use href="#i-pdf"/></svg>Thermal PDF</button>
          <button class="btn" data-a="packing">Packing Slip PDF</button>
          <button class="btn" data-a="wa"><svg class="i"><use href="#i-whatsapp"/></svg>Send On WhatsApp</button>
          <button class="btn" data-a="copy"><svg class="i"><use href="#i-copy"/></svg>Copy Message</button>
          ${p.email ? `<a class="btn" href="mailto:${esc(p.email)}?subject=${encodeURIComponent(t.label + ' ' + d.number)}&body=${encodeURIComponent(IX.shareText(d))}">Email (${esc(p.email)})</a>` : ''}
        </div></div>
        <div class="card"><h3 style="margin-bottom:10px">More Actions</h3><div style="display:grid;gap:8px">
          <button class="btn" data-a="dup"><svg class="i"><use href="#i-copy"/></svg>Duplicate</button>
          ${['invoice', 'receipt'].includes(d.type) && !d.void && d.status !== 'draft' ? `<button class="btn" data-a="return"><svg class="i"><use href="#i-return"/></svg>Return Or Warranty</button>` : ''}
          ${d.type === 'invoice' ? `<button class="btn" data-a="credit">Create Credit Note</button><button class="btn" data-a="delivery">Create Delivery Note</button>` : ''}
          ${d.type === 'bill' ? `<button class="btn" data-a="preturn">Create Purchase Return</button>` : ''}
          ${['quote', 'proforma'].includes(d.type) ? `<div class="row"><button class="btn sm grow" data-a="accept">Mark Accepted</button><button class="btn sm grow danger" data-a="decline">Mark Declined</button></div>` : ''}
          ${IX.fbrOn() && ['invoice', 'receipt'].includes(d.type) && live(d) && !(d.fbr && d.fbr.no) ? `<button class="btn" data-a="fbr">Send To FBR</button>${d.fbr && d.fbr.err ? `<p class="neg" style="margin:0;font-size:13px">${esc(d.fbr.err)}</p>` : ''}` : d.fbr && d.fbr.no ? `<div class="note-g" style="margin:0">FBR No ${esc(d.fbr.no)}</div>` : ''}
          ${d.status === 'draft' ? `<button class="btn" data-a="finalize">Finalize (Mark As Sent)</button>` : ''}
          ${!d.void ? `<button class="btn danger" data-a="void">Void Document</button>` : `<button class="btn" data-a="unvoid">Restore Document</button>`}
          <button class="btn danger" data-a="del"><svg class="i"><use href="#i-trash"/></svg>Delete</button>
        </div></div>
        ${d.plan ? `<div class="card"><h3 style="margin-bottom:10px">Installments</h3><div class="sum-box">${IX.planRows(d).map(r => `<div><span>${r.n}. ${esc(IX.fmtD(r.date, 'DD MMM YYYY'))}</span><span><span class="money">${esc(IX.money(r.amount))}</span> <span class="pill ${{ paid: 'paid', late: 'overdue', today: 'partial', wait: 'draft' }[r.state]}">${{ paid: 'Paid', late: 'Late', today: 'Today', wait: 'Waiting' }[r.state]}</span></span></div>`).join('')}</div>${d.plan.guarantor && d.plan.guarantor.name ? `<p class="dim" style="margin:10px 0 0;font-size:13px">Guarantor: ${esc([d.plan.guarantor.name, d.plan.guarantor.phone, d.plan.guarantor.cnic].filter(Boolean).join(', '))}</p>` : ''}</div>` : ''}
        ${t.pay ? `<div class="card"><h3 style="margin-bottom:10px">Payments</h3>${(d.payments || []).length ? `<div class="timeline">${IX.payList(d).map(pm => `<div><i></i><div class="grow"><b class="money">${esc(IX.money(pm.amount))}</b> · ${esc(pm.method || '')}<br><span class="dim">${esc(IX.fmtD(pm.date))}${pm.ref ? ' · ' + esc(pm.ref) : ''}</span></div><button class="btn sm ghost" data-delpay="${pm.id}" aria-label="Remove Payment"><svg class="i"><use href="#i-x"/></svg></button></div>`).join('')}</div><div class="sum-box" style="margin-top:12px"><div class="gt" style="font-size:16px"><span>Balance Due</span><span class="money">${esc(IX.money(c.due))}</span></div></div>` : '<p class="dim" style="margin:0">No Payments Recorded Yet.</p>'}</div>` : ''}
        ${(() => { const cl = d.claims || [], rt = [...new Set((IX.returnsMap().get(d.id) || []).map(r => r.doc))]; if (!cl.length && !rt.length) return ''; const nm = c => esc((d.items.find(i => i.id === c.line) || {}).name || 'Item');
          return `<div class="card"><h3 style="margin-bottom:10px">Returns & Warranty</h3><div class="timeline">${rt.map(r => `<div><i></i><div class="grow"><b>Returned</b> · ${esc(r.number)}<br><span class="dim">${esc(IX.fmtD(r.date))} · ${esc(IX.money(IX.calc(r).total))}</span></div></div>`).join('')}${cl.map(c => `<div><i></i><div class="grow"><b>${c.kind === 'repair' ? 'Repaired' : 'Replaced'}</b> · ${nm(c)}<br><span class="dim">${esc(IX.fmtD(c.date))}${c.kind === 'repair' && num(c.cost) ? ' · Cost ' + esc(IX.money(c.cost)) : ''}</span></div><button class="btn sm ghost" data-delclaim="${c.id}" aria-label="Remove"><svg class="i"><use href="#i-x"/></svg></button></div>`).join('')}</div></div>`; })()}
        <div class="card"><h3 style="margin-bottom:10px">History</h3><div class="timeline"><div><i></i><div>Created ${esc(new Date(d.createdAt || Date.now()).toLocaleString())}</div></div>${d.updatedAt && d.updatedAt !== d.createdAt ? `<div><i></i><div>Updated ${esc(new Date(d.updatedAt).toLocaleString())}</div></div>` : ''}${d.sentAt ? `<div><i></i><div>Printed / Sent ${esc(new Date(d.sentAt).toLocaleString())}</div></div>` : ''}${d.sourceId && IX.get('docs', d.sourceId) ? `<div><i></i><div>Created From ${esc(IX.get('docs', d.sourceId).number)}</div></div>` : ''}</div></div>
      </div></div>`;
    const ps = dr.querySelector('#vPS'), pw = dr.querySelector('#vPW');
    ps.innerHTML = mode === 'thermal' ? IX.thermalHTML(d) : mode === 'packing' ? IX.packingHTML(d) : IX.paperHTML(d);
    const fit = () => { const el = ps.firstElementChild; if (!el) return; const W = el.offsetWidth; const avail = pw.clientWidth - 36; const k = Math.min(1, avail / W); ps.style.transform = `scale(${k})`; ps.style.width = W + 'px'; pw.style.height = (el.offsetHeight * k + 36) + 'px'; ps.style.marginLeft = mode === 'thermal' ? Math.max(0, (avail - W * k) / 2) + 'px' : 0; };
    new ResizeObserver(fit).observe(pw); fit();
    dr.querySelector('#vm').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; draw(d); } };
  };
  dr.addEventListener('click', async e => {
    const dp = e.target.closest('[data-delpay]'); const d = IX.get('docs', id);
    if (dp) { const px = d.payments.find(x => x.id === dp.dataset.delpay); if (px && (px.used || px.cn || px.for)) { IX.toast('This Belongs To An Exchange Or A Return. Cancel That Instead.', 'err'); return; } if (px && px.chq) { IX.toast('This Payment Came From A Cheque. Change It On The Cheques Page.', 'err'); return; } if (await IX.ownerOK('delete') && await IX.confirm('Remove Payment?', 'This Payment Will Be Removed From The Document.', 'Remove')) { d.payments = d.payments.filter(x => x.id !== dp.dataset.delpay); IX.save('docs', d); } return; }
    const dc = e.target.closest('[data-delclaim]'); if (dc) { if (await IX.ownerOK('delete')) await IX.removeClaim(id, dc.dataset.delclaim); return; }
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'close') close();
    else if (a === 'edit') { close(); IX.editDoc(id); }
    else if (a === 'pay') { if (d.plan) IX.payInstallment(d); else IX.payModal(d); }
    else if (a === 'wa') IX.sendWhatsApp(id);
    else if (a === 'dprint') IX.printDoc(d, IX.defaultPrintKind());
    else if (a === 'print') IX.printDoc(d, 'a4');
    else if (a === 'thermal') IX.printDoc(d, 'thermal');
    else if (a === 'pdf') IX.pdfDoc(d);
    else if (a === 'tpdf') IX.pdfDoc(d, 'thermal');
    else if (a === 'packing') IX.toPDF(IX.packingHTML(d), `Packing-Slip-${d.number}.pdf`);
    else if (a === 'copy') { try { await navigator.clipboard.writeText(IX.shareText(d)); IX.toast('Message Copied — Paste It Anywhere.'); } catch (x) { IX.toast('Copy Is Blocked Here.', 'err'); } }
    else if (a === 'dup') { close(); IX.duplicate(d); }
    else if (a === 'convert') { d.converted = true; d.status = 'accepted'; IX.save('docs', d); close(); IX.duplicate(d, 'invoice'); }
    else if (a === 'convertbill') { d.converted = true; IX.save('docs', d); close(); IX.duplicate(d, 'bill'); }
    else if (a === 'return') { close(); IX.go('returns-' + id); }
    else if (a === 'credit') { close(); IX.duplicate(d, 'credit'); }
    else if (a === 'delivery') { close(); IX.duplicate(d, 'delivery'); }
    else if (a === 'preturn') { close(); IX.duplicate(d, 'preturn'); }
    else if (a === 'accept' || a === 'decline') { d.status = a === 'accept' ? 'accepted' : 'declined'; IX.save('docs', d); IX.toast('Status Updated'); }
    else if (a === 'fbr') IX.fbrSend(id);
    else if (a === 'finalize') { d.status = 'sent'; IX.save('docs', d); IX.saveTrade(d); }
    else if (a === 'void') { if (IX.fbrLocked(d)) return; if (await IX.ownerOK('delete') && IX.mayDrop(d) && await IX.confirm('Void This Document?', 'It Stays In Your Records But No Longer Counts In Totals Or Stock.' + (d.tradeIn && d.tradeIn.usedId ? ' The Old Phone Goes Back To The Customer.' : ''), 'Void')) { IX.undoReturn(d); IX.undoTrade(d); IX.undoJob(d); d.void = true; IX.save('docs', d); } }
    else if (a === 'unvoid') { if (!await IX.ownerOK('delete')) return; d.void = false; IX.relinkJob(d); IX.save('docs', d); }
    else if (a === 'del') { if (IX.fbrLocked(d)) return; if (await IX.ownerOK('delete') && IX.mayDrop(d) && await IX.confirm('Delete Permanently?', `${t.label} ${d.number} will be deleted. This cannot be undone — consider Void instead.`, 'Delete')) { IX.undoReturn(d); IX.undoTrade(d); IX.undoJob(d); IX.remove('docs', id); close(); IX.toast('Deleted'); } }
  });
  draw(d);
};
IX.shareText = (d) => { const s = IX.S.settings; const c = IX.calc(d); const t = T[d.type]; const p = IX.party(d);
  return `Assalam-o-Alaikum ${p.name || ''},\n\nPlease find your ${t.label} ${d.number} dated ${IX.fmtD(d.date)}.\n\nTotal: ${IX.money(c.total)}${t.pay && c.paid ? `\nPaid: ${IX.money(c.paid)}\nBalance Due: ${IX.money(c.due)}` : ''}${d.due && t.pay ? `\nDue Date: ${IX.fmtD(d.due)}` : ''}${s.bank.account || s.bank.iban ? `\n\nBank: ${s.bank.name}\nTitle: ${s.bank.title}\nA/C: ${s.bank.account}${s.bank.iban ? '\nIBAN: ' + s.bank.iban : ''}` : ''}\n\nThank you!\n${s.company.name}${s.company.phone ? '\n' + s.company.phone : ''}`; };

/* ================= PAYMENTS ================= */
IX.payModal = (d, amt) => {
  const s = IX.S.settings; const c = IX.calc(d);
  const m = IX.modal({ title: `Record Payment · ${d.number}`, body: `<div class="card" style="background:var(--mist);border:0;margin-bottom:14px;display:flex;justify-content:space-between"><span>Balance Due</span><b class="money" style="font-size:20px">${esc(IX.money(c.due))}</b></div>
    <div class="fg c2"><div class="f"><label>Amount</label><input class="in" id="pA" type="number" step="any" value="${IX.round(amt ?? c.due, s.decimals)}"></div><div class="f"><label>Date</label><input class="in" id="pD" type="date" value="${IX.today()}"></div>
    <div class="f"><label>Method</label><select class="in" id="pM">${s.payMethods.map(x => `<option>${esc(x)}</option>`).join('')}</select></div><div class="f"><label>Reference / Cheque No</label><input class="in" id="pR"></div></div>
    <div class="row" style="margin-top:10px">${[25, 50, 100].map(p => `<button class="btn sm" data-pp="${p}">${p}%</button>`).join('')}</div>`,
    foot: `<button class="btn" data-c>Cancel</button><button class="btn primary" id="pOK"><svg class="i"><use href="#i-check"/></svg>Save Payment</button>` });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.addEventListener('click', e => { const b = e.target.closest('[data-pp]'); if (b) m.querySelector('#pA').value = IX.round(c.due * b.dataset.pp / 100, s.decimals); });
  m.querySelector('#pOK').onclick = () => { const a = num(m.querySelector('#pA').value); if (a <= 0) { IX.toast('Enter An Amount.', 'err'); return; }
    d.payments = d.payments || []; d.payments.push({ id: IX.uid('p'), date: m.querySelector('#pD').value || IX.today(), amount: a, method: m.querySelector('#pM').value, ref: m.querySelector('#pR').value });
    if (d.status === 'draft') d.status = 'sent'; IX.save('docs', d); m.close();
    if (IX.status(d) === 'paid') { IX.confetti(); IX.sfx('cash'); IX.toast(`${d.number} Is Fully Paid!`); } else IX.toast('Payment Recorded'); };
};
IX.route('payments', v => {
  const all = []; for (const d of IX.S.docs) for (const p of d.payments || []) all.push({ p, d });
  all.sort((a, b) => b.p.date.localeCompare(a.p.date));
  const inn = all.filter(x => T[x.d.type].sale && x.d.type !== 'credit').reduce((a, x) => a + num(x.p.amount), 0);
  const out = all.filter(x => !T[x.d.type].sale || x.d.type === 'credit').reduce((a, x) => a + num(x.p.amount), 0);
  v.innerHTML = `<div class="page-h"><div><h1>Payments</h1><p>Every Payment Received And Paid, Newest First.</p></div><div class="row"><button class="btn" id="csvP">Export CSV</button></div></div>
  <div class="grid g3" style="margin-bottom:14px"><div class="card kpi"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-cash"/></svg></span>Received</div><div class="val money" data-count="${inn}"></div></div>
  <div class="card kpi coral"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-wallet"/></svg></span>Paid Out (Bills & Refunds)</div><div class="val money" data-count="${out}"></div></div>
  <div class="card kpi blue"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-chart"/></svg></span>Net Cash</div><div class="val money" data-count="${inn - out}"></div></div></div>
  ${all.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Document</th><th>Party</th><th>Method</th><th>Reference</th><th class="r">Amount</th></tr></thead><tbody>${all.slice(0, 500).map(({ p, d }) => `<tr class="click" data-id="${d.id}"><td>${esc(IX.fmtD(p.date, 'DD MMM YYYY'))}</td><td><b>${esc(d.number)}</b> <span class="tag">${esc(T[d.type].label)}</span></td><td>${esc(IX.party(d).name || '—')}</td><td>${esc(p.method || '')}</td><td>${esc(p.ref || '')}</td><td class="r money" style="color:${T[d.type].sale && d.type !== 'credit' ? 'var(--g2)' : 'var(--coral)'}">${T[d.type].sale && d.type !== 'credit' ? '+' : '-'}${esc(IX.money(p.amount))}</td></tr>`).join('')}</tbody></table></div>` : IX.empty('No Payments Yet', 'Payments You Record On Invoices And Bills Appear Here.')}`;
  v.onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewDoc(tr.dataset.id); };
  v.querySelector('#csvP').onclick = () => IX.saveFile(`Payments-${IX.today()}.csv`, IX.toCSV([['Date', 'Document', 'Type', 'Party', 'Method', 'Reference', 'Amount'], ...all.map(({ p, d }) => [p.date, d.number, T[d.type].label, IX.party(d).name, p.method, p.ref, p.amount])]), 'text/csv');
});

/* ================= PRINT / PDF ================= */
/* the format the Print button uses (Settings → Printers): thermal receipt or A4 — no switching needed */
IX.defaultPrintKind = () => { const pc = IX.S.settings.printers || {}; return pc.defaultKind === 'thermal' || pc.defaultKind === 'a4' ? pc.defaultKind : (pc.thermal ? 'thermal' : 'a4'); };
IX.printDoc = async (d, kind) => {
  if (kind === 'default' || !kind) kind = IX.defaultPrintKind();
  if (kind === 'a4' && IX.receiptOnlyTarget && await IX.receiptOnlyTarget()) kind = 'thermal'; // only a receipt printer is set up
  const html = kind === 'thermal' ? IX.thermalHTML(d) : IX.paperHTML(d);
  const copies = kind === 'thermal' ? Math.max(1, num(IX.S.settings.thermal.copies)) : 1;
  const r = IX.native ? await IX.printHTML(html, kind, copies) : await IX.printHTML(copies > 1 ? Array(copies).fill(html).join('<div style="page-break-after:always"></div>') : html, kind);
  if (r === null) { IX.toast('Direct Printing Works In The Installed App — Saving A Print-Ready PDF Instead.'); await IX.pdfDoc(d, kind); }
  if (r !== false && IX.S.settings.auto.markSentOnPrint) { d.sentAt = Date.now(); IX.save('docs', d, true); }
};
IX.pdfDoc = (d, kind = 'a4') => IX.toPDF(kind === 'thermal' ? IX.thermalHTML(d) : IX.paperHTML(d), `${T[d.type].label.replace(/\s/g, '-')}-${d.number}${kind === 'thermal' ? '-Thermal' : ''}.pdf`, kind);

/* ================= RECURRING ================= */
IX.runRecurring = () => {
  if (!IX.S.settings.auto.recurring) return 0; let made = 0; const t = IX.today();
  for (const d of IX.S.docs.slice()) {
    const r = d.recurring; if (!r || !r.active || !r.next) continue; let guard = 0;
    while (r.next <= t && (!r.end || r.next <= r.end) && guard++ < 24) {
      const n = IX.clone(d); n.id = ''; delete n.createdAt; n.number = IX.nextNumber('invoice', false); n.date = r.next; n.due = IX.addDays(r.next, d.termsDays ?? IX.S.settings.termsDays); n.payments = []; n.recurring = null; delete n.claims; delete n.plan; delete n.tradeIn; for (const it of n.items || []) { delete it.pcs; delete it.imeis; } delete n.vt; delete n.fbr; delete n.timeIds; if (n.link && n.link.k !== 'project') delete n.link; n.sourceId = d.id; n.status = 'sent'; n.auto = true;
      IX.save('docs', n, true); made++;
      r.next = r.freq === 'weekly' ? IX.addDays(r.next, 7) : r.freq === 'quarterly' ? IX.addMonths(r.next, 3) : r.freq === 'yearly' ? IX.addMonths(r.next, 12) : IX.addMonths(r.next, 1);
    }
    if (r.end && r.next > r.end) r.active = false;
    if (guard) IX.save('docs', d, true);
  }
  if (made) IX.Store.emit('docs');
  return made;
};
IX.route('recurring', v => {
  const list = IX.S.docs.filter(d => d.recurring);
  v.innerHTML = `<div class="page-h"><div><h1>Recurring Invoices</h1><p>INVOXA Creates These Automatically On Schedule — Rent, Retainers, Subscriptions.</p></div><button class="btn primary" id="nr"><svg class="i"><use href="#i-plus"/></svg>New Recurring Invoice</button></div>
  ${list.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Template</th><th>Customer</th><th>Every</th><th>Next Run</th><th>Ends</th><th>Generated</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>${list.map(d => `<tr class="click" data-id="${d.id}"><td><b>${esc(d.number)}</b></td><td>${esc(IX.party(d).name || '—')}</td><td>${esc({ weekly: 'Week', monthly: 'Month', quarterly: 'Quarter', yearly: 'Year' }[d.recurring.freq] || '')}</td><td>${esc(IX.fmtD(d.recurring.next, 'DD MMM YYYY'))}</td><td>${d.recurring.end ? esc(IX.fmtD(d.recurring.end, 'DD MMM YYYY')) : 'Never'}</td><td>${IX.S.docs.filter(x => x.sourceId === d.id && x.auto).length}</td><td class="r money">${esc(IX.money(IX.calc(d).total))}</td><td>${d.recurring.active ? '<span class="pill paid">Active</span>' : '<span class="pill draft">Paused</span>'}</td></tr>`).join('')}</tbody></table></div>`
    : IX.empty('No Recurring Invoices', 'Turn On “Recurring” In Any Invoice And INVOXA Will Create The Next One Automatically.')}`;
  v.querySelector('#nr').onclick = () => IX.newDoc('invoice', { recurring: { active: true, freq: 'monthly', next: IX.addMonths(IX.today(), 1) } });
  v.onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewDoc(tr.dataset.id); };
});

/* ================= QUICK POS (thermal, fully automatic) ================= */
IX.route('pos', v => {
  const s = IX.S.settings; let cart = [], cust = null, q = '', cat = 'All';
  v.innerHTML = `<div class="page-h"><div><h1>Quick POS</h1><p>Tap Or Scan Items, Take Cash, Thermal Receipt Prints Automatically.</p></div><div class="row">${IX.feat('hold') ? '<button class="btn sm" id="pHold">Hold Bill</button><button class="btn sm" id="pHeld" hidden></button>' : ''}${IX.feat('camera') && IX.Account && IX.Account.enabled ? '<button class="btn sm" id="pPhone" data-phs>Phone Scanner</button>' : ''}${IX.canScreen() ? '<button class="btn sm" id="pScr">Customer Screen</button>' : ''}<span class="tag">${IX.thermalWidthMM()}mm Paper</span><a class="btn sm rep-only" href="#settings" id="posSet">Thermal Settings</a></div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);align-items:start" id="posG">
    <div><div class="row" style="margin-bottom:12px"><div class="search-in grow"><svg class="i"><use href="#i-scan"/></svg><input class="in" id="pq" placeholder="Scan Barcode Or Search Product…" autofocus></div></div>
      <div class="chips" id="pcat" style="margin-bottom:12px"></div><div class="pgrid" id="pgrid"></div></div>
    <button class="pos-bar" id="posBar" hidden><span class="pb-n" id="pbN">0</span><span>View Cart</span><b class="money" id="pbT"></b></button>
    <div class="card" id="posCart" style="position:sticky;top:76px"><div class="card-h"><h3>Current Sale</h3><button class="btn sm ghost" id="pclr">Clear</button></div>
      <div class="f" style="margin-bottom:10px"><input class="in sm" id="pcust" placeholder="Customer (Optional — Walk-In)"></div>${!IX.me && s.salespeople.length ? `<div class="f" style="margin-bottom:10px"><select class="in sm" id="psales" aria-label="Salesman"><option value="">Salesman (Optional)</option>${s.salespeople.map(x => `<option>${esc(x)}</option>`).join('')}</select></div>` : ''}
      <div id="pcart" style="display:grid;gap:8px;max-height:40vh;overflow:auto"></div>
      <div class="sum-box" id="psum" style="margin-top:12px"></div>
      <div class="fg c2" style="margin-top:12px"><div class="f"><label>Method</label><select class="in sm" id="pm">${s.payMethods.map(x => `<option>${esc(x)}</option>`).join('')}</select></div><div class="f"><label>Cash Tendered</label><input class="in sm" id="pt" type="number" step="any"></div></div>
      <div class="row" style="margin-top:8px" id="pquick"></div>
      <button class="btn primary" id="pgo" style="width:100%;height:52px;margin-top:12px;font-size:16px;justify-content:center"><svg class="i"><use href="#i-receipt"/></svg>Charge & Complete Sale</button>${IX.feat('split') ? '<button class="btn" id="pSplit" style="width:100%;margin-top:8px;justify-content:center">Pay In Two Ways</button>' : ''}
      <label class="switch" style="margin-top:8px"><input type="checkbox" id="pauto" ${s.thermal.autoPrint ? 'checked' : ''}>Auto-Print Every Sale</label>
    </div></div>`;
  if (innerWidth < 900) v.querySelector('#posG').style.gridTemplateColumns = 'minmax(0,1fr)';
  let sm = IX.stockMap(); const seller = () => IX.me ? IX.me.name : (v.querySelector('#psales') || {}).value || '';
  const pcnt = IX.catCounts('products'); let plimit = 60;
  v.querySelector('#pcat').innerHTML = IX.catChips('products', cat, pcnt);
  v.querySelector('#pcat').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; plimit = 60; $$('#pcat .chip', v).forEach(x => x.classList.toggle('on', x === b)); grid(); };
  const grid = () => { sm = IX.stockMap(); const seen = new Set(); const hit = p => (cat === 'All' || IX.pcats(p).includes(cat)) && (!q || (p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '')).toLowerCase().includes(q)) && !(p.used && (sm.get(p.id) || 0) <= 0);
    const all = IX.S.products.filter(hit).filter(p => { if (!p.vg) return true; if (seen.has(p.vg)) return false; seen.add(p.vg); return true; });
    const bun = IX.feat('bundles') && cat === 'All' ? IX.S.bundles.filter(b => b.active !== false && (!q || b.name.toLowerCase().includes(q))) : [];
    const ini = n => esc(n.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '#');
    const list = all.slice(0, plimit); v.querySelector('#pgrid').innerHTML = bun.map(b => { const n = IX.bundleStock(b); return `<div class="card pcard tilt" data-bun="${b.id}"><div class="ph" style="height:84px"><span class="ini" style="--pc:#6a55f0">${ini(b.name)}</span><span class="stock pill ${n > 0 ? 'sent' : 'overdue'}">${n === Infinity ? 'Bundle' : 'Bundle ' + n}</span></div><div class="pb"><b style="font-size:14px">${esc(b.name)}</b><div class="money" style="color:var(--g2);font-weight:600">${esc(IX.money(b.price))}</div></div></div>`; }).join('') + list.map(p => { const g = p.vg ? IX.groups().get(p.vg) : null; const st = g ? g.list.reduce((a, x) => a + (sm.get(x.id) || 0), 0) : sm.get(p.id) || 0; const nm = g ? g.name : p.name, pr = g ? Math.min(...g.list.map(x => num(x.price))) : p.price; return `<div class="card pcard tilt" ${g ? `data-g="${g.id}"` : `data-p="${p.id}"`}><div class="ph" style="height:84px">${p.img ? `<img src="${p.img}" alt="">` : `<span class="ini" style="--pc:${IX.catColor(p.category || 'General')}">${ini(nm)}</span>`}${p.service ? '' : `<span class="stock pill ${st <= (p.low ?? s.lowStock) ? 'overdue' : 'paid'}">${IX.fmtN(st, 0)}</span>`}</div><div class="pb"><b style="font-size:14px">${esc(nm)}</b><div class="money" style="color:var(--g2);font-weight:600">${g ? 'From ' : ''}${esc(IX.money(pr))}</div></div></div>`; }).join('') || IX.empty('No Products', 'Add Products In Products & Stock To Sell Them Here.', IX.canGo('variants') ? '<a class="btn primary" href="#products">Add Products</a>' : '');
    IX.lazyMore(v.querySelector('#pgrid'), all.length, list.length, () => { plimit += 90; grid(); }); };
  const pickOne = g => { const m = IX.modal({ title: g.name, body: `<div style="display:grid;gap:8px">${g.list.map(p => { const st = sm.get(p.id) || 0; return `<button class="btn" data-v="${p.id}" style="justify-content:space-between" ${st <= 0 && !s.allowNegativeStock ? 'disabled' : ''}><span>${esc([p.size, p.color].filter(Boolean).join(' '))} <span class="dim">${IX.fmtN(st, 0)} In Stock</span></span><b class="money">${esc(IX.money(p.price))}</b></button>`; }).join('')}</div>` }); m.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { m.close(); add(IX.get('products', b.dataset.v)); } }); };
  const add = (p, imei, u) => { const ex = cart.find(i => i.pid === p.id && !i.bkey && !i.dim && !i.roll && (num(i.per) || 1) === (u ? num(u.per) : 1)); if (ex) ex.qty = num(ex.qty) + 1; else cart.push({ id: IX.uid('l'), pid: p.id, name: p.name, unit: p.unit || 'Pcs', price: num(p.price), cost: num(p.cost), qty: 1, disc: 0, discType: 'pct', tax: p.tax || s.defaultTax, sku: p.sku || '' }); const it = ex || cart[cart.length - 1]; if (u && !ex) IX.useUnit(it, p, u, true); if (imei) { const er = IX.addImei({ type: 'receipt', items: cart }, it, imei); if (er) { it.qty--; if (!it.qty) cart = cart.filter(x => x !== it); IX.toast(er, 'err'); } } drawCart(); if (p.area && IX.feat('area') && !it.dim) { const b = v.querySelector(`[data-lx="l"][data-li="${cart.indexOf(it)}"]`); b && b.focus(); } if (IX.needsImei(it) && !imei) { const b = v.querySelector(`[data-imin="${cart.indexOf(it)}"]`); b && b.focus(); } IX.sfx('tap'); };
  const docOf = () => ({ type: 'receipt', salesperson: seller(), items: cart, discount: 0, discType: 'pct', shipping: 0, fees: [], payments: [], partyId: cust ? cust.id : '', date: IX.today(), number: IX.nextNumber('receipt'), tendered: num(v.querySelector('#pt').value) });
  const drawCart = () => {
    v.querySelector('#pcart').innerHTML = cart.length ? cart.map((it, i) => `<div class="row" style="flex-wrap:nowrap;padding:8px;border-radius:12px;background:var(--card2)"><div class="grow"><b style="font-size:14px">${esc(it.name)}</b><div class="dim money" style="font-size:12px">${esc(IX.money(it.price))}${num(it.per) > 1 ? ' / ' + esc(it.unit) : ''}</div></div>
      <button class="btn sm" data-dq="${i}">−</button>${it.dim ? `<b style="min-width:26px;text-align:center">${IX.fmtN(it.qty, 2)}</b>` : `<input class="in sm pq-i" type="number" min="0" step="any" inputmode="decimal" data-pq="${i}" value="${esc(it.qty)}" aria-label="Quantity Of ${esc(it.name)}">`}<button class="btn sm" data-iq="${i}">+</button></div>${IX.imeiBox(it, i, 'receipt')}${IX.lineBox(it, i, 'receipt')}`).join('') : '<p class="dim" style="text-align:center;margin:20px 0">Cart Is Empty — Tap A Product Or Scan.</p>';
    const c = IX.calc(docOf()); const tn = num(v.querySelector('#pt').value);
    { const n = IX.round(cart.reduce((a, i) => a + num(i.qty), 0), 2); const bar = v.querySelector('#posBar'); bar.hidden = !n; v.querySelector('#pbN').textContent = n; v.querySelector('#pbT').textContent = IX.money(c.total); }
    v.querySelector('#psum').innerHTML = `<div><span>Items</span><span>${IX.round(cart.reduce((a, i) => a + num(i.qty), 0), 2)}</span></div>${c.tax ? `<div><span>Tax</span><span class="money">${esc(IX.money(c.tax))}</span></div>` : ''}<div class="gt"><span>Total</span><span class="money">${esc(IX.money(c.total))}</span></div>${tn ? `<div><span>Change</span><b class="money" style="color:var(--g2)">${esc(IX.money(Math.max(0, tn - c.total)))}</b></div>` : ''}`;
    const tot = c.total; const notes = [tot, ...[500, 1000, 5000].filter(n => n > tot).slice(0, 3)].map(n => Math.ceil(n));
    IX.screenSend({ items: cart.map((i, k) => ({ n: i.name, q: num(i.qty), u: i.unit || '', t: c.lines[k].total })), total: c.total, tax: c.tax, change: tn ? Math.max(0, tn - c.total) : 0 });
    v.querySelector('#pquick').innerHTML = tot ? notes.map(n => `<button class="btn sm" data-tn="${n}">${n === Math.ceil(tot) ? 'Exact' : esc(IX.money(n, { d: 0 }))}</button>`).join('') : '';
  };
  v.addEventListener('click', e => {
    const p = e.target.closest('[data-p]'); if (p) add(IX.get('products', p.dataset.p));
    const gr = e.target.closest('[data-g]'); if (gr) pickOne(IX.groups().get(gr.dataset.g));
    const bn = e.target.closest('[data-bun]'); if (bn) { cart.push(...IX.bundleLines(IX.get('bundles', bn.dataset.bun))); drawCart(); IX.sfx('tap'); }
    /* + and − on any item of a bundle change the whole bundle, so its price stays right */
    const step = (i, n) => { const it = cart[i]; const L = it.bkey ? cart.filter(x => x.bkey === it.bkey) : [it]; for (const x of L) x.qty = num(x.qty) + n * (x.bkey ? num(x.bq) || 1 : 1); cart = cart.filter(x => x.qty > 0); for (const x of cart) if ((x.imeis || []).length > x.qty) x.imeis = x.imeis.slice(0, x.qty); drawCart(); };
    const dq = e.target.closest('[data-dq]'); if (dq) step(+dq.dataset.dq, -1);
    const iq = e.target.closest('[data-iq]'); if (iq) step(+iq.dataset.iq, 1);
    const ix = e.target.closest('[data-imx]'); if (ix) { const it = cart[+ix.closest('[data-im]').dataset.im]; it.imeis = it.imeis.filter(k => k !== ix.dataset.imx); drawCart(); }
    const tn = e.target.closest('[data-tn]'); if (tn) { v.querySelector('#pt').value = tn.dataset.tn; drawCart(); }
  });
  const posImei = inp => { const it = cart[+inp.dataset.imin]; if (!it || !inp.value.trim()) return; const er = IX.addImei({ type: 'receipt', items: cart }, it, inp.value); inp.value = ''; if (er) { IX.toast(er, 'err'); return; } drawCart(); };
  v.addEventListener('keydown', e => { if (e.target.dataset && e.target.dataset.imin !== undefined && e.key === 'Enter') { e.preventDefault(); posImei(e.target); pq.focus(); } });
  v.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.pq !== undefined) { const it = cart[+e.target.dataset.pq]; const n = num(e.target.value); if (it.bkey || (it.imeis || []).length > n) { drawCart(); return; } if (n > 0) it.qty = n; else cart = cart.filter(x => x !== it); drawCart(); return; } if (e.target.dataset && e.target.dataset.imin !== undefined && e.target.isConnected) posImei(e.target); });
  v.querySelector('#pt').oninput = drawCart;
  v.querySelector('#pclr').onclick = () => { cart = []; drawCart(); };
  v.querySelector('#posSet').onclick = e => { e.preventDefault(); location.hash = 'settings'; setTimeout(() => IX.openSettingsTab && IX.openSettingsTab('thermal'), 60); };
  v.querySelector('#pauto').onchange = e => IX.saveSettings({ thermal: { autoPrint: e.target.checked } });
  IX.autocomplete(v.querySelector('#pcust'), qq => IX.S.customers.filter(c => !qq || c.name.toLowerCase().includes(qq) || (c.phone || '').includes(qq)).map(c => ({ label: c.name, hint: c.phone || '', c })), it => { cust = it.c; v.querySelector('#pcust').value = it.c.name; });
  const pq = v.querySelector('#pq');
  pq.oninput = e => { q = e.target.value.toLowerCase(); plimit = 60; grid(); };
  pq.onkeydown = e => { if (e.key !== 'Enter') return; const code = pq.value.trim().toLowerCase(); { const r = IX.feat('imei') && code && IX.serials().get(IX.imeiKey(code)); const rp = r && r.known && IX.get('products', r.pid); if (rp) { add(rp, code); pq.value = ''; q = ''; grid(); return; } }
    const fc = IX.findCode(code); const p = fc ? fc.p : (IX.S.products.filter(x => x.name.toLowerCase().includes(code)).length === 1 ? IX.S.products.find(x => x.name.toLowerCase().includes(code)) : null);
    if (p) { add(p, '', fc && fc.u); pq.value = ''; q = ''; grid(); } else IX.toast('No Exact Match — Tap The Product Instead.', 'err'); };
  if (window.IntersectionObserver) new IntersectionObserver(e => { const b = v.querySelector('#posBar'); b && b.classList.toggle('seen', e[0].isIntersecting && e[0].boundingClientRect.top < innerHeight * .45); }, { threshold: [0, .1, .25, .5, .75, 1] }).observe(v.querySelector('#posCart'));
  v.querySelector('#posBar').onclick = () => v.querySelector('#posCart').scrollIntoView({ behavior: 'smooth', block: 'start' });
  IX.lineBoxEvents(v.querySelector('#pcart'), i => cart[i], drawCart, () => 'receipt'); IX.camButton(pq);
  const heldN = () => { const b = v.querySelector('#pHeld'); if (b) { const n = IX.S.held.length; b.hidden = !n; b.textContent = `On Hold (${n})`; } }; heldN();
  if (v.querySelector('#pHold')) { v.querySelector('#pHold').onclick = () => { if (!cart.length) return IX.toast('Cart Is Empty.', 'err'); const name = v.querySelector('#pcust').value.trim(); IX.save('held', { items: IX.clone(cart), cust: cust ? cust.id : '', name, by: IX.me ? IX.me.name : '' }, true); cart = []; cust = null; v.querySelector('#pcust').value = ''; drawCart(); heldN(); IX.toast('Bill Is On Hold'); pq.focus(); };
    v.querySelector('#pHeld').onclick = () => IX.pickHeld(h => { heldN(); if (!h) return; if (cart.length) IX.save('held', { items: IX.clone(cart), cust: cust ? cust.id : '', name: v.querySelector('#pcust').value.trim(), by: IX.me ? IX.me.name : '' }, true); cart = h.items; cust = IX.get('customers', h.cust) || null; v.querySelector('#pcust').value = h.name || (cust ? cust.name : ''); drawCart(); heldN(); }); }
  if (v.querySelector('#pPhone')) v.querySelector('#pPhone').onclick = () => IX.phoneScan.open(); if (v.querySelector('#pScr')) v.querySelector('#pScr').onclick = () => IX.openScreen(); if (v.querySelector('#pPhone')) v.querySelector('#pPhone').classList.toggle('on', IX.phoneScan.on());
  if (v.querySelector('#pSplit')) v.querySelector('#pSplit').onclick = () => finish(true); v.querySelector('#pgo').onclick = () => finish(false);
  const finish = async split => {
    if (!cart.length) { IX.toast('Cart Is Empty.', 'err'); return; }
    { const mi = IX.imeiMissing({ type: 'receipt', items: cart }); if (mi && !await IX.confirm(`${mi.n} IMEI Missing`, `${mi.it.name}: You Will Not Be Able To Find ${mi.n > 1 ? 'These Pieces' : 'This Piece'} By Number.`, 'Sell Anyway', false)) return; }
    if (!s.allowNegativeStock) { const now = IX.stockMap(); for (const [pid, n] of IX.stockNeed(cart)) { const p = IX.get('products', pid); if (p && !p.service && (now.get(pid) || 0) < n - 1e-6) { IX.toast(`Not Enough Stock For ${p.name}.`, 'err'); return; } } }
    const d = docOf(); const c = IX.calc(d); let two = null; if (split) { two = await IX.takeMoney(IX.round(c.total, 2), { title: 'Pay In Two Ways', ref: 'POS' }); if (!two) return; d.tendered = two.tendered > c.total ? two.tendered : 0; } d.number = IX.nextNumber('receipt', false); d.status = 'sent';
    d.payments = two ? two.list : [{ id: IX.uid('p'), date: d.date, amount: IX.round(c.total, 4), method: v.querySelector('#pm').value, ref: 'POS' }]; d.payMethod = two ? two.list.map(p => p.method).join(' + ') : v.querySelector('#pm').value;
    if (cust) d.partySnap = { name: cust.name, phone: cust.phone };
    const saved = IX.save('docs', d); IX.sfx('cash'); IX.toast(`Sale ${saved.number} Completed`); const chg = Math.max(0, num(d.tendered) - c.total);
    cart = []; cust = null; v.querySelector('#pcust').value = ''; v.querySelector('#pt').value = ''; drawCart(); grid(); pq.focus(); IX.screenSend({ items: [], total: c.total, change: chg, thanks: 1 }); IX.fbrAuto(saved.id);
    if (v.querySelector('#pauto').checked) { await IX.printDoc(saved, 'thermal'); if (saved.partyId) IX.savedDialog(saved.id, { pos: true }); } else IX.savedDialog(saved.id, { pos: true });
    if (IX.autoPDF) setTimeout(() => IX.autoPDF(saved), 300);
  };
  grid(); drawCart();
});
}
