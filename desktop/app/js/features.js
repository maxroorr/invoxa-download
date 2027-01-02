/* INVOXA features: what is switched on, who may do what (staff PIN), branches, IMEI history, installment plans, photos.
   Loaded before every page file: the pages ask these helpers instead of deciding for themselves. */
{
const IX = window.IX; const { $, $$, esc, num } = IX; const T = IX.DOC_TYPES;

/* ================= FEATURES ON / OFF ================= */
IX.FEATURES = [
  ['imei', 'IMEI / Serial Numbers', 'Scan The IMEI On Bills And Find Any Phone Later'], ['installments', 'Installments', 'Sell On Installments And See Who Has To Pay'], ['repairs', 'Repair Jobs', 'Job Cards For Phones And Laptops'],
  ['used', 'Buy Used Phones And Exchange', 'Seller Record, CNIC Photos And Old Phone In Exchange'], ['variants', 'Color And Size', 'One Product, Separate Stock For Every Color And Size'], ['bundles', 'Bundles', 'Many Items In One Price'],
  ['closing', 'Day Closing', 'Count The Cash Every Evening'], ['loads', 'Load And Wallets', 'Easyload, JazzCash And Easypaisa Counter'], ['cheques', 'Cheques', 'Reminder One Day Before The Date'],
  ['staff', 'Staff Login', 'A PIN For Every Person'], ['salaries', 'Attendance And Salaries', 'Attendance, Advance And Monthly Salary'], ['commission', 'Salesman Commission', 'Commission From Every Sale'],
  ['branches', 'Branches', 'Separate Stock For Every Shop'], ['catalogue', 'Online Catalogue', 'A Shop Link For Your Customers'], ['rates', 'Change Many Rates', 'New Prices For A Whole Category']];
/* features made for one trade stay out of the way until that trade is chosen */
IX.OPTIN = new Set();
IX.feat = k => { const v = (IX.S.settings.features || {})[k]; return v === undefined ? !IX.OPTIN.has(k) : v !== false; };

/* ================= STAFF: WHO MAY DO WHAT ================= */
IX.PERM_GROUPS = [
  ['Selling', [['bills', 'Make Bills And Quotations', 'Invoices, Quick POS, Installments, Repair Jobs, Customers'], ['price', 'Change Prices On Bills Or Give Discount', ''], ['pay', 'Receive Payments', 'Payments, Day Closing, Load, Cheques, Used Phones'], ['delete', 'Delete, Cancel Or Change Saved Bills', 'Owner PIN Is Asked When Off']]],
  ['Products And Online Shop', [['stock', 'See Products And Stock', ''], ['products', 'Add And Change Products', 'Names, Pictures, Prices, Categories, Colors, Bundles'], ['count', 'Change Stock Quantity', 'Opening Stock, Stock Count, Branch Transfers'], ['online', 'Online Shop', 'Shop Page, What It Shows, Online Orders']]],
  ['Buying And Spending', [['buy', 'Purchases And Suppliers', 'Purchase Bills, What To Order, Supplier Claims'], ['spend', 'Expenses', 'Rent, Bills And Other Costs']]],
  ['Money And Office', [['profit', 'See Cost And Profit', 'Hidden On Every Page When Off'], ['investors', 'See Investors', 'Hidden From Menu When Off'], ['reports', 'Dashboard And Reports', 'Total Sales And Every Report'], ['team', 'Staff, Salaries And Commission', ''], ['settings', 'Settings', 'Company, Printers, Backup']]]];
IX.PERMS = IX.PERM_GROUPS.flatMap(g => g[1]);
/* ready positions: what it is for, what it opens, only look */
IX.JOBS = { Salesman: ['Makes Bills And Gives Discount', ['bills', 'pay', 'stock', 'price']], Cashier: ['Makes Bills And Takes Money', ['bills', 'pay', 'stock']], 'Product Manager': ['Adds And Manages Products And The Online Shop', ['stock', 'products', 'count', 'online']], 'Store Keeper': ['Counts Stock And Buys Goods', ['stock', 'count', 'buy']], Technician: ['Repair Jobs And Bills', ['bills', 'stock']], Manager: ['Everything Except Investors', ['bills', 'pay', 'stock', 'price', 'delete', 'products', 'count', 'online', 'buy', 'spend', 'profit', 'reports', 'team', 'settings']], Accountant: ['Can Only Look At Money And Reports', ['bills', 'pay', 'stock', 'buy', 'spend', 'profit', 'reports', 'team'], true] };
/* before 1.9 one switch ("reports") opened all of these; people saved then keep what they had */
const OLD = ['products', 'count', 'online', 'buy', 'spend', 'team', 'settings']; const hasP = (p, k) => p[k] !== undefined ? !!p[k] : OLD.includes(k) ? !!p.reports : false;
const may = (p, k) => hasP(p, k) || (k === 'stock' && (hasP(p, 'products') || hasP(p, 'count')));
IX.permsOf = s => Object.fromEntries(IX.PERMS.map(([k]) => [k, may(s.perms || {}, k)]));
let meId = '';
Object.defineProperty(IX, 'me', { get: () => (meId ? IX.get('staff', meId) || null : null) });
IX.can = p => { if (!meId) return true; const m = IX.me; return !!(m && m.active !== false && may(m.perms || {}, p)); };
const NEED = IX.NEED = { dashboard: 'reports', invoices: 'bills', quotes: 'bills', pos: 'bills', recurring: 'bills', returns: 'bills', installments: 'bills', repairs: 'bills', imei: 'bills', customers: 'bills', whatsapp: 'bills', payments: 'pay', closing: 'pay', loads: 'pay', cheques: 'pay', used: 'pay',
  products: 'stock', categories: 'products', bundles: 'products', variants: 'products', rates: 'products', branches: 'count', catalogue: 'online', investors: 'investors', investor: 'investors', purchases: 'buy', suppliers: 'buy', expenses: 'spend', staff: 'team', salaries: 'team', commission: 'team', reports: 'reports', settings: 'settings', account: 'owner', support: '' };
const FEAT_OF = IX.FEAT_OF = { imei: 'imei', installments: 'installments', repairs: 'repairs', used: 'used', variants: 'variants', bundles: 'bundles', closing: 'closing', loads: 'loads', cheques: 'cheques', staff: 'staff', salaries: 'salaries', commission: 'commission', branches: 'branches', catalogue: 'catalogue', rates: 'rates' };
IX.canGo = r => { if (FEAT_OF[r] && !IX.feat(FEAT_OF[r])) return false; if (!meId) return true; const n = NEED[r]; return n === 'owner' ? false : !n || [].concat(n).some(IX.can); };
IX.homePage = () => ['dashboard', 'pos', 'invoices', 'products', 'payments', 'catalogue', 'online', 'purchases', 'expenses', 'reports', 'staff', 'investors', 'settings', 'support'].find(r => IX.canGo(r)) || 'support';
/* PINs: the owner's PIN of this device, or the one shared with every device once staff have a PIN */
const activeStaff = () => IX.feat('staff') ? IX.S.staff.filter(s => s.active !== false && s.pin) : [];
IX.ownerHashes = () => [IX.S.settings.pinHash, activeStaff().length ? IX.S.settings.ownerPin : ''].filter(Boolean);
IX.lockNeeded = () => !!(IX.S.settings.pinHash || (IX.S.settings.ownerPin && activeStaff().length));
IX.isPinUsed = async (pin, exceptId) => { const h = await IX.sha(pin); return IX.S.staff.some(s => s.id !== exceptId && s.pin === h) || [IX.S.settings.pinHash, IX.S.settings.ownerPin].includes(h); };
IX.signInPin = async pin => { const h = await IX.sha(pin); if (IX.ownerHashes().includes(h)) { meId = ''; IX.unlocked = true; IX.applyMe(); return true; } const s = activeStaff().find(x => x.pin === h); if (!s) return false; meId = s.id; IX.unlocked = true; IX.markPresent && IX.markPresent(s); IX.applyMe(); return true; };
IX.signInOwner = () => { meId = ''; IX.unlocked = true; IX.applyMe(); };
IX.applyMe = () => { document.documentElement.classList.toggle('no-profit', !IX.can('profit')); document.documentElement.classList.toggle('is-staff', !!meId); document.documentElement.classList.toggle('no-rep', !IX.can('reports')); document.querySelectorAll('.drawer,.drawer-bg,.modal-bg').forEach(x => x.remove()); const c = document.documentElement.classList; c.toggle('no-products', !IX.can('products')); c.toggle('no-count', !IX.can('count')); IX.buildNav(); IX.paintLock(); IX.paintNew(); };
/* the big "New" button and the bar at the bottom of a phone follow what this person may do */
IX.paintNew = () => { const k = IX.can('bills') && !(IX.me && IX.me.view) ? ['new-invoice', 'New Invoice'] : IX.can('products') && !(IX.me && IX.me.view) ? ['new-product', 'New Product'] : IX.can('spend') && !(IX.me && IX.me.view) ? ['new-expense', 'New Expense'] : null;
  const b = $('.top .new-btn') || $('.new-btn'); if (b) { b.hidden = !k; if (k) { b.dataset.act = k[0]; b.querySelector('span').textContent = k[1]; } } const t = $('#tabbar'); if (!t) return; const n = t.querySelector('.tb-new'); n.hidden = !k; if (k) { n.dataset.act = k[0]; n.setAttribute('aria-label', k[1]); }
  const all = IX.NAV.flatMap(g => g[1]); const L = ['dashboard', 'invoices', 'pos', 'products', 'online', 'catalogue', 'purchases', 'expenses', 'customers', 'categories', 'staff', 'support'].filter(r => IX.canGo(r) && all.some(x => x[0] === r)).slice(0, 3); const SH = { dashboard: 'Home', pos: 'POS', products: 'Products', online: 'Orders', catalogue: 'Shop', support: 'Help' }; const IC = { pos: 'cart' };
  $$('a', t).forEach(a => a.remove()); L.forEach((r, i) => { const x = all.find(y => y[0] === r); const a = document.createElement('a'); a.href = '#' + r; a.dataset.tab = r; a.innerHTML = `<svg class="i"><use href="#i-${IC[r] || x[2]}"/></svg><span>${esc(SH[r] || x[1])}</span>`; (i < 2 ? n : $('#tabMore')).before(a); }); };
IX.paintLock = () => { let b = $('#lockBtn'); const on = IX.lockNeeded(); if (!on) { b && b.remove(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'lockBtn'; b.className = 'btn sm'; b.title = 'Lock Screen'; $('#meBox').before(b); b.onclick = async () => { await IX.lock(); IX.render(); }; }
  b.innerHTML = `<svg class="i"><use href="#i-lock"/></svg><span>${esc(IX.me ? IX.me.name : 'Lock')}</span>`; };
/* something this person may not do alone: the owner types the PIN once */
IX.ownerOK = (perm, what = '') => new Promise(res => {
  if (IX.can(perm)) return res(true); let ok = false;
  const m = IX.modal({ title: 'Owner PIN Needed', body: `<p class="muted" style="margin-top:0">${esc(what || 'Ask The Owner To Type The PIN To Continue.')}</p><div class="f"><label>Owner PIN</label><input class="in" id="opin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div><p class="err" id="operr" role="alert"></p>`,
    foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Continue</button>', onClose: () => res(ok) });
  const go = async () => { if (IX.ownerHashes().includes(await IX.sha(m.querySelector('#opin').value.trim()))) { ok = true; m.close(); } else { m.querySelector('#operr').textContent = 'Wrong PIN. Try Again.'; m.querySelector('#opin').value = ''; } };
  m.querySelector('[data-ok]').onclick = go; m.querySelector('[data-c]').onclick = () => m.close(); m.querySelector('#opin').onkeydown = e => { if (e.key === 'Enter') go(); };
});
/* a price below the list price: how much discount does this bill really give on each stock item? */
IX.discountOver = doc => { if (!meId || !T[doc.type]?.sale || doc.type === 'credit') return null; const max = IX.can('price') ? num((IX.me || {}).maxDisc) : 0; const c = IX.calc(doc); const after = c.gross - c.lineDisc; const r = after ? (after - c.docDisc) / after : 1;
  for (const [i, it] of (doc.items || []).entries()) { const p = it.pid && IX.get('products', it.pid); if (!p || it.bid || it.repair || !num(p.price) || !num(it.qty)) continue; const unit = c.lines[i].net * r / num(it.qty); const off = (1 - unit / IX.priceFor(p, it)) * 100; if (off > max + .05) return { name: it.name, off, max }; } return null; };

/* ================= BRANCHES ================= */
IX.branchList = () => IX.S.branches.slice().sort((a, b) => (b.id === 'main') - (a.id === 'main') || a.name.localeCompare(b.name));
IX.branchOn = () => IX.feat('branches') && IX.S.branches.length > 1;
let bSel = null; try { bSel = localStorage.getItem('invoxa.branch'); } catch (e) {}
IX.branch = () => { const m = IX.me; if (m && m.branch && IX.get('branches', m.branch)) return m.branch; if (bSel === 'all' && !meId) return ''; return bSel && IX.get('branches', bSel) ? bSel : 'main'; };
IX.setBranch = b => { bSel = b; try { localStorage.setItem('invoxa.branch', b); } catch (e) {} IX.bump(); IX.Store.emit('branch'); };
IX.branchName = id => (IX.get('branches', id || 'main') || {}).name || 'Main Shop';
/* every new record remembers its branch and who made it */
IX.stampNew = (kind, o) => { if (['docs', 'jobs', 'loads', 'closings', 'expenses', 'used', 'hr', 'orders', 'builds', 'supclaims', 'rolls', 'appts'].includes(kind)) { if (!o.branch && IX.branchOn()) o.branch = IX.branch() || 'main'; if (!o.by && IX.me) o.by = IX.me.name; } if (kind === 'products' && !o.by && IX.me) o.by = IX.me.name; };

/* ================= IMEI / SERIAL NUMBERS ================= */
IX.imeiKey = s => String(s || '').replace(/[\s\-]/g, '').toUpperCase();
/* one pass over all bills: where is every number now, and what happened to it */
IX.serials = () => IX.memo('serials', () => {
  const m = new Map(); const g = (k, pid) => { k = IX.imeiKey(k); let r = m.get(k); if (!r) m.set(k, r = { key: k, pid, in: false, known: false, hist: [] }); if (pid) r.pid = pid; return r; };
  for (const p of IX.S.products) for (const k of p.serials || []) { const r = g(k, p.id); r.in = true; r.known = true; r.branch = 'main'; }
  const ev = []; for (const d of IX.S.docs) { if (d.void || d.status === 'draft' || !['invoice', 'receipt', 'credit', 'bill', 'preturn'].includes(d.type)) continue; ev.push([d.date, d.createdAt || 0, d]); for (const c of d.claims || []) if (c.kind === 'replace' && (c.imeiBack || c.imeiNew)) ev.push([c.date, c.at || 0, d, c]); }
  for (const t of IX.S.transfers) if ((t.items || []).some(i => (i.imeis || []).length)) ev.push([t.date, t.createdAt || 0, null, null, t]);
  ev.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]);
  for (const [date, at, d, c, t] of ev) {
    if (t) { for (const it of t.items) for (const k of it.imeis || []) { const r = g(k, it.pid); r.branch = t.to; r.hist.push({ date, at, what: 'Moved', with: `${IX.branchName(t.from)} To ${IX.branchName(t.to)}`, number: '' }); } continue; }
    const w = IX.party(d).name || 'Walk-In Customer', ph = IX.party(d).phone || '';
    if (c) { if (c.imeiBack) { const r = g(c.imeiBack, c.pid); r.in = !c.damaged; r.hist.push({ date, at, what: 'Came Back', with: w, phone: ph, number: d.number, doc: d.id }); } if (c.imeiNew) { const r = g(c.imeiNew, c.pid); r.in = false; r.sold = { doc: d.id, date: d.date, to: w, phone: ph, item: d.items.find(i => i.id === c.line) }; r.hist.push({ date, at, what: 'Given As Replacement', with: w, phone: ph, number: d.number, doc: d.id }); } continue; }
    for (const it of d.items || []) for (const k of it.imeis || []) { const r = g(k, it.pid); r.known = true; r.name = it.name; r.branch = d.branch || 'main'; const h = { date, at, with: w, phone: ph, number: d.number, doc: d.id };
      if (d.type === 'invoice' || d.type === 'receipt') { r.in = false; r.sold = { doc: d.id, date, to: w, phone: ph, item: it }; r.hist.push({ ...h, what: 'Sold' }); }
      else if (d.type === 'credit') { r.in = !it.damaged; r.sold = null; r.hist.push({ ...h, what: 'Came Back' }); }
      else if (d.type === 'bill') { r.in = true; r.sold = null; r.hist.push({ ...h, what: 'Bought' }); } else { r.in = false; r.hist.push({ ...h, what: 'Returned To Supplier' }); } } }
  for (const j of IX.S.jobs) if (j.imei) g(j.imei).hist.push({ date: j.date, at: j.createdAt || 0, what: 'Repair', with: j.name, phone: j.phone, number: j.no, job: j.id });
  for (const r of m.values()) r.hist.sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  return m; });
IX.freeSerials = pid => { const b = IX.branchOn() ? IX.branch() : ''; return [...IX.serials().values()].filter(r => r.pid === pid && r.in && (!b || (r.branch || 'main') === b)).map(r => r.key); };
IX.needsImei = it => IX.feat('imei') && it && it.pid && !!(IX.get('products', it.pid) || {}).serial;
/* add one number to a bill line; returns the reason when it cannot be added */
IX.addImei = (doc, it, raw) => { const k = IX.imeiKey(raw); if (!k) return 'Type A Number.'; if (k.length < 4 || k.length > 40) return 'This Number Is Not Complete.';
  if ((doc.items || []).some(x => (x.imeis || []).includes(k))) return 'This Number Is Already On This Bill.';
  const r = IX.serials().get(k); const own = IX.get('docs', doc.id); const mine = own && (own.items || []).some(x => (x.imeis || []).includes(k));
  if (r && !mine) { if (r.pid && it.pid && r.pid !== it.pid && r.known) return `This Number Belongs To ${(IX.get('products', r.pid) || {}).name || r.name || 'Another Product'}.`;
    if (['invoice', 'receipt', 'preturn'].includes(doc.type) && !r.in && r.known) return r.sold ? `Already Sold To ${r.sold.to} On ${IX.fmtD(r.sold.date)}.` : 'This Number Is Not In Stock.';
    if (doc.type === 'bill' && r.in) return 'This Number Is Already In Stock.'; }
  it.imeis = (it.imeis || []).concat(k); if (it.imeis.length > num(it.qty)) it.qty = it.imeis.length; return ''; };
IX.imeiMissing = doc => { if (!['invoice', 'receipt', 'bill'].includes(doc.type)) return null; for (const it of doc.items || []) { if (!IX.needsImei(it)) continue; const n = Math.round(num(it.qty)) - (it.imeis || []).length; if (n > 0) return { it, n }; } return null; };
IX.imeiOver = doc => (doc.items || []).find(it => (it.imeis || []).length > num(it.qty));
/* the box under a bill line */
IX.imeiBox = (it, i, type) => { if (!['invoice', 'receipt', 'credit', 'bill', 'preturn', 'delivery'].includes(type) || !(IX.needsImei(it) || (it.imeis || []).length)) return ''; const n = (it.imeis || []).length, q = Math.max(n, Math.round(num(it.qty)) || 0); const list = ['invoice', 'receipt', 'preturn'].includes(type) ? IX.freeSerials(it.pid).filter(k => !(it.imeis || []).includes(k)).slice(0, 200) : [];
  return `<div class="imei-box" data-im="${i}">${(it.imeis || []).map(k => `<span class="imei-chip">${esc(k)}<button type="button" data-imx="${esc(k)}" aria-label="Remove ${esc(k)}">×</button></span>`).join('')}${n < q || !n ? `<input class="in sm" data-imin="${i}" list="iml${i}" placeholder="Scan Or Type IMEI (${n} Of ${q} Added)" aria-label="IMEI Or Serial Number" autocomplete="off"><datalist id="iml${i}">${list.map(k => `<option value="${esc(k)}">`).join('')}</datalist>` : `<span class="imei-ok">${n} Of ${q} Added</span>`}</div>`; };
/* warranty in months, printed on the bill and used by IMEI Search */
IX.warrantyOf = it => num(it.warranty ?? (it.pid ? (IX.get('products', it.pid) || {}).warranty : 0));
IX.warrantyTill = (d, it) => { const m = IX.warrantyOf(it); return m > 0 ? IX.addMonths(d.date, m) : ''; };
IX.lineExtra = (doc, it) => { const t = T[doc.type]; const out = []; if ((it.imeis || []).length) out.push('IMEI: ' + it.imeis.join(', ')); if (t && t.sale && doc.type !== 'credit' && doc.type !== 'delivery') { const m = IX.warrantyOf(it); if (m > 0) out.push(`Warranty: ${m} Month${m === 1 ? '' : 's'}${doc.type === 'invoice' || doc.type === 'receipt' ? ', Till ' + IX.fmtD(IX.warrantyTill(doc, it)) : ''}`); } if (IX.lineMore) IX.lineMore(doc, it, out); return out; };

/* ================= INSTALLMENT PLANS ================= */
/* the plan sits on the bill; what is paid is worked out from the bill's own payments, so the two can never disagree */
IX.planRows = doc => { const pl = doc.plan; if (!pl || !pl.rows || !pl.rows.length) return []; const c = IX.calc(doc); const t = IX.today(); const rows = pl.rows.map(r => ({ ...r, amount: num(r.amount) })); const adv = num(pl.advance);
  let left = Math.max(0, IX.round(c.total - adv, 2)); rows.forEach((r, i) => { r.amount = i === rows.length - 1 ? IX.round(left, 2) : Math.min(r.amount, left); left = IX.round(left - r.amount, 2); });
  let got = Math.max(0, IX.round(c.paid - adv, 2)); for (const r of rows) { r.paid = Math.min(got, r.amount); got = IX.round(got - r.paid, 2); r.left = IX.round(r.amount - r.paid, 2); r.state = r.left <= .009 ? 'paid' : r.date < t ? 'late' : r.date === t ? 'today' : 'wait'; } return rows; };
IX.lateOf = doc => { if (IX.calc(doc).due <= .009) return null; const l = IX.planRows(doc).filter(r => r.state === 'late'); return l.length ? { date: l[0].date, amount: IX.round(l.reduce((a, r) => a + r.left, 0), 2), n: l.length } : null; };
IX.planHTML = (doc, thermal) => { const rows = IX.planRows(doc); if (!rows.length) return ''; const g = doc.plan.guarantor || {}; const st = { paid: 'Paid', late: 'Late', today: 'Due Today', wait: '' };
  if (thermal) return `<hr><div class="b">Installments</div>${rows.map(r => `<div class="row"><span>${r.n}. ${esc(IX.fmtD(r.date, 'DD/MM/YYYY'))}${r.state === 'paid' ? ' Paid' : ''}</span><span>${esc(IX.fmtN(r.amount))}</span></div>`).join('')}`;
  return `<div class="plan-b"><div class="lbl">Installment Plan</div><table class="it plan"><thead><tr><th>No.</th><th>Date</th><th class="r">Amount</th><th class="r">Paid</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.n}</td><td>${esc(IX.fmtD(r.date))}</td><td class="r">${esc(IX.money(r.amount))}</td><td class="r">${r.paid ? esc(IX.money(r.paid)) : ''}</td><td>${st[r.state]}</td></tr>`).join('')}</tbody></table>${g.name ? `<div class="sm" style="margin-top:6px">Guarantor: ${esc([g.name, g.phone, g.cnic].filter(Boolean).join(', '))}</div>` : ''}<div class="sm" style="margin-top:4px">The Price Is Fixed On The First Day. No Extra Charge Is Added Later.</div></div>`; };

/* ================= PHOTOS (kept outside the main file, so the app stays fast) ================= */
const DB = () => DB.p || (DB.p = new Promise((ok, no) => { try { const r = indexedDB.open('invoxa-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }));
const tx = async (mode, fn) => { const db = await DB(); return new Promise((ok, no) => { const t = db.transaction('p', mode); const q = fn(t.objectStore('p')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
const UPQ = 'invoxa.photoq'; const upq = () => { try { return JSON.parse(localStorage.getItem(UPQ) || '[]'); } catch (e) { return []; } }; const setQ = a => { try { localStorage.setItem(UPQ, JSON.stringify(a)); } catch (e) {} };
/* the upload list remembers which business each photo belongs to, so a shared computer never mixes two accounts */
const orgNow = () => { const A = IX.Account; return (A && A.enabled && A.orgKey && A.orgKey()) || ''; };
IX.Photos = {
  async add(file, max = 900) { const data = await IX.imgToData(file, max, 'image/jpeg', .62); const id = IX.uid('ph'); await tx('readwrite', s => s.put(data, id)); setQ(upq().concat({ id, org: orgNow() })); setTimeout(IX.Photos.push, 1500); return id; },
  async put(id, data, up) { await tx('readwrite', s => s.put(data, id)); if (up) setQ(upq().filter(x => x.id !== id).concat({ id, org: orgNow() })); },
  async get(id) { if (!id) return ''; let d = ''; try { d = await tx('readonly', s => s.get(id)); } catch (e) {} if (d) return d; const A = IX.Account; if (A && A.enabled && A.orgKey && A.orgKey() && navigator.onLine) { try { const r = await A.api(`/api/photos/${encodeURIComponent(id)}?org=${encodeURIComponent(A.orgKey())}`); if (r.data) { await IX.Photos.put(id, r.data); return r.data; } } catch (e) {} } return ''; },
  async del(id) { if (!id) return; try { await tx('readwrite', s => s.delete(id)); } catch (e) {} setQ(upq().filter(x => x.id !== id)); const A = IX.Account; if (A && A.enabled && A.orgKey && A.orgKey()) A.api(`/api/photos/${encodeURIComponent(id)}?org=${encodeURIComponent(A.orgKey())}`, { method: 'DELETE' }).catch(() => {}); },
  /* only the photos of this business's own records */
  async all() { const mine = new Set(IX.S.used.flatMap(u => Object.values(u.photos || {}))); try { const db = await DB(); return await new Promise((ok, no) => { const o = {}; const c = db.transaction('p').objectStore('p').openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return ok(o); if (mine.has(k.key)) o[k.key] = k.value; k.continue(); }; c.onerror = () => no(c.error); }); } catch (e) { return {}; } },
  async clear() { const keep = new Set(upq().map(x => x.id)); try { await tx('readwrite', s => { const c = s.openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return; if (!keep.has(k.key)) k.delete(); k.continue(); }; return c; }); } catch (e) {} },
  async push() { const A = IX.Account; if (IX.Photos.busy || !A || !A.enabled || !A.orgKey || !A.orgKey() || !navigator.onLine) return; IX.Photos.busy = true;
    try { for (const { id, org } of upq()) { if (org && org !== A.orgKey()) continue; const data = await tx('readonly', s => s.get(id)); if (data) try { await A.api('/api/photos', { method: 'POST', body: { org: A.orgKey(), id, data } }); } catch (e) { if (e.status !== 400) throw e; } setQ(upq().filter(x => x.id !== id)); } } catch (e) { /* tried again later */ } IX.Photos.busy = false; }
};
addEventListener('online', () => IX.Photos.push()); setInterval(() => IX.Photos.push(), 120e3);
/* a square to add or see one photo; `store` is the object that keeps the photo ids */
IX.photoSlots = (host, store, slots) => { const draw = async () => { host.innerHTML = slots.map(([k, l]) => `<label class="ph-slot ${store[k] ? 'on' : ''}" data-k="${k}"><span>${store[k] ? 'Opening…' : 'Add ' + esc(l)}</span><input type="file" accept="image/*" hidden></label>`).join('');
    for (const [k, l] of slots) if (store[k]) { const el = host.querySelector(`[data-k="${k}"]`); const d = await IX.Photos.get(store[k]); if (!el.isConnected) return; el.innerHTML = d ? `<img src="${d}" alt="${esc(l)}"><button type="button" data-rm aria-label="Remove ${esc(l)}">×</button><input type="file" accept="image/*" hidden>` : `<span>${esc(l)}<br>On Another Device</span><input type="file" accept="image/*" hidden>`; } };
  host.onchange = async e => { const s = e.target.closest('.ph-slot'); const f = e.target.files && e.target.files[0]; if (!s || !f) return; try { store[s.dataset.k] = await IX.Photos.add(f); draw(); } catch (x) { IX.toast('This Photo Could Not Be Added.', 'err'); } };
  host.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { e.preventDefault(); store[b.closest('.ph-slot').dataset.k] = ''; draw(); } }; draw(); };

/* ================= SMALL SHARED PIECES ================= */
IX.ico = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
IX.kpis = list => `<div class="grid kp ${list.length === 4 ? 'g4' : 'g3'}" style="margin-bottom:14px">${list.map(([l, v, c, raw]) => `<div class="card kpi ${c || ''}"><div class="lbl">${esc(l)}</div><div class="val ${raw ? '' : 'money'}">${esc(raw ? v : IX.money(v))}</div></div>`).join('')}</div>`;
IX.head = (h, p, acts = '') => `<div class="page-h"><div><h1>${esc(h)}</h1><p>${esc(p)}</p></div><div class="row">${acts}</div></div>`;
IX.nextNo = (kind, pre) => pre + '-' + String(IX.S[kind].concat(IX.S.trash.filter(t => t.k === kind).map(t => t.o)).reduce((a, x) => (String(x.no || '').startsWith(pre + '-') ? Math.max(a, num(String(x.no).split('-')[1])) : a), 0) + 1).padStart(4, '0');
IX.waLink = (phone, text) => `https://wa.me/${IX.waNumber(phone)}?text=${encodeURIComponent(text)}`;
IX.openWa = (phone, text) => { if (!phone) { IX.toast('No Mobile Number Saved.', 'err'); return; } const a = document.createElement('a'); a.href = IX.waLink(phone, text); a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
IX.shopSign = () => IX.S.settings.company.name ? '\n\n' + IX.S.settings.company.name + (IX.S.settings.company.phone ? '\n' + IX.S.settings.company.phone : '') : '';
/* customer by name + mobile: found, or added */
IX.customerFor = (name, phone) => { name = String(name || '').trim(); phone = String(phone || '').trim(); if (!name) return null; const n = phone && IX.waNumber(phone); let c = n && IX.S.customers.find(x => x.phone && IX.waNumber(x.phone) === n && x.name.toLowerCase() === name.toLowerCase()); if (!c) c = IX.S.customers.find(x => x.name.toLowerCase() === name.toLowerCase() && (!phone || !x.phone)); if (!c) c = IX.save('customers', { name, phone }, true); else if (phone && !c.phone) { c.phone = phone; IX.save('customers', c, true); } return c; };
IX.snap = c => c ? { name: c.name, company: c.company, address: c.address, city: c.city, phone: c.phone, email: c.email, taxNo: c.taxNo } : null;
IX.blankSale = (type, o = {}) => { const s = IX.S.settings; return { type, number: IX.nextNumber(type, false), date: IX.today(), due: IX.today(), termsDays: 0, partyId: '', items: [], discount: 0, discType: 'pct', shipping: 0, fees: [], notes: T[type].sale ? s.defaultNotes : '', terms: '', payments: [], po: '', salesperson: IX.me ? IX.me.name : '', payMethod: '', template: s.template, accent: s.accent, custom: [], shipTo: '', status: 'sent', roundTotal: false, ...o }; };
IX.line = (p, o = {}) => ({ id: IX.uid('l'), pid: p ? p.id : '', name: p ? p.name : '', desc: p ? p.desc || '' : '', qty: 1, unit: (p && p.unit) || 'Pcs', price: p ? num(p.price) : 0, cost: p ? num(p.cost) : 0, disc: 0, discType: 'pct', tax: (p && p.tax) || IX.S.settings.defaultTax, sku: (p && p.sku) || '', ...o });
IX.noTax = () => (IX.S.settings.taxes.find(t => !num(t.rate)) || { id: 0 }).id;
IX.payOpts = cur => IX.S.settings.payMethods.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
/* money the shop earns besides bills: commission on load and wallets */
IX.otherIncome = (a, b) => IX.S.loads.reduce((x, l) => x + (l.date >= a && l.date <= b ? num(l.fee) : 0), 0);
IX.F = (id, l, v = '', type = 'text', ex = '') => `<div class="f"><label for="${id}">${l}</label><input class="in" id="${id}" type="${type}" ${type === 'number' ? 'step="any" inputmode="decimal"' : ''} value="${esc(v)}" ${ex}></div>`;
IX.pickProduct = (input, onPick, opt = {}) => IX.autocomplete(input, q => { const sm = IX.stockMap(); return IX.S.products.filter(p => (!opt.goods || !p.service) && (!q || (p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '')).toLowerCase().includes(q)) && !(p.used && (sm.get(p.id) || 0) <= 0)).map(p => ({ label: p.name, hint: (p.service ? 'Service' : 'Stock ' + IX.fmtN(sm.get(p.id) || 0, 0)) + ' · ' + IX.money(p.price), p })); }, x => onPick(x.p));
IX.pickCustomer = (input, phone) => IX.autocomplete(input, q => IX.S.customers.filter(c => !q || (c.name + ' ' + (c.phone || '')).toLowerCase().includes(q)).map(c => ({ label: c.name, hint: c.phone || '', c })), x => { input.value = x.c.name; if (phone) phone.value = x.c.phone || ''; });
}
