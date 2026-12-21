/* INVOXA investors: who put money in, what it is invested in (category / product), return %, payouts — its own dashboard */
{
const IX = window.IX; const { $, $$, esc, num } = IX; const T = IX.DOC_TYPES;

/* ---------- maths ---------- */
/* realised profit of one product since a date (sales minus credit notes), cached per data version */
const soldProfit = (pid, from) => { const cache = IX.memo('invSold', () => new Map()); const key = pid + '|' + from; if (cache.has(key)) return cache.get(key);
  let qty = 0, profit = 0; const prod = IX.get('products', pid);
  for (const d of IX.S.docs) { const t = T[d.type]; if (!t || t.stock !== (d.type === 'credit' ? 1 : -1) || !t.sale || d.void || d.status === 'draft' || d.date < from) continue; const sg = d.type === 'credit' ? -1 : 1; let c = null;
    (d.items || []).forEach((it, i) => { if (it.pid !== pid) return; c = c || IX.calc(d); const l = c.lines[i]; const q = num(it.qty); qty += sg * q; profit += sg * (l.net - q * num(it.cost ?? (prod ? prod.cost : 0))); }); }
  const r = { qty, profit }; cache.set(key, r); return r; };
IX.invCalc = (inv) => IX.memo('invCalc', () => new Map()).get(inv.id) || (() => {
  const rows = (inv.investments || []).map(x => { const amount = num(x.amount); const pct = num(x.pct); let profit = 0, soldQty = 0, auto = false;
    if (x.basis === 'product' && x.mode !== 'fixed' && x.pid) { const sp = soldProfit(x.pid, x.date || '0000'); const units = num(x.units), lot = Math.max(num(x.lot) || units, 1); soldQty = sp.qty;
      const share = units / lot; const cap = sp.qty > lot ? lot / sp.qty : 1; profit = Math.max(0, sp.profit) * cap * share * pct / 100; auto = true; }
    else profit = amount * pct / 100;
    return { ...x, amount, pct, profit, soldQty, auto, cat: x.basis === 'product' ? (IX.get('products', x.pid) ? IX.pcats(IX.get('products', x.pid))[0] : (x.cat || 'General')) : (x.cat || 'General') }; });
  const invested = rows.reduce((a, r) => a + (r.closed ? 0 : r.amount), 0), all = rows.reduce((a, r) => a + r.amount, 0), profit = rows.reduce((a, r) => a + r.profit, 0);
  const paidP = (inv.payouts || []).filter(p => p.type !== 'capital').reduce((a, p) => a + num(p.amount), 0), paidC = (inv.payouts || []).filter(p => p.type === 'capital').reduce((a, p) => a + num(p.amount), 0);
  const r = { rows, invested, all, profit, paidP, paidC, due: profit - paidP, capLeft: all - paidC }; IX.memo('invCalc', () => new Map()).set(inv.id, r); return r; })();
const totals = () => { const o = { n: IX.S.investors.length, all: 0, profit: 0, paidP: 0, paidC: 0, due: 0, capLeft: 0, cats: {} };
  for (const inv of IX.S.investors) { const c = IX.invCalc(inv); o.all += c.all; o.profit += c.profit; o.paidP += c.paidP; o.paidC += c.paidC; o.due += c.due; o.capLeft += c.capLeft;
    for (const r of c.rows) { const k = r.cat || 'General'; const g = o.cats[k] = o.cats[k] || { amount: 0, profit: 0, n: 0, pcts: 0 }; g.amount += r.amount; g.profit += r.profit; g.n++; g.pcts += r.pct * r.amount; } }
  return o; };

/* ---------- dashboard ---------- */
IX.route('investors', v => {
  let q = '';
  v.innerHTML = `<div class="page-h"><div><h1>Investors</h1><p>Who Invested, In What, At Which Return — Profit Due And Payouts In One Place.</p></div><div class="row"><button class="btn primary" id="ni"><svg class="i"><use href="#i-plus"/></svg>New Investor</button></div></div>
    <div class="grid g4" id="ik" style="margin-bottom:14px"></div>
    <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px;align-items:start" id="ig"><div><div class="row" style="margin-bottom:12px"><div class="search-in" style="width:min(320px,100%)"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="iq" placeholder="Search Investor, Phone, Category…"></div></div><div id="il"></div></div>
    <div class="card"><div class="card-h"><div><h3>By Category</h3><p>Invested Amount And Return Per Category</p></div></div><div id="ic"></div></div></div>`;
  if (innerWidth < 900) $('#ig', v).style.gridTemplateColumns = 'minmax(0,1fr)';
  const draw = () => {
    const t = totals();
    $('#ik', v).innerHTML = [['Investors', t.n, 'users', 'int'], ['Total Invested', t.all, 'wallet', 'money'], ['Profit Earned (Due To Investors)', t.profit, 'chart', 'money'], ['Balance Still To Pay', t.due, 'bell', 'money']].map(([l, n, ic, f], i) => `<div class="card kpi ${i === 3 && n > 0 ? 'coral' : ''}"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-${ic}"/></svg></span>${l}</div><div class="val" data-count="${n}" data-fmt="${f}"></div></div>`).join('');
    IX.countUp($('#ik', v));
    const k = q.toLowerCase(); const list = IX.S.investors.filter(x => !k || (x.name + ' ' + (x.phone || '') + ' ' + (x.investments || []).map(i => (i.cat || '') + ' ' + (i.pname || '')).join(' ')).toLowerCase().includes(k)).sort((a, b) => a.name.localeCompare(b.name));
    $('#il', v).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Investor</th><th class="r">Invested</th><th class="r">Profit Earned</th><th class="r">Paid</th><th class="r">Balance</th></tr></thead><tbody>${list.map(x => { const c = IX.invCalc(x);
      return `<tr class="click" data-id="${x.id}"><td><div class="row" style="flex-wrap:nowrap"><span class="avatar" style="width:34px;height:34px;font-size:13px;flex:none">${esc(x.name.slice(0, 2).toUpperCase())}</span><div><b>${esc(x.name)}</b><br><span class="dim" style="font-size:12px">${c.rows.length} Investment${c.rows.length === 1 ? '' : 's'}${x.phone ? ' · ' + esc(x.phone) : ''}</span></div></div></td><td class="r money">${esc(IX.money(c.all))}</td><td class="r money">${esc(IX.money(c.profit))}</td><td class="r money">${esc(IX.money(c.paidP + c.paidC))}</td><td class="r money" style="color:${c.due > 0 ? 'var(--coral)' : 'inherit'}">${esc(IX.money(c.due))}</td></tr>`; }).join('')}</tbody></table></div>`
      : IX.empty('No Investors Yet', 'Add An Investor, Then Record What They Put Money Into — A Category Or Specific Products.', '<button class="btn primary" data-new>Add Investor</button>');
    const cats = Object.entries(t.cats).sort((a, b) => b[1].amount - a[1].amount);
    $('#ic', v).innerHTML = cats.length ? cats.map(([c, g]) => `<div class="row" style="justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)"><div><span class="cdot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${IX.catColor(c)};margin-right:8px"></span><b>${esc(c)}</b><div class="dim" style="font-size:12px">${g.n} Investment${g.n === 1 ? '' : 's'} · Avg Return ${(g.amount ? g.pcts / g.amount : 0).toFixed(1)}%</div></div><div style="text-align:right"><div class="money"><b>${esc(IX.money(g.amount))}</b></div><div class="dim money" style="font-size:12px">Profit ${esc(IX.money(g.profit))}</div></div></div>`).join('') : '<p class="dim" style="margin:0">Category Totals Appear Here Once You Record Investments.</p>';
  };
  $('#iq', v).oninput = e => { q = e.target.value; draw(); };
  $('#ni', v).onclick = () => IX.editInvestor();
  v.addEventListener('click', e => { if (e.target.closest('[data-new]')) return IX.editInvestor(); const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewInvestor(tr.dataset.id); });
  IX.onData = draw; draw();
});

/* ---------- investor card ---------- */
IX.editInvestor = (id, after) => {
  const inv = id ? IX.clone(IX.get('investors', id)) : { name: '', phone: '', defPct: 0, catRates: [], notes: '', investments: [], payouts: [] };
  const m = IX.modal({ title: id ? 'Edit Investor' : 'New Investor', size: 'wide', body: `<div class="fg c2"><div class="f"><label>Investor Name *</label><input class="in" data-k="name" value="${esc(inv.name)}"></div><div class="f"><label>Phone / WhatsApp</label><input class="in" data-k="phone" type="tel" value="${esc(inv.phone || '')}"></div>
    <div class="f"><label>Default Profit Return %</label><input class="in" data-k="defPct" type="number" step="any" value="${esc(inv.defPct || 0)}"></div><div class="f"><label>Notes</label><input class="in" data-k="notes" value="${esc(inv.notes || '')}"></div>
    <div class="f span2"><label>Category-Wise Return % <span class="dim" style="font-weight:500">(E.g. Laptops 8%, Accessories 12% — Used Automatically When You Add An Investment)</span></label><div id="cr"></div><button class="btn sm" id="cra" type="button" style="margin-top:8px"><svg class="i"><use href="#i-plus"/></svg>Add Category Rate</button></div></div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save Investor</button>` });
  const cr = m.querySelector('#cr'); const row = (c = '', p = '') => `<div class="row" style="flex-wrap:nowrap;margin-bottom:6px"><input class="in sm" data-cc list="icL" placeholder="Category" value="${esc(c)}"><input class="in sm" data-cp type="number" step="any" placeholder="%" style="width:100px" value="${esc(p)}"><button class="btn ghost sm" data-x type="button" aria-label="Remove">×</button></div>`;
  cr.innerHTML = `<datalist id="icL">${IX.catList('products').map(c => `<option value="${esc(c)}">`).join('')}</datalist>` + (inv.catRates || []).map(r => row(r.cat, r.pct)).join('');
  m.querySelector('#cra').onclick = () => { cr.insertAdjacentHTML('beforeend', row()); cr.lastElementChild.querySelector('input').focus(); };
  cr.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) x.parentElement.remove(); });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await IX.confirm('Delete Investor?', `${inv.name} And All Their Investments And Payouts Will Be Removed.`, 'Delete')) { IX.remove('investors', id); m.close(); location.hash === '#investors' || IX.go('investors'); } });
  const save = () => { $$('[data-k]', m).forEach(el => inv[el.dataset.k] = el.type === 'number' ? num(el.value) : el.value.trim()); if (!inv.name) { IX.toast('Investor Name Is Required.', 'err'); return; }
    inv.catRates = [...cr.querySelectorAll('.row')].map(r => ({ cat: r.querySelector('[data-cc]').value.trim(), pct: num(r.querySelector('[data-cp]').value) })).filter(r => r.cat);
    const s = IX.IX_saved = IX.save('investors', inv); m.close(); IX.toast('Investor Saved'); after ? after(s) : (id ? IX.viewInvestor(s.id) : IX.viewInvestor(s.id)); };
  m.querySelector('[data-ok]').onclick = save; m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); } });
};

IX.viewInvestor = (id) => {
  const inv = IX.get('investors', id); if (!inv) return; const c = IX.invCalc(inv);
  const lbl = r => r.basis === 'product' ? `${esc(r.pname || (IX.get('products', r.pid) || {}).name || 'Product')} <span class="tag">${esc(num(r.units))} Of ${esc(num(r.lot) || num(r.units))} Units</span>` : r.basis === 'category' ? `Category: <b>${esc(r.cat || '')}</b>` : 'General Investment';
  const m = IX.modal({ title: inv.name, size: 'xl', body: `<div class="grid g4" style="margin-bottom:14px">${[['Invested', c.all], ['Profit Earned', c.profit], ['Paid Out', c.paidP + c.paidC], ['Profit Balance Due', c.due]].map(([l, n], i) => `<div class="card kpi ${i === 3 && n > 0 ? 'coral' : ''}"><div class="lbl">${l}</div><div class="val money">${esc(IX.money(n))}</div></div>`).join('')}</div>
    <div class="sm muted" style="margin-bottom:12px">${esc([inv.phone, inv.defPct ? 'Default Return ' + inv.defPct + '%' : '', (inv.catRates || []).map(r => r.cat + ' ' + r.pct + '%').join(', '), inv.notes].filter(Boolean).join(' · '))}</div>
    <div class="card-h"><h3>Investments</h3><button class="btn sm primary" data-ai><svg class="i"><use href="#i-plus"/></svg>Add Investment</button></div>
    ${c.rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Invested In</th><th class="r">Amount</th><th>Return</th><th class="r">Profit</th><th></th></tr></thead><tbody>${c.rows.map(r => `<tr><td>${esc(IX.fmtD(r.date, 'DD MMM YYYY'))}</td><td>${lbl(r)}${r.note ? `<br><span class="dim" style="font-size:12px">${esc(r.note)}</span>` : ''}${r.closed ? ' <span class="tag">Closed</span>' : ''}</td><td class="r money">${esc(IX.money(r.amount))}</td><td>${r.auto ? `${esc(r.pct)}% Of Sale Profit<br><span class="dim" style="font-size:12px">${esc(IX.fmtN(r.soldQty, 0))} Sold So Far</span>` : `${esc(r.pct)}% On Amount`}</td><td class="r money">${esc(IX.money(r.profit))}</td><td class="r"><button class="btn sm ghost" data-ei="${r.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="dim">No Investments Yet — Add The First One.</p>'}
    <div class="card-h" style="margin-top:18px"><h3>Payouts</h3><button class="btn sm" data-ap><svg class="i"><use href="#i-cash"/></svg>Record Payout</button></div>
    ${(inv.payouts || []).length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Type</th><th>Note</th><th class="r">Amount</th><th></th></tr></thead><tbody>${inv.payouts.slice().sort((a, b) => b.date.localeCompare(a.date)).map(p => `<tr><td>${esc(IX.fmtD(p.date, 'DD MMM YYYY'))}</td><td>${p.type === 'capital' ? 'Capital Returned' : 'Profit Paid'}</td><td>${esc(p.note || '')}</td><td class="r money">${esc(IX.money(p.amount))}</td><td class="r"><button class="btn sm ghost danger" data-dp="${p.id}" aria-label="Remove"><svg class="i"><use href="#i-trash"/></svg></button></td></tr>`).join('')}</tbody></table></div>` : '<p class="dim">No Payouts Recorded.</p>'}`,
    foot: '<button class="btn" data-ed><svg class="i"><use href="#i-edit"/></svg>Edit Investor</button><span class="grow"></span><button class="btn primary" data-done>Done</button>' });
  m.querySelector('[data-done]').onclick = () => { m.close(); IX.Store.emit('investors'); };
  m.querySelector('[data-ed]').onclick = () => { m.close(); IX.editInvestor(id); };
  m.querySelector('[data-ai]').onclick = () => { m.close(); IX.editInvestment(id); };
  m.querySelector('[data-ap]').onclick = () => { m.close(); payout(id); };
  m.addEventListener('click', async e => { const ei = e.target.closest('[data-ei]'); if (ei) { m.close(); IX.editInvestment(id, ei.dataset.ei); return; }
    const dp = e.target.closest('[data-dp]'); if (dp && await IX.confirm('Remove Payout?', 'This Payout Record Will Be Deleted.', 'Remove')) { const o = IX.clone(IX.get('investors', id)); o.payouts = o.payouts.filter(p => p.id !== dp.dataset.dp); IX.save('investors', o); m.close(); IX.viewInvestor(id); } });
};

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
  const m = IX.modal({ title: 'Record Payout', body: `<p class="muted" style="margin:0 0 12px;font-size:13px">${esc(inv.name)} · Profit Balance ${esc(IX.money(c.due))} · Capital Not Yet Returned ${esc(IX.money(c.capLeft))}</p><div class="fg c2"><div class="f"><label>Date</label><input class="in" id="pd" type="date" value="${IX.today()}"></div><div class="f"><label>Type</label><select class="in" id="pt"><option value="profit">Profit Paid</option><option value="capital">Capital Returned</option></select></div>
    <div class="f"><label>Amount *</label><input class="in" id="pa" type="number" step="any" value="${c.due > 0 ? IX.round(c.due, 2) : ''}"></div><div class="f"><label>Note</label><input class="in" id="pn" placeholder="E.g. Bank Transfer"></div></div>`, foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Save Payout</button>' });
  m.querySelector('#pt').onchange = e => { m.querySelector('#pa').value = IX.round(e.target.value === 'capital' ? c.capLeft : c.due, 2) || ''; };
  m.querySelector('[data-c]').onclick = () => { m.close(); IX.viewInvestor(invId); };
  const ok = () => { const a = num(m.querySelector('#pa').value); if (!(a > 0)) { IX.toast('Enter The Payout Amount.', 'err'); return; } const o = IX.clone(inv); o.payouts = (o.payouts || []).concat({ id: IX.uid('o'), date: m.querySelector('#pd').value || IX.today(), type: m.querySelector('#pt').value, amount: a, note: m.querySelector('#pn').value.trim() }); IX.save('investors', o); m.close(); IX.toast('Payout Recorded'); IX.viewInvestor(invId); };
  m.querySelector('[data-ok]').onclick = ok; m.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
}

/* investors created before the server knew this record type are pushed once more so nothing stays local-only */
setTimeout(() => { try { if (!localStorage.getItem('invoxa.invsync1') && IX.S.investors.length && IX.Account && IX.Account.license) { for (const x of IX.S.investors) IX.Store.queue('investors', x); localStorage.setItem('invoxa.invsync1', '1'); } } catch (e) {} }, 15000);
}
