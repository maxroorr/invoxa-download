/* INVOXA modules: customers, suppliers, products & stock, expenses */
{
const IX = window.IX; const { $, $$, esc, num } = IX;
const T = IX.DOC_TYPES;

/* ================= CONTACTS ================= */
IX.partyStats = (kind, id) => {
  const docs = IX.S.docs.filter(d => d.partyId === id && !d.void && d.status !== 'draft');
  let billed = 0, paid = 0, due = 0, last = '';
  for (const d of docs) { if (!T[d.type].pay) continue; const c = IX.calc(d); const sg = (d.type === 'credit' || d.type === 'preturn') ? -1 : 1; billed += sg * c.total; paid += sg * c.paid; due += sg * c.due; if (d.date > last) last = d.date; }
  return { docs, billed, paid, due, last };
};
function partyList(v, kind) {
  const isC = kind === 'customers'; let q = '', grp = 'All';
  v.innerHTML = `<div class="page-h"><div><h1>${isC ? 'Customers' : 'Suppliers'}</h1><p>${isC ? 'Your Clients, Their Balances And Full History.' : 'Vendors You Buy From And What You Owe Them.'}</p></div>
    <div class="row"><label class="btn"><svg class="i"><use href="#i-upload"/></svg>Import CSV<input type="file" accept=".csv,text/csv" hidden id="imp"></label><button class="btn" id="exp">Export CSV</button>${isC ? '<button class="btn" id="gm"><svg class="i"><use href="#i-tag"/></svg><span>Groups</span></button>' : ''}<button class="btn primary" id="add"><svg class="i"><use href="#i-plus"/></svg>New ${isC ? 'Customer' : 'Supplier'}</button></div></div>
    <div class="row" style="margin-bottom:14px"><div class="search-in" style="width:min(380px,100%)"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="q" placeholder="Search Name, Phone, Company…"></div>${isC ? '<div class="chips grow" id="gch"></div>' : ''}</div><div id="lst"></div>`;
  const draw = () => {
    if (isC) { const cnt = {}; for (const c of IX.S.customers) if (c.group) cnt[c.group] = (cnt[c.group] || 0) + 1; $('#gch', v).innerHTML = IX.catList('customers').length ? IX.catChips('customers', grp) : ''; }
    const list = IX.S[kind].filter(c => (grp === 'All' || c.group === grp)).filter(c => !q || (c.name + ' ' + (c.company || '') + ' ' + (c.phone || '') + ' ' + (c.email || '')).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    $('#lst', v).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>City</th><th class="r">${isC ? 'Total Sales' : 'Total Purchases'}</th><th class="r">Balance</th><th>Last Activity</th></tr></thead><tbody>
      ${list.slice(0, 300).map(c => { const st = IX.partyStats(kind, c.id); return `<tr class="click" data-id="${c.id}"><td><div class="row" style="flex-wrap:nowrap"><span class="avatar" style="width:34px;height:34px;font-size:13px;flex:none">${esc(c.name.slice(0, 2).toUpperCase())}</span><div><b>${esc(c.name)}</b>${c.group ? ` <span class="tag" style="background:${IX.catColor(c.group, 'customers')}1a;color:${IX.catColor(c.group, 'customers')}">${esc(c.group)}</span>` : ''}${c.company ? `<br><span class="dim" style="font-size:12px">${esc(c.company)}</span>` : ''}</div></div></td><td>${esc(c.phone || '')}</td><td>${esc(c.email || '')}</td><td>${esc(c.city || '')}</td><td class="r money">${esc(IX.money(st.billed))}</td><td class="r money" style="color:${st.due > 0 ? 'var(--coral)' : 'inherit'}">${esc(IX.money(st.due))}</td><td>${st.last ? esc(IX.fmtD(st.last, 'DD MMM YYYY')) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`
      : IX.empty(`No ${isC ? 'Customers' : 'Suppliers'} Yet`, isC ? 'Add A Customer Or Import Them From A CSV File.' : 'Add A Supplier To Record Purchase Bills.');
  };
  let qt; $('#q', v).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value.toLowerCase(); draw(); }, 120); };
  $('#add', v).onclick = () => IX.editParty(kind);
  if (isC) { $('#gm', v).onclick = () => IX.manageCategories('customers', draw); $('#gch', v).onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { grp = b.dataset.cat; draw(); } }; }
  v.addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) IX.viewParty(kind, tr.dataset.id); });
  $('#exp', v).onclick = () => IX.saveFile(`${kind}-${IX.today()}.csv`, IX.toCSV([['Name', 'Company', 'Phone', 'Email', 'Address', 'City', 'Country', 'Tax No', 'Payment Terms', 'Notes'], ...IX.S[kind].map(c => [c.name, c.company, c.phone, c.email, c.address, c.city, c.country, c.taxNo, c.terms, c.notes])]), 'text/csv');
  $('#imp', v).onchange = async e => { const f = e.target.files[0]; if (!f) return; const rows = IX.parseCSV(await f.text()); if (rows.length < 2) { IX.toast('The File Has No Rows.', 'err'); return; }
    const h = rows[0].map(x => x.trim().toLowerCase()); const col = (...n) => h.findIndex(x => n.some(k => x.includes(k)));
    const ix = { name: col('name'), company: col('company', 'business'), phone: col('phone', 'mobile', 'contact'), email: col('mail'), address: col('address', 'street'), city: col('city'), country: col('country'), taxNo: col('tax', 'ntn', 'gst', 'vat'), terms: col('terms') };
    let n = 0; for (const r of rows.slice(1)) { const o = {}; for (const [k, i] of Object.entries(ix)) if (i >= 0) o[k] = (r[i] || '').trim(); if (!o.name) continue; if (IX.S[kind].some(c => c.name.toLowerCase() === o.name.toLowerCase())) continue; IX.save(kind, o, true); n++; }
    IX.Store.emit(kind); IX.toast(`Imported ${n} ${isC ? 'Customers' : 'Suppliers'}`); draw(); };
  IX.onData = draw; draw();
  IX.selectable(v, { kind, one: isC ? 'Customer' : 'Supplier', many: isC ? 'Customers' : 'Suppliers', extra: isC ? [{ k: 'cat', l: 'Set Group', fn: ids => moveCat('customers', ids) }] : [] });
}
IX.route('customers', v => partyList(v, 'customers'));
IX.route('suppliers', v => partyList(v, 'suppliers'));

IX.editParty = (kind, id, preset = {}, after) => {
  if (IX.viewOnly()) return;
  const isC = kind === 'customers'; const c = id ? IX.clone(IX.get(kind, id)) : { name: '', ...preset };
  const F = (k, l, type = 'text', cls = '') => `<div class="f ${cls}"><label>${l}</label><input class="in" data-k="${k}" type="${type}" value="${esc(c[k] ?? '')}"></div>`;
  const m = IX.modal({ title: `${id ? 'Edit' : 'New'} ${isC ? 'Customer' : 'Supplier'}`, size: 'wide', body: `<div class="fg c2">
    ${F('name', 'Full Name *')}${F('company', 'Company')}${F('phone', 'Phone / WhatsApp', 'tel')}${F('email', 'Email', 'email')}
    <div class="f span2"><label>Address</label><textarea class="in" data-k="address" rows="2">${esc(c.address || '')}</textarea></div>
    ${F('city', 'City')}${F('country', 'Country')}${F('taxNo', (IX.S.settings.taxLabel || 'Tax') + ' / NTN Number')}
    <div class="f"><label>Default Payment Terms</label><select class="in" data-k="terms"><option value="">Use Company Default</option>${[0, 7, 14, 15, 30, 45, 60, 90].map(n => `<option value="${n}" ${String(c.terms) === String(n) ? 'selected' : ''}>${n ? 'Net ' + n + ' Days' : 'Due On Receipt'}</option>`).join('')}</select></div>
    ${F('credit', 'Credit Limit', 'number')}${F('opening', 'Opening Balance', 'number')}
    ${isC ? `<div class="f"><label>Customer Group</label><input class="in" data-k="group" list="cgL" value="${esc(c.group || '')}" placeholder="E.g. Wholesale, Retail, VIP"><datalist id="cgL">${IX.catList('customers').map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>` : ''}
    ${isC ? IX.cfInputs('customers', c) : ''}${isC && IX.feat('fbr') ? `<div class="f"><label>FBR Registration</label><select class="in" data-k="fbrReg"><option>Unregistered</option><option ${c.fbrReg === 'Registered' ? 'selected' : ''}>Registered</option></select></div><div class="f"><label>Province</label><select class="in" data-k="province"><option value="">Same As Mine</option>${IX.FBR_LISTS.PROV.map(x => `<option ${x === c.province ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
    <div class="f span2"><label>Private Notes</label><textarea class="in" data-k="notes" rows="2">${esc(c.notes || '')}</textarea></div></div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save</button>` });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (!await IX.ownerOK('delete')) return; if (IX.S.docs.some(d => d.partyId === id)) { IX.toast('This Contact Has Documents — It Cannot Be Deleted.', 'err'); return; } if (await IX.confirm('Delete Contact?', `${c.name} will be removed.`, 'Delete')) { IX.remove(kind, id); m.close(); } });
  m.querySelector('[data-ok]').onclick = () => { $$('[data-k]', m).forEach(el => c[el.dataset.k] = el.value.trim()); IX.cfRead(m, c);
    if (!c.name) { IX.toast('Name Is Required.', 'err'); return; }
    if (isC && c.group) { const st = IX.S.settings; st.customerGroups = st.customerGroups || []; if (!st.customerGroups.includes(c.group)) { st.customerGroups.push(c.group); IX.save('settings', st, true); } }
    const saved = IX.save(kind, c); m.close(); IX.toast('Saved'); after && after(saved); };
};
IX.viewParty = (kind, id) => {
  const c = IX.get(kind, id); if (!c) return; const isC = kind === 'customers'; const st = IX.partyStats(kind, id);
  const docs = st.docs.slice().sort((a, b) => b.date.localeCompare(a.date));
  const m = IX.modal({ title: c.name, size: 'wide', body: `<div class="grid g3" style="margin-bottom:14px">
      <div class="card kpi"><div class="lbl">${isC ? 'Total Billed' : 'Total Purchased'}</div><div class="val money">${esc(IX.money(st.billed))}</div></div>
      <div class="card kpi"><div class="lbl">Paid</div><div class="val money">${esc(IX.money(st.paid))}</div></div>
      <div class="card kpi coral"><div class="lbl">Balance</div><div class="val money">${esc(IX.money(st.due))}</div></div></div>
    <div class="sm muted" style="margin-bottom:14px">${esc([c.company, c.phone, c.email, c.address, c.city, c.taxNo ? 'Tax No ' + c.taxNo : ''].filter(Boolean).join(' · '))}</div>
    ${docs.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Document</th><th>Date</th><th>Status</th><th class="r">Total</th><th class="r">Balance</th></tr></thead><tbody>${docs.map(d => { const cc = IX.calc(d); return `<tr class="click" data-doc="${d.id}"><td><b>${esc(d.number)}</b> <span class="tag">${esc(T[d.type].label)}</span></td><td>${esc(IX.fmtD(d.date, 'DD MMM YYYY'))}</td><td>${IX.pill(IX.status(d))}</td><td class="r money">${esc(IX.money(cc.total))}</td><td class="r money">${T[d.type].pay ? esc(IX.money(cc.due)) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="dim">No Documents Yet.</p>'}`,
    foot: `<button class="btn" data-ed><svg class="i"><use href="#i-edit"/></svg>Edit</button>${isC ? '<button class="btn" data-stm>Statement PDF</button>' : ''}${c.phone && st.due > 0 && isC ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(String(c.phone).replace(/\D/g, '').replace(/^0/, '92'))}?text=${encodeURIComponent(`Assalam-o-Alaikum ${c.name}, this is a friendly reminder that your outstanding balance with ${IX.S.settings.company.name} is ${IX.money(st.due)}. Kindly arrange the payment at your earliest. Thank you!`)}"><svg class="i"><use href="#i-whatsapp"/></svg>Send Reminder</a>` : ''}<button class="btn primary" data-new><svg class="i"><use href="#i-plus"/></svg>${isC ? 'New Invoice' : 'New Bill'}</button>` });
  m.addEventListener('click', e => { const r = e.target.closest('[data-doc]'); if (r) { m.close(); IX.viewDoc(r.dataset.doc); } });
  m.querySelector('[data-ed]').onclick = () => { m.close(); IX.editParty(kind, id); };
  m.querySelector('[data-new]').onclick = () => { m.close(); IX.newDoc(isC ? 'invoice' : 'bill', { partyId: id }); };
  m.querySelector('[data-stm]')?.addEventListener('click', () => { const [a, b] = IX.rangeDates('year'); IX.toPDF(IX.statementHTML(c, a.slice(0, 4) === '0000' ? '2000-01-01' : IX.addMonths(IX.today(), -12), IX.today()), `Statement-${c.name.replace(/\W+/g, '-')}.pdf`); });
};


/* ================= CATEGORIES (products, expenses, customer groups) ================= */
const CAT_COLORS = ['#0a9d61', '#2d6cdf', '#6a55f0', '#d48a00', '#e5482f', '#0e9fb3', '#c2418d', '#5f7d1f', '#8a5a2b', '#475569'];
const CAT_KIND = {
  products: { list: 'categories', field: 'category', title: 'Product Categories', fallback: 'General', col: 'products' },
  expenses: { list: 'expenseCats', field: 'category', title: 'Expense Categories', fallback: 'Other', col: 'expenses' },
  customers: { list: 'customerGroups', field: 'group', title: 'Customer Groups', fallback: '', col: 'customers' }
};
IX.catColor = (name, kind = 'products') => { const m = (IX.S.settings.catColors || {})[kind + ':' + name]; if (m) return m; let h = 0; for (const c of String(name)) h = (h * 33 + c.charCodeAt(0)) | 0; return CAT_COLORS[Math.abs(h) % CAT_COLORS.length]; };
/* a product can sit in several categories: p.cats = all of them, p.category = the first (used by reports and older data) */
IX.pcats = p => (Array.isArray(p.cats) && p.cats.length ? p.cats : [p.category || 'General']);
IX.setPCats = (p, arr) => { const a = [...new Set((arr || []).map(x => String(x).trim()).filter(Boolean))]; if (!a.length) a.push('General'); p.cats = a; p.category = a[0]; return p; };
const inCat = (kind, x, c) => kind === 'products' ? IX.pcats(x).includes(c) : (x[CAT_KIND[kind].field] || '') === c;
const renameCat = (kind, x, old, nw) => { if (kind === 'products') IX.setPCats(x, IX.pcats(x).map(c => c === old ? nw : c)); else x[CAT_KIND[kind].field] = nw; };
const dropCat = (kind, x, c) => { if (kind === 'products') IX.setPCats(x, IX.pcats(x).filter(v => v !== c)); else x[CAT_KIND[kind].field] = CAT_KIND[kind].fallback; };
IX.catList = (kind) => IX.memo('catList:' + kind, () => { const K = CAT_KIND[kind]; const s = IX.S.settings; const set = new Set(s[K.list] || []);
  if (kind === 'products') { for (const x of IX.S.products) for (const c of IX.pcats(x)) set.add(c); } else for (const x of IX.S[K.col]) if (x[K.field]) set.add(x[K.field]);
  return [...set].filter(Boolean); });
/* how many records sit in each category (a product counts once in every category it belongs to) */
IX.catCounts = (kind) => IX.memo('catCounts:' + kind, () => { const m = {}; for (const x of IX.S[CAT_KIND[kind].col]) { if (kind === 'products') for (const c of IX.pcats(x)) m[c] = (m[c] || 0) + 1; else { const c = x[CAT_KIND[kind].field] || ''; if (c) m[c] = (m[c] || 0) + 1; } } return m; });
IX.catChips = (kind, cur, counts) => {
  const all = IX.catList(kind).filter(c => !counts || counts[c] || c === cur); const total = Object.values(counts || {}).reduce((a, b) => a + b, 0);
  return `<button class="chip ${cur === 'All' ? 'on' : ''}" data-cat="All">All${counts ? ` <em>${total}</em>` : ''}</button>` + all.map(c => `<button class="chip ${cur === c ? 'on' : ''}" data-cat="${esc(c)}"><span class="cdot" style="background:${IX.catColor(c, kind)}"></span>${esc(c)}${counts ? ` <em>${counts[c] || 0}</em>` : ''}</button>`).join('');
};
IX.manageCategories = (kind = 'products', onDone) => {
  const K = CAT_KIND[kind]; const s = IX.S.settings;
  const count = c => IX.catCounts(kind)[c] || 0;
  const m = IX.modal({ title: K.title, body: `<p class="muted" style="margin:0 0 12px;font-size:13px">Rename, Recolour Or Remove. Renaming Updates Every Record That Uses It.</p><div id="cl"></div>
    <div class="row" style="margin-top:12px"><input class="in grow" id="cn" placeholder="New ${kind === 'customers' ? 'Group' : 'Category'} Name"><button class="btn primary" id="ca"><svg class="i"><use href="#i-plus"/></svg><span>Add</span></button></div>`,
    foot: `<button class="btn primary" data-done>Done</button>` });
  const save = () => { IX.save('settings', IX.S.settings, true); };
  const draw = () => { const all = IX.catList(kind);
    m.querySelector('#cl').innerHTML = all.length ? all.map(c => `<div class="cat-row" data-c="${esc(c)}"><input type="color" value="${IX.catColor(c, kind)}" data-col aria-label="Colour"><input class="in sm" value="${esc(c)}" data-name><span class="tag">${count(c)}</span><button class="btn ghost sm danger" data-del aria-label="Remove"><svg class="i"><use href="#i-trash"/></svg></button></div>`).join('') : '<p class="dim" style="margin:0">None Yet — Add One Below.</p>'; };
  draw();
  const add = () => { const n = m.querySelector('#cn').value.trim(); if (!n) return; const L = s[K.list] = s[K.list] || []; if (!L.includes(n)) L.push(n); save(); m.querySelector('#cn').value = ''; draw(); };
  m.querySelector('#ca').onclick = add; m.querySelector('#cn').onkeydown = e => { if (e.key === 'Enter') add(); };
  m.querySelector('#cl').addEventListener('input', e => { const r = e.target.closest('[data-c]'); if (r && e.target.matches('[data-col]')) { s.catColors = { ...(s.catColors || {}), [kind + ':' + r.dataset.c]: e.target.value }; save(); } });
  m.querySelector('#cl').addEventListener('change', e => { const r = e.target.closest('[data-c]'); if (!r || !e.target.matches('[data-name]')) return; const old = r.dataset.c, nw = e.target.value.trim(); if (!nw || nw === old) return;
    s[K.list] = [...new Set((s[K.list] || []).map(x => x === old ? nw : x).concat(nw))]; if (s.catColors && s.catColors[kind + ':' + old]) { s.catColors[kind + ':' + nw] = s.catColors[kind + ':' + old]; delete s.catColors[kind + ':' + old]; }
    const hit = IX.S[K.col].filter(x => inCat(kind, x, old)); hit.forEach(x => renameCat(kind, x, old, nw)); if (hit.length) IX.saveMany(K.col, hit); if (kind === 'products') IX.renameInvestorCat(old, nw);
    save(); draw(); });
  m.querySelector('#cl').addEventListener('click', async e => { const b = e.target.closest('[data-del]'); if (!b) return; const c = b.closest('[data-c]').dataset.c; const n = count(c);
    if (n && !(await IX.confirm('Remove ' + c + '?', `${n} Record${n > 1 ? 's' : ''} Will Move To ${K.fallback || 'No Group'}.`, 'Remove'))) return;
    s[K.list] = (s[K.list] || []).filter(x => x !== c); { const hit = IX.S[K.col].filter(x => inCat(kind, x, c)); hit.forEach(x => dropCat(kind, x, c)); if (hit.length) IX.saveMany(K.col, hit); }
    save(); draw(); });
  m.querySelector('[data-done]').onclick = () => { m.close(); IX.Store.emit(K.col); onDone && onDone(); };
};

/* a category dropdown's "+ New" option turns it into a text box */
document.addEventListener('change', e => { const sel = e.target.closest('select[data-catsel]'); if (!sel || sel.value !== '__new') return;
  const inp = document.createElement('input'); inp.className = 'in'; inp.dataset.k = sel.dataset.k; inp.placeholder = 'New Category Name'; sel.replaceWith(inp); inp.focus(); });
/* bulk: move (or add) selected records to a category / group */
function moveCat(kind, ids, mode = 'set') { return new Promise(done => {
  const K = CAT_KIND[kind]; const list = IX.catList(kind);
  const m = IX.modal({ title: kind === 'customers' ? 'Set Customer Group' : mode === 'add' ? 'Add To Another Category' : 'Change Category', body: `<p class="muted" style="margin:0 0 12px">${ids.length} Selected${kind === 'products' ? (mode === 'add' ? ' — They Keep Their Current Categories And Also Join This One.' : ' — Their Categories Are Replaced By This One.') : ''}</p><div class="f"><label>${kind === 'customers' ? 'Group' : 'Category'}</label><input class="in" id="mvCat" list="mvCatL" placeholder="Choose Or Type A New One"><datalist id="mvCatL">${list.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>`, foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Apply</button>' });
  m.querySelector('[data-c]').onclick = () => { m.close(); done(); };
  const apply = () => { const c = m.querySelector('#mvCat').value.trim(); if (!c) return; const st = IX.S.settings; st[K.list] = st[K.list] || []; if (!st[K.list].includes(c)) { st[K.list].push(c); IX.save('settings', st, true); }
    const hit = []; for (const id of ids) { const x = IX.get(K.col, id); if (!x) continue; if (kind === 'products') IX.setPCats(x, mode === 'add' ? [...IX.pcats(x), c] : [c]); else x[K.field] = c; hit.push(x); }
    IX.saveMany(K.col, hit); m.close(); IX.toast(`${ids.length} ${mode === 'add' ? 'Added To' : 'Moved To'} ${c}`); done(); };
  m.querySelector('[data-ok]').onclick = apply; m.querySelector('#mvCat').onkeydown = e => { if (e.key === 'Enter') apply(); };
}); }
/* ================= CATEGORIES PAGE ================= */
IX.route('categories', v => {
  let kind = (location.hash.split('-')[1] || 'products'); if (!CAT_KIND[kind]) kind = 'products'; let cq = ''; const okK = { products: true, expenses: IX.can('spend'), customers: IX.can('bills') }; if (!okK[kind]) kind = 'products';
  const LBL = { products: ['Product Categories', 'box', 'Group Products For Faster POS, Filters And Reports.'], expenses: ['Expense Categories', 'wallet', 'Rent, Salaries, Bills — See Where Money Goes.'], customers: ['Customer Groups', 'users', 'Wholesale, Retail, VIP — Filter And Target Customers.'] };
  const draw = () => {
    const K = CAT_KIND[kind]; const s = IX.S.settings; const all = IX.catList(kind).filter(c => !cq || c.toLowerCase().includes(cq.toLowerCase()));
    const count = c => IX.catCounts(kind)[c] || 0;
    const money = c => kind === 'expenses' ? IX.S.expenses.filter(x => x.category === c).reduce((a, x) => a + num(x.amount), 0) : kind === 'products' ? null : null;
    v.innerHTML = `<div class="page-h"><div><h1>Categories</h1><p>Organise Products, Expenses And Customers With Colour-Coded Categories.</p></div></div>
      <div class="grid g3" style="margin-bottom:16px">${Object.entries(LBL).filter(([k]) => okK[k]).map(([k, [l, ic, sub]]) => `<button class="qa ${k === kind ? '' : ''}" data-k="${k}" style="${k === kind ? 'border-color:var(--g);box-shadow:0 0 0 3px var(--glow)' : ''}"><span class="qi"><svg class="i"><use href="#i-${ic}"/></svg></span><span>${l}<small>${IX.catList(k).length} Total · ${sub}</small></span></button>`).join('')}</div>
      <div class="card"><div class="card-h"><div><h3>${LBL[kind][0]}</h3><p>Rename, Change Colour Or Remove. Changes Update Every Record Instantly.</p></div>
        <div class="row" style="flex-wrap:nowrap"><div class="search-in" style="width:200px"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="cq" placeholder="Search Categories…" value="${esc(cq)}"></div><input class="in" id="nc" placeholder="New ${kind === 'customers' ? 'Group' : 'Category'} Name" style="max-width:220px"><button class="btn primary" id="ad"><svg class="i"><use href="#i-plus"/></svg><span>Add</span></button></div></div>
        ${all.length ? `<div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${all.map(c => { const col = IX.catColor(c, kind); const n = count(c); const m = money(c);
          return `<div class="card" data-c="${esc(c)}" style="padding:14px"><div class="row" style="flex-wrap:nowrap"><input type="color" value="${col}" data-col style="width:34px;height:34px;border:1px solid var(--line2);border-radius:10px;padding:2px;background:#fff;cursor:pointer;flex:none"><input class="in sm grow" value="${esc(c)}" data-name></div>
          <div class="row" style="justify-content:space-between;margin-top:10px"><span class="dim" style="font-size:13px">${n} ${kind === 'products' ? 'Product' : kind === 'expenses' ? 'Expense' : 'Customer'}${n === 1 ? '' : 's'}${m != null ? ' · ' + esc(IX.money(m)) : ''}</span>
          <span class="row" style="gap:4px"><button class="btn sm ghost" data-open>View</button><button class="btn sm ghost danger" data-del aria-label="Remove"><svg class="i"><use href="#i-trash"/></svg></button></span></div></div>`; }).join('')}</div>`
          : IX.empty('No Categories Yet', 'Type A Name Above And Press Add.')}</div>`;
  };
  const save = () => IX.save('settings', IX.S.settings, true);
  const add = () => { const K = CAT_KIND[kind]; const s = IX.S.settings; const n = $('#nc', v).value.trim(); if (!n) return; const L = s[K.list] = s[K.list] || []; if (!L.includes(n)) L.push(n); save(); IX.toast('Added'); draw(); };
  v.addEventListener('click', async e => {
    const k = e.target.closest('[data-k]'); if (k) { kind = k.dataset.k; history.replaceState(null, '', '#categories-' + kind); return draw(); }
    if (e.target.closest('#ad')) return add();
    const card = e.target.closest('[data-c]'); if (!card) return; const c = card.dataset.c; const K = CAT_KIND[kind]; const s = IX.S.settings;
    if (e.target.closest('[data-open]')) { if (kind === 'products') IX.S.settings.pendingCat = c; return IX.go(K.col); }
    if (e.target.closest('[data-del]')) { const n = IX.catCounts(kind)[c] || 0;
      if (!(await IX.confirm('Remove ' + c + '?', n ? `${n} Record${n > 1 ? 's' : ''} Will Move To ${K.fallback || 'No Group'}.` : 'It Is Not Used Anywhere.', 'Remove'))) return;
      s[K.list] = (s[K.list] || []).filter(x => x !== c); { const hit = IX.S[K.col].filter(x => inCat(kind, x, c)); hit.forEach(x => dropCat(kind, x, c)); if (hit.length) IX.saveMany(K.col, hit); } save(); IX.Store.emit(K.col); draw(); }
  });
  v.addEventListener('keydown', e => { if (e.target.id === 'nc' && e.key === 'Enter') add(); });
  v.addEventListener('input', e => { if (e.target.id !== 'cq') return; cq = e.target.value; const pos = e.target.selectionStart; draw(); const n = $('#cq', v); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} });
  v.addEventListener('input', e => { const card = e.target.closest('[data-c]'); if (card && e.target.matches('[data-col]')) { const s = IX.S.settings; s.catColors = { ...(s.catColors || {}), [kind + ':' + card.dataset.c]: e.target.value }; card.style.borderLeftColor = e.target.value; save(); } });
  v.addEventListener('change', e => { const card = e.target.closest('[data-c]'); if (!card || !e.target.matches('[data-name]')) return; const old = card.dataset.c, nw = e.target.value.trim(); if (!nw || nw === old) return;
    const K = CAT_KIND[kind]; const s = IX.S.settings;
    s[K.list] = [...new Set((s[K.list] || []).map(x => x === old ? nw : x).concat(nw))]; if (s.catColors && s.catColors[kind + ':' + old]) { s.catColors[kind + ':' + nw] = s.catColors[kind + ':' + old]; delete s.catColors[kind + ':' + old]; }
    { const hit = IX.S[K.col].filter(x => inCat(kind, x, old)); hit.forEach(x => renameCat(kind, x, old, nw)); if (hit.length) IX.saveMany(K.col, hit); } save(); IX.Store.emit(K.col); IX.toast('Renamed'); draw(); });
  IX.onData = draw; draw();
});

/* ================= PRODUCTS & STOCK ================= */
/* searchable multi-category picker (chips + find-as-you-type + create) */
IX.catPicker = (host, { value = [], kind = 'products', onChange } = {}) => {
  let sel = [...new Set(value)]; host.classList.add('cpick');
  host.innerHTML = `<div class="cp-box"><span class="cp-chips"></span><input class="cp-in" placeholder="Search Or Add Category…" autocomplete="off" aria-label="Search Categories"></div><div class="cp-list" hidden></div>`;
  const chips = host.querySelector('.cp-chips'), inp = host.querySelector('.cp-in'), list = host.querySelector('.cp-list'); let idx = 0, items = [];
  const paintChips = () => { chips.innerHTML = sel.map(c => `<span class="cp-chip" style="--pc:${IX.catColor(c, kind)}">${esc(c)}<button type="button" data-rm="${esc(c)}" aria-label="Remove ${esc(c)}">×</button></span>`).join(''); };
  const emit = () => { paintChips(); onChange && onChange(sel.slice()); };
  const paintList = () => {
    const q = inp.value.trim().toLowerCase(); const cnt = IX.catCounts(kind);
    items = IX.catList(kind).filter(c => !sel.includes(c) && (!q || c.toLowerCase().includes(q))).sort((a, b) => (a.toLowerCase().startsWith(q) ? 0 : 1) - (b.toLowerCase().startsWith(q) ? 0 : 1) || a.localeCompare(b));
    const exact = q && IX.catList(kind).some(c => c.toLowerCase() === q) ;
    if (q && !exact) items.push({ create: inp.value.trim() }); idx = Math.min(idx, Math.max(0, items.length - 1));
    list.hidden = !items.length || document.activeElement !== inp && !list.matches(':hover');
    list.innerHTML = items.map((c, i) => c.create ? `<div class="cp-it ${i === idx ? 'on' : ''}" data-i="${i}"><b>+ Add “${esc(c.create)}”</b></div>` : `<div class="cp-it ${i === idx ? 'on' : ''}" data-i="${i}"><span class="cdot" style="background:${IX.catColor(c, kind)}"></span><span>${esc(c)}</span><em>${cnt[c] || 0}</em></div>`).join('');
    const on = list.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' });
  };
  const add = c => { c = (c || '').trim(); if (!c) return; if (sel.length === 1 && sel[0] === 'General' && c !== 'General') sel = []; if (!sel.includes(c)) sel.push(c); inp.value = ''; idx = 0; emit(); paintList(); inp.focus(); };
  inp.addEventListener('input', () => { idx = 0; paintList(); }); inp.addEventListener('focus', paintList);
  inp.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 140));
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); paintList(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); paintList(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (e.ctrlKey || e.metaKey || !inp.value.trim()) return; /* empty box: Enter belongs to the form (next field / save) */ const it = items[idx]; add(it ? (it.create || it) : inp.value); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'Backspace' && !inp.value && sel.length > 1) { sel.pop(); emit(); }
    else if (e.key === 'Escape' && !list.hidden) { list.hidden = true; e.stopPropagation(); }
  });
  list.addEventListener('mousedown', e => { e.preventDefault(); const t = e.target.closest('.cp-it'); if (!t) return; const it = items[+t.dataset.i]; add(it.create || it); });
  chips.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; if (sel.length > 1) { sel = sel.filter(c => c !== b.dataset.rm); emit(); } else IX.toast('A Product Needs At Least One Category.', 'err'); });
  host.querySelector('.cp-box').addEventListener('click', () => inp.focus());
  paintChips();
  return { get: () => sel.slice(), set: v => { sel = [...new Set(v)]; emit(); } };
};
const prodTags = (p, max = 2) => { const a = IX.pcats(p); const k = (c) => `<span class="pcat" style="--pc:${IX.catColor(c)}"><i></i>${esc(c)}</span>`; return a.slice(0, max).map(k).join('') + (a.length > max ? `<span class="pcat more" title="${esc(a.slice(max).join(', '))}">+${a.length - max}</span>` : ''); };
IX.prodTags = prodTags;

IX.route('products', v => {
  const s = IX.S.settings; let q = '', view = s.prodView || 'grid', cat = 'All', flt = 'all', cq = '', limit = 72, cur = [];
  if (s.pendingCat) { cat = s.pendingCat; delete s.pendingCat; } const noC = IX.can('profit') && IX.can('products') && IX.noCost().length; if (noC && location.hash === '#products-nocost') flt = 'nocost';
  v.innerHTML = `<div class="page-h"><div><h1>Products & Stock</h1><p>Live Stock From Every Sale And Purchase — Low-Stock And Expiry Alerts Built In.</p></div>
    <div class="row own"><label class="btn"><svg class="i"><use href="#i-upload"/></svg>Import CSV<input type="file" accept=".csv,text/csv" hidden id="imp"></label><button class="btn" id="exp">Export CSV</button>${IX.feat('rates') ? '<a class="btn" href="#rates">Change Many Rates</a>' : ''}${IX.feat('variants') ? '<a class="btn" href="#variants">Color And Size</a>' : ''}<button class="btn" id="adj">Stock Adjustment</button><button class="btn" id="bulk"><svg class="i"><use href="#i-plus"/></svg>Bulk Add</button><button class="btn primary" id="add"><svg class="i"><use href="#i-plus"/></svg>New Product</button></div></div>
    <div class="grid g4" id="pk" style="margin-bottom:14px"></div>
    <div class="row" style="margin-bottom:14px"><div class="seg" id="pf"><button data-f="all" class="${flt === 'all' ? 'on' : ''}">All</button>${noC ? `<button data-f="nocost" class="${flt === 'nocost' ? 'on' : ''}">No Cost Price (${noC})</button>` : ''}<button data-f="low">Low Stock</button><button data-f="out">Out Of Stock</button><button data-f="service">Services</button><button data-f="exp">Expiring</button></div>
      <div class="grow"></div><div class="search-in" style="width:min(300px,100%)"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="q" placeholder="Search Name, SKU, Barcode, Category…"></div>
      <div class="seg" id="pv"><button data-v="grid">Cards</button><button data-v="table">Table</button></div></div>
    <div class="row" style="margin-bottom:14px;flex-wrap:nowrap"><div class="search-in" style="width:190px;flex:none"><svg class="i"><use href="#i-tag"/></svg><input class="in sm" id="cq" placeholder="Find Category…" aria-label="Find Category"></div><div class="chips grow" id="pc"></div><button class="btn sm" id="mc"><svg class="i"><use href="#i-tag"/></svg><span>Categories</span></button></div><div id="lst"></div>`;
  $$('#pv button', v).forEach(x => x.classList.toggle('on', x.dataset.v === view));
  let kpiVer = -1;
  const drawKpi = () => { if (kpiVer === IX.ver) return; kpiVer = IX.ver; const sm = IX.stockMap(); let val = 0, rv = 0, low = 0;
    for (const p of IX.S.products) { if (p.service) continue; const st = sm.get(p.id) || 0; if (st > 0) { val += st * num(p.cost); rv += st * num(p.price); } if (st <= (p.low ?? s.lowStock)) low++; }
    $('#pk', v).innerHTML = [['Products', IX.S.products.length, 'box', 'int'], ['Stock Value (Cost)', val, 'wallet', 'money'], ['Retail Value', rv, 'cash', 'money'], ['Low / Out Of Stock', low, 'bell', 'int']].map(([l, n, ic, f], i) => `<div class="card kpi ${i === 3 && n ? 'coral' : ''} ${i === 1 ? 'x-profit' : ''}"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-${ic}"/></svg></span>${l}</div><div class="val" data-count="${n}" data-fmt="${f}"></div></div>`).join('');
    IX.countUp($('#pk', v)); };
  const drawChips = () => { const cnt = IX.catCounts('products'); const k = cq.toLowerCase();
    const all = IX.catList('products').filter(c => (cnt[c] || c === cat) && (!k || c.toLowerCase().includes(k))).sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0) || a.localeCompare(b));
    $('#pc', v).innerHTML = `<button class="chip ${cat === 'All' ? 'on' : ''}" data-cat="All">All <em>${IX.S.products.length}</em></button>` + all.map(c => `<button class="chip ${cat === c ? 'on' : ''}" data-cat="${esc(c)}"><span class="cdot" style="background:${IX.catColor(c)}"></span>${esc(c)} <em>${cnt[c] || 0}</em></button>`).join('') + (k && !all.length ? '<span class="dim" style="padding:6px 4px;font-size:13px">No Category Matches</span>' : ''); };
  const filtered = () => { const sm = IX.stockMap(); const t = IX.today(); const warn = s.expiryWarnDays; const kw = q.split(/\s+/).filter(Boolean);
    return IX.S.products.filter(p => {
      if (cat !== 'All' && !IX.pcats(p).includes(cat)) return false; const st = sm.get(p.id) || 0; if (p.used && st <= 0 && flt !== 'out') return false;
      if (flt === 'low' && (p.service || st > (p.low ?? s.lowStock))) return false; if (flt === 'out' && (p.service || p.used || st > 0)) return false; if (flt === 'service' && !p.service) return false;
      if (flt === 'nocost' && (p.service || num(p.cost) > 0 || !(num(p.price) > 0) || (p.recipe || []).length)) return false;
      if (flt === 'exp' && !(p.expiry && IX.daysBetween(t, p.expiry) <= warn)) return false;
      if (!kw.length) return true; const hay = (p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '') + ' ' + IX.pcats(p).join(' ')).toLowerCase(); return kw.every(w => hay.includes(w));
    }).sort((a, b) => a.name.localeCompare(b.name)); };
  const drawList = () => {
    const sm = IX.stockMap(); cur = filtered(); const host = $('#lst', v);
    if (!cur.length) { host.innerHTML = IX.empty('No Products Here', 'Add Products And Services To Bill Faster And Track Stock Automatically.', IX.can('products') ? '<button class="btn primary" data-addp>Add Product</button> <button class="btn" data-bulkp>Bulk Add</button>' : ''); return; }
    const list = cur.slice(0, limit);
    if (view === 'grid') host.innerHTML = `<div class="pgrid">${list.map(p => { const st = sm.get(p.id) || 0; const lv = p.low ?? s.lowStock; const lowp = !p.service && st <= lv; const c0 = IX.pcats(p)[0];
      return `<div class="card pcard" data-id="${p.id}"><div class="ph">${p.img ? `<img src="${p.img}" alt="" loading="lazy">` : `<span class="ini" style="--pc:${IX.catColor(c0)}">${esc(p.name.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '#')}</span>`}<span class="ptags">${prodTags(p, 2)}</span><span class="stock pill ${p.service ? 'sent' : lowp ? 'overdue' : 'paid'}">${p.service ? 'Service' : esc(IX.fmtN(st, 0) + ' ' + (p.unit || ''))}</span></div>
      <div class="pb"><b>${esc(p.name)}</b><div class="dim" style="font-size:12px">${esc(p.sku || (p.unit || 'Pcs'))}</div><div class="row" style="justify-content:space-between;margin-top:auto;padding-top:6px"><span class="money" style="font-weight:700;color:var(--g2)">${esc(IX.money(p.price))}</span><span class="dim money x-profit" style="font-size:12px">Cost ${esc(IX.money(p.cost || 0))}</span></div>
      ${p.service ? '' : `<div class="meter"><i class="${lowp ? 'low' : ''}" style="width:${Math.min(100, Math.max(4, st / Math.max(1, lv * 4) * 100))}%"></i></div>`}</div></div>`; }).join('')}</div>`;
    else host.innerHTML = `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Product</th><th>SKU</th><th>Categories</th><th class="r">Stock</th><th class="r x-profit">Cost</th><th class="r">Price</th><th class="r x-profit">Margin</th><th>Expiry</th></tr></thead><tbody>${list.map(p => { const st = sm.get(p.id) || 0; const mg = num(p.price) ? (num(p.price) - num(p.cost)) / num(p.price) * 100 : 0;
      return `<tr class="click" data-id="${p.id}"><td><b>${esc(p.name)}</b></td><td>${esc(p.sku || '')}</td><td>${prodTags(p, 3)}</td><td class="r" style="color:${!p.service && st <= (p.low ?? s.lowStock) ? 'var(--coral)' : 'inherit'}">${p.service ? '—' : esc(IX.fmtN(st, 0))}</td><td class="r money x-profit">${esc(IX.money(p.cost || 0))}</td><td class="r money">${esc(IX.money(p.price))}</td><td class="r x-profit">${mg.toFixed(1)}%</td><td>${p.expiry ? esc(IX.fmtD(p.expiry, 'DD MMM YYYY')) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
    IX.lazyMore(host, cur.length, list.length, () => { limit += 120; drawList(); });
  };
  const draw = () => { drawKpi(); drawChips(); drawList(); };
  let qt; $('#q', v).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value.toLowerCase().trim(); limit = 72; drawList(); }, 140); };
  const pickCat = c => { cat = c; limit = 72; drawChips(); drawList(); };
  $('#cq', v).oninput = e => { cq = e.target.value; drawChips(); };
  $('#cq', v).onkeydown = e => { if (e.key !== 'Enter') return; const first = $('#pc [data-cat]:not([data-cat="All"])', v); if (first) { pickCat(first.dataset.cat); } else if (!cq) pickCat('All'); };
  $('#pc', v).onclick = e => { const b = e.target.closest('[data-cat]'); if (b) pickCat(b.dataset.cat); };
  $('#mc', v).onclick = () => IX.manageCategories('products', draw);
  $('#pf', v).onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; flt = b.dataset.f; limit = 72; $$('#pf button', v).forEach(x => x.classList.toggle('on', x === b)); drawList(); };
  $('#pv', v).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; s.prodView = view; $$('#pv button', v).forEach(x => x.classList.toggle('on', x === b)); drawList(); };
  $('#add', v).onclick = () => IX.editProduct();
  $('#bulk', v).onclick = () => IX.bulkAddProducts();
  $('#adj', v).onclick = () => stockAdjust();
  v.addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c && !e.target.closest('button,.sel-cb')) IX.editProduct(c.dataset.id); if (e.target.closest('[data-addp]')) IX.editProduct(); if (e.target.closest('[data-bulkp]')) IX.bulkAddProducts(); });
  $('#exp', v).onclick = () => { const sm = IX.stockMap(); IX.saveFile(`Products-${IX.today()}.csv`, IX.toCSV([['Name', 'SKU', 'Barcode', 'Category', 'Unit', ...(IX.can('profit') ? ['Cost'] : []), 'Price', 'Tax', 'Stock', 'Low Stock Level', 'Expiry', 'Description', 'Service'], ...IX.S.products.map(p => [p.name, p.sku, p.barcode, IX.pcats(p).join(' | '), p.unit, ...(IX.can('profit') ? [p.cost] : []), p.price, (s.taxes.find(t => t.id === p.tax) || {}).rate || 0, sm.get(p.id) || 0, p.low ?? '', p.expiry || '', p.desc || '', p.service ? 'Yes' : 'No'])]), 'text/csv'); };
  $('#imp', v).onchange = async e => { const f = e.target.files[0]; if (!f) return; const rows = IX.parseCSV(await f.text()); if (rows.length < 2) { IX.toast('The File Has No Rows.', 'err'); return; }
    const h = rows[0].map(x => x.trim().toLowerCase()); const col = (...n) => h.findIndex(x => n.some(k => x === k || x.includes(k)));
    const ix = { name: col('name', 'product', 'item'), sku: col('sku', 'code'), barcode: col('barcode'), category: col('categor'), unit: col('unit'), cost: col('cost', 'purchase'), price: col('price', 'sale', 'rate'), opening: col('stock', 'qty', 'quantity'), desc: col('description') };
    const byName = new Map(IX.S.products.map(p => [p.name.toLowerCase(), p])); const out = []; let n = 0;
    for (const r of rows.slice(1)) { const o = { tax: s.defaultTax }; for (const [k, i] of Object.entries(ix)) if (i >= 0) o[k] = (r[i] || '').trim(); if (!o.name) continue; o.cost = num(o.cost); o.price = num(o.price); o.opening = IX.can('count') ? num(o.opening) : 0; if (!IX.can('profit')) o.cost = 0;
      const cats = String(o.category || '').split(/[|;]/).map(x => x.trim()).filter(Boolean); delete o.category; IX.setPCats(o, cats);
      const ex = byName.get(o.name.toLowerCase()); if (ex) { /* only the columns that are in the file change an old product */ const { opening, tax, ...rest } = o; if (ix.cost < 0 || !IX.can('profit')) delete rest.cost; if (ix.price < 0) delete rest.price; if (ix.category < 0) { delete rest.category; delete rest.categories; delete rest.cats; } Object.assign(ex, rest); out.push(ex); } else { out.push(o); byName.set(o.name.toLowerCase(), o); } n++; }
    for (const o of out) for (const c of IX.pcats(o)) if (!s.categories.includes(c)) s.categories.push(c);
    IX.save('settings', s, true); IX.saveMany('products', out); IX.me && IX.log && IX.log('Added', { label: 'Products From File', name: String(n) }); IX.toast(`Imported ${n} Products`); draw(); };
  IX.onData = () => { drawKpi(); drawChips(); drawList(); }; draw();
  const delAll = () => cur.map(p => p.id);
  if (IX.can('products') && !(IX.isView && IX.isView())) IX.selectable(v, { kind: 'products', one: 'Product', many: 'Products', allIds: delAll, extra: [{ k: 'cat', l: 'Change Category', fn: ids => moveCat('products', ids, 'set') }, { k: 'cat2', l: 'Add To Category', fn: ids => moveCat('products', ids, 'add') }] });
});

/* ---- fast keyboard product entry ---- */
let addedThisSession = 0;
IX.editProduct = (id, preset = {}, after) => {
  if (!IX.can('products')) { IX.toast('You Can Not Add Or Change Products.', 'err'); return; } const cnt = IX.can('count');
  const brOpen = id ? IX.openingOf(IX.get('products', id), IX.branchOn() ? IX.branch() || 'main' : 'main') : 0;
  const s = IX.S.settings; const isNew = !id; let base = id ? IX.clone(IX.get('products', id)) : { name: '', unit: 'Pcs', category: 'General', tax: s.defaultTax, price: 0, cost: 0, opening: 0, ...preset };
  let p = IX.clone(base); const sm = IX.stockMap(); const stock = id ? sm.get(id) || 0 : num(p.opening); if (isNew) addedThisSession = 0;
  const F = (k, l, type = 'text', extra = '') => `<div class="f"><label>${l}</label><input class="in" data-k="${k}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${esc(p[k] ?? '')}" ${extra}></div>`;
  const m = IX.modal({ title: id ? 'Edit Product' : 'New Product', size: 'wide', body: `<div class="grid" style="grid-template-columns:160px minmax(0,1fr);gap:18px">
    <div><label class="logo-drop" id="pimg" style="width:150px;height:150px">${p.img ? `<img src="${p.img}" alt="">` : 'Click To Add<br>Product Image'}<input type="file" accept="image/*" hidden></label>${p.img ? '<button class="btn sm ghost" id="rmimg" style="margin-top:6px">Remove Image</button>' : ''}
      ${id && !p.service ? `<div class="card" style="margin-top:12px;padding:12px;text-align:center"><div class="dim" style="font-size:12px">In Stock</div><div style="font:700 26px var(--f1)">${esc(IX.fmtN(stock, 0))}</div><div class="dim" style="font-size:12px">${esc(p.unit || '')}</div>${IX.damagedMap().get(id) ? `<div style="font-size:12px;margin-top:6px;color:var(--coral)">${esc(IX.fmtN(IX.damagedMap().get(id), 0))} Damaged</div>` : ''}</div>` : ''}
      ${isNew ? '<div class="dim" id="addedN" style="margin-top:12px;font-size:12.5px;text-align:center" hidden></div>' : ''}</div>
    <div class="fg c2">${F('name', 'Product / Service Name *', 'text', 'autocomplete="off"')}${F('price', 'Sale Price *', 'number')}
    ${IX.can('profit') ? F('cost', 'Cost Price', 'number') : `<input type="hidden" data-k="cost" value="${esc(p.cost ?? 0)}">`}${!cnt ? `<input type="hidden" data-k="opening" value="${esc(isNew ? 0 : brOpen)}">` : isNew ? F('opening', 'Opening Stock', 'number') : `<div class="f"><label>Opening Stock${IX.branchOn() ? ' (' + esc(IX.branchName(IX.branch())) + ')' : ''}</label><input class="in" data-k="opening" type="number" step="any" value="${esc(brOpen)}"></div>`}
    <div class="f span2"><label>Categories <span class="dim" style="font-weight:500">(Pick One Or More — Type To Search)</span></label><div id="pcatPick"></div></div>
    ${F('sku', 'SKU / Code')}<div class="f"><label>Barcode</label><div class="row" style="flex-wrap:nowrap"><input class="in" data-k="barcode" value="${esc(p.barcode || '')}"><button class="btn sm" id="genbc" type="button">Generate</button></div></div>
    <div class="f"><label>Unit</label><input class="in" data-k="unit" list="unitL" value="${esc(p.unit || '')}"><datalist id="unitL">${s.units.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="f"><label>Type</label><select class="in" data-k="service"><option value="">Stock Item (Goods)</option><option value="1" ${p.service ? 'selected' : ''}>Service (No Stock)</option></select></div>
    <div class="f"><label>Tax</label><select class="in" data-k="tax">${s.taxes.map(t => `<option value="${t.id}" ${t.id === p.tax ? 'selected' : ''}>${esc(t.name)} (${t.rate}%)</option>`).join('')}</select></div>
    <div class="f x-profit"><label>Margin</label><input class="in" id="mg" disabled tabindex="-1"></div>
    ${F('low', 'Low Stock Alert At', 'number', `placeholder="${s.lowStock}"`)}${F('expiry', 'Expiry Date', 'date')}${F('batch', 'Batch No')}${F('checkDays', 'Check Warranty (Days)', 'number', `min="0" placeholder="${s.checkDays}"`)}
    ${F('warranty', 'Warranty (Months)', 'number', 'min="0" placeholder="0"')}${IX.feat('imei') ? `<div class="f"><label>IMEI / Serial Number</label><select class="in" data-k="serial"><option value="">Do Not Ask</option><option value="1" ${p.serial ? 'selected' : ''}>Ask On Every Bill</option></select></div><div class="f span2" id="serF" ${p.serial ? '' : 'hidden'}><label>Numbers Already In Stock <span class="dim" style="font-weight:500">(Optional, Separate With Commas)</span></label><textarea class="in" id="serT" rows="2" placeholder="Scan Or Type The Numbers You Have Now">${esc((p.serials || []).join(', '))}</textarea></div>` : ''}
    ${IX.productMore(p, isNew)}
    <div class="f span2"><label>Description (Shows On Invoice)</label><textarea class="in" data-k="desc" rows="2">${esc(p.desc || '')}</textarea></div>
    ${p.barcode && window.JsBarcode ? '<div class="span2" id="bcPrev" style="background:#fff;border-radius:12px;padding:10px;text-align:center"></div>' : ''}</div></div>`,
    foot: `${id ? `<button class="btn danger" data-del>Delete</button><button class="btn" data-label>Print Barcode Labels</button>${IX.feat('variants') && !p.service && !p.used ? '<button class="btn" data-var>Color And Size</button>' : ''}<span class="grow"></span>` : '<span class="dim" style="font-size:12px">Enter = Next Field · Ctrl+Enter = Save &amp; Add Next</span><span class="grow"></span>'}<button class="btn" data-c>${isNew ? 'Close' : 'Cancel'}</button>${isNew ? '<button class="btn" data-ok="close">Save & Close</button><button class="btn primary" data-ok="next"><svg class="i"><use href="#i-check"/></svg>Save & Add Next</button>' : '<button class="btn primary" data-ok="close"><svg class="i"><use href="#i-check"/></svg>Save Product</button>'}` });
  const pick = IX.catPicker(m.querySelector('#pcatPick'), { value: IX.pcats(p), kind: 'products' }); const more = IX.productMoreWire(m, p); IX.camButton(m.querySelector('[data-k=barcode]'), { many: false });
  const mg = () => { const c = num(m.querySelector('[data-k=cost]').value), pr = num(m.querySelector('[data-k=price]').value); m.querySelector('#mg').value = pr ? `${((pr - c) / pr * 100).toFixed(1)}% · Profit ${IX.money(pr - c)}` : '—'; };
  m.addEventListener('input', mg); mg(); const serS = m.querySelector('[data-k=serial]'); if (serS) serS.onchange = () => { m.querySelector('#serF').hidden = !serS.value; };
  const bcp = m.querySelector('#bcPrev'); if (bcp) { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); try { JsBarcode(svg, p.barcode, { height: 50, fontSize: 13 }); bcp.appendChild(svg); } catch (e) { bcp.remove(); } }
  m.querySelector('#genbc').onclick = () => { m.querySelector('[data-k=barcode]').value = '2' + String(Date.now()).slice(-11); };
  m.querySelector('#pimg input').onchange = async e => { const f = e.target.files[0]; if (!f) return; p.img = await IX.imgToData(f, 220, 'image/jpeg', .82); m.querySelector('#pimg').innerHTML = `<img src="${p.img}" alt=""><input type="file" accept="image/*" hidden>`; };
  m.querySelector('#rmimg')?.addEventListener('click', () => { p.img = ''; m.querySelector('#pimg').innerHTML = 'Image Removed<input type="file" accept="image/*" hidden>'; });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-var]')?.addEventListener('click', () => { m.close(); IX.go('variants-' + (p.vg || 'p:' + id)); });
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (p.used && IX.S.used.some(u => u.pid === id)) { IX.toast('Delete It From Buy Used Phones.', 'err'); return; } if (await IX.ownerOK('delete') && await IX.confirm('Delete Product?', `${p.name} will be removed. Past documents keep their lines.`, 'Delete')) { IX.remove('products', id); m.close(); } });
  m.querySelector('[data-label]')?.addEventListener('click', () => barcodeLabels(IX.get('products', id)));
  const commit = (next) => {
    $$('[data-k]', m).forEach(el => { const k = el.dataset.k; p[k] = el.type === 'number' ? (el.value === '' ? (k === 'low' || k === 'checkDays' ? undefined : 0) : num(el.value)) : el.value.trim(); }); p.cost = num(p.cost); p.opening = num(p.opening);
    p.service = !!p.service; if ('serial' in p) p.serial = !!p.serial && !p.service; if (!num(p.warranty)) delete p.warranty;
    if (p.serial && m.querySelector('#serT')) { const L = [...new Set(m.querySelector('#serT').value.split(/[\s,;]+/).map(IX.imeiKey).filter(Boolean))]; const other = L.find(k => IX.S.products.some(x => x.id !== id && (x.serials || []).includes(k))); if (other) { IX.toast(`${other} Is Already On Another Product.`, 'err'); return; } p.serials = L; }
    if (!p.name) { IX.toast('Name Is Required.', 'err'); m.querySelector('[data-k=name]').focus(); return; }
    if (more(p) === false) return; IX.cfRead(m, p);
    IX.setPCats(p, pick.get());
    let changed = false; for (const c of IX.pcats(p)) if (!s.categories.includes(c)) { s.categories.push(c); changed = true; } if (changed) IX.save('settings', s, true);
    if (p.low === undefined) delete p.low; if (p.checkDays === undefined) delete p.checkDays;
    { const b = IX.branchOn() ? IX.branch() || 'main' : 'main'; if (b !== 'main') { p.openingB = { ...((id && IX.get('products', id).openingB) || {}), [b]: num(p.opening) }; p.opening = id ? num(IX.get('products', id).opening) : 0; } }
    const saved = IX.save('products', p);
    if (!next) { m.close(); IX.toast('Product Saved'); after && after(saved); return; }
    addedThisSession++; IX.toast(`Saved “${saved.name}” — Add The Next One`); after && after(saved);
    /* fresh form for the next product: keep category, unit, tax and type so only the new details are typed */
    const keep = { units: IX.clone(p.units || []), area: p.area, batched: p.batched, roll: p.roll, hs: p.hs, fbrUom: p.fbrUom, fbrSale: p.fbrSale, unit: p.unit, tax: p.tax, service: p.service, low: p.low, serial: p.serial, warranty: p.warranty }; p = { name: '', price: 0, cost: 0, opening: 0, ...keep }; if (p.low === undefined) delete p.low;
    $$('[data-k]', m).forEach(el => { const k = el.dataset.k; if (['unit', 'tax', 'service', 'low', 'serial', 'warranty'].includes(k)) return; el.value = el.type === 'hidden' ? '0' : ''; });
    const im = m.querySelector('#pimg'); im.innerHTML = 'Click To Add<br>Product Image<input type="file" accept="image/*" hidden>'; im.querySelector('input').onchange = async e => { const f = e.target.files[0]; if (!f) return; p.img = await IX.imgToData(f, 220, 'image/jpeg', .82); im.innerHTML = `<img src="${p.img}" alt=""><input type="file" accept="image/*" hidden>`; };
    m.querySelector('#bcPrev')?.remove(); if (m.querySelector('#serT')) m.querySelector('#serT').value = ''; mg(); const an = m.querySelector('#addedN'); if (an) { an.hidden = false; an.textContent = `${addedThisSession} Added This Session`; }
    m.querySelector('.modal-b').scrollTop = 0; m.querySelector('[data-k=name]').focus();
  };
  m.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => commit(b.dataset.ok === 'next'));
  /* keyboard: Enter walks to the next field; on the last field (or Ctrl+Enter) it saves; Ctrl+S saves */
  m.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); commit(isNew); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); commit(isNew); return; }
    if (e.key !== 'Enter' || e.defaultPrevented) return; const t = e.target; if (t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.classList.contains('cp-in')) return;
    e.preventDefault(); const fields = [...m.querySelectorAll('input.in:not([disabled]):not([type=hidden]),select.in,textarea.in,.cp-in')].filter(x => x.offsetParent);
    const i = fields.indexOf(t); if (i >= 0 && i < fields.length - 1 && !(t.dataset.k === 'opening' && isNew && false)) fields[i + 1].focus(); else commit(isNew);
  });
};

/* ---- bulk add: type or paste many products at once, like a spreadsheet ---- */
IX.bulkAddProducts = () => {
  const s = IX.S.settings; const COLS = [['name', 'Product Name *', 'text', 'min-width:200px'], ['cats', 'Categories (A | B)', 'text', 'min-width:150px'], ['cost', 'Cost', 'number', 'width:96px'], ['price', 'Sale Price', 'number', 'width:100px'], ['opening', 'Stock', 'number', 'width:80px'], ['unit', 'Unit', 'text', 'width:80px'], ['sku', 'SKU', 'text', 'width:110px']].filter(c => (c[0] !== 'cost' || IX.can('profit')) && (c[0] !== 'opening' || IX.can('count')));
  const m = IX.modal({ title: 'Bulk Add Products', size: 'xl', body: `<p class="muted" style="margin:0 0 10px;font-size:13px">Type Row By Row (Enter Moves Down, Tab Moves Right) Or Paste Many Rows Straight From Excel / Google Sheets. Use “|” To Put A Product In More Than One Category.</p>
    <div class="row" style="margin-bottom:10px"><div class="f" style="min-width:200px"><label>Default Category For Empty Rows</label><input class="in sm" id="bcat" list="bcatL" value="General"><datalist id="bcatL">${IX.catList('products').map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
      <label class="switch" style="align-self:end"><input type="checkbox" id="bup" checked>Update The Price If The Name Already Exists</label></div>
    <div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table class="tbl bulk-tbl"><thead><tr><th style="width:34px">#</th>${COLS.map(c => `<th>${c[1]}</th>`).join('')}<th style="width:34px"></th></tr></thead><tbody id="bb"></tbody></table></div>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="b10">+ 10 Rows</button><button class="btn sm ghost" id="bclr">Clear All</button><span class="grow"></span><span class="dim" id="bn" style="font-size:13px"></span></div>`,
    foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save All Products</button>' });
  const bb = m.querySelector('#bb'); let rows = 0;
  const rowHTML = i => `<tr data-r="${i}"><td class="dim" style="text-align:center">${i + 1}</td>${COLS.map(([k, , t, st]) => `<td><input class="in sm" data-c="${k}" type="${t}" ${t === 'number' ? 'step="any" inputmode="decimal"' : ''} style="${st}" ${k === 'name' ? 'autocomplete="off"' : ''}></td>`).join('')}<td><button class="btn ghost sm" data-x tabindex="-1" aria-label="Remove Row">×</button></td></tr>`;
  const addRows = n => { const h = []; for (let i = 0; i < n; i++) h.push(rowHTML(rows++)); bb.insertAdjacentHTML('beforeend', h.join('')); count(); };
  const count = () => { const n = [...bb.rows].filter(r => r.querySelector('[data-c=name]').value.trim()).length; m.querySelector('#bn').textContent = `${n} Product${n === 1 ? '' : 's'} Ready To Save`; };
  addRows(12);
  const cell = (r, k) => r && r.querySelector(`[data-c=${k}]`);
  bb.addEventListener('input', count);
  bb.addEventListener('keydown', e => { const t = e.target.closest('[data-c]'); if (!t) return; const r = t.closest('tr');
    if (e.key === 'Enter') { e.preventDefault(); let nr = r.nextElementSibling; if (!nr) { addRows(5); nr = r.nextElementSibling; } cell(nr, t.dataset.c).focus(); }
    else if (e.key === 'ArrowDown' && r.nextElementSibling) { cell(r.nextElementSibling, t.dataset.c).focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && r.previousElementSibling) { cell(r.previousElementSibling, t.dataset.c).focus(); e.preventDefault(); } });
  bb.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; const r = x.closest('tr'); r.querySelectorAll('input').forEach(i => i.value = ''); count(); });
  bb.addEventListener('paste', e => { const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\n\t]/.test(txt.trim())) return; e.preventDefault();
    const t = e.target.closest('[data-c]'); const keys = COLS.map(c => c[0]); let r = t.closest('tr'); const start = keys.indexOf(t.dataset.c);
    const lines = txt.replace(/\r/g, '').split('\n').filter(l => l.trim() !== ''); if (lines.length > 3000) { IX.toast('Paste Up To 3,000 Rows At A Time.', 'err'); return; }
    lines.forEach((ln, li) => { if (!r) { addRows(1); r = bb.lastElementChild; } ln.split('\t').forEach((v, ci) => { const k = keys[start + ci]; if (k) cell(r, k).value = v.trim(); }); r = r.nextElementSibling; });
    count(); });
  m.querySelector('#b10').onclick = () => { addRows(10); };
  m.querySelector('#bclr').onclick = () => { bb.querySelectorAll('input').forEach(i => i.value = ''); count(); };
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-ok]').onclick = () => {
    const def = m.querySelector('#bcat').value.trim() || 'General'; const upd = m.querySelector('#bup').checked; const byName = new Map(IX.S.products.map(p => [p.name.toLowerCase(), p])); const out = []; let made = 0, updated = 0;
    for (const r of bb.rows) { const g = k => (cell(r, k) ? cell(r, k).value.trim() : ''); const name = g('name'); if (!name) continue;
      const cats = g('cats').split(/[|;]/).map(x => x.trim()).filter(Boolean); const ex = byName.get(name.toLowerCase());
      if (ex) { if (!upd) continue; if (g('cost') !== '') ex.cost = num(g('cost')); if (g('price') !== '') ex.price = num(g('price')); if (g('unit')) ex.unit = g('unit'); if (g('sku')) ex.sku = g('sku'); if (cats.length) IX.setPCats(ex, cats); out.push(ex); updated++; continue; }
      const o = { name, unit: g('unit') || 'Pcs', tax: s.defaultTax, cost: num(g('cost')), price: num(g('price')), opening: num(g('opening')), sku: g('sku') }; IX.setPCats(o, cats.length ? cats : [def]); out.push(o); byName.set(name.toLowerCase(), o); made++; }
    if (!out.length) { IX.toast('Add At Least One Product Name.', 'err'); return; }
    let ch = false; for (const o of out) for (const c of IX.pcats(o)) if (!s.categories.includes(c)) { s.categories.push(c); ch = true; } if (ch) IX.save('settings', s, true);
    IX.saveMany('products', out); IX.me && IX.log && IX.log(made ? 'Added' : 'Changed', { label: 'Products', name: [made && made + ' New', updated && updated + ' Updated'].filter(Boolean).join(', ') }); m.close(); IX.toast(`${made} Added${updated ? ` · ${updated} Updated` : ''}`);
  };
};
function barcodeLabels(p) {
  if (!p || !window.JsBarcode) return; const code = p.barcode || p.sku || p.name;
  const m = IX.modal({ title: 'Barcode Labels', body: `<div class="fg c2"><div class="f"><label>How Many Labels</label><input class="in" id="ln" type="number" value="12"></div><div class="f"><label>Label Size</label><select class="in" id="ls"><option value="50x25">50 × 25 mm</option><option value="38x25">38 × 25 mm</option><option value="thermal">Thermal Roll (Current Width)</option></select></div></div>`,
    foot: `<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Create PDF</button>` });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-ok]').onclick = async () => {
    const n = Math.min(200, Math.max(1, num(m.querySelector('#ln').value))); const sz = m.querySelector('#ls').value; m.close();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); JsBarcode(svg, code, { height: 40, fontSize: 12, margin: 0, width: 1.4 });
    const w = sz === 'thermal' ? IX.thermalWidthMM() : +sz.split('x')[0]; const cell = `<div style="width:${w}mm;padding:2mm;text-align:center;font:11px Inter,Arial;border-bottom:1px dashed #ccc;page-break-inside:avoid"><b>${esc(p.name)}</b><div>${svg.outerHTML}</div><b>${esc(IX.money(p.price))}</b></div>`;
    IX.toPDF(`<div class="thermal" style="width:${Math.round(w * 3.7795)}px;font-family:Inter,Arial">${Array(n).fill(cell).join('')}</div>`, `Labels-${p.name.replace(/\W+/g, '-')}.pdf`, 'thermal');
  };
}
function stockAdjust() {
  const m = IX.modal({ title: 'Stock Adjustment', body: `<p class="muted" style="margin-top:0">Correct Stock After A Count, Damage Or Loss. INVOXA Records It As An Opening-Stock Change.</p>
    <div class="fg"><div class="f"><label>Product</label><select class="in" id="sp">${IX.S.products.filter(p => !p.service).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>
    <div class="fg c2"><div class="f"><label>Current Stock</label><input class="in" id="sc" disabled></div><div class="f"><label>Counted Stock</label><input class="in" id="sn" type="number" step="any"></div></div>
    <div class="f"><label>Reason</label><select class="in" id="sr"><option>Stock Count</option><option>Damaged</option><option>Lost / Stolen</option><option>Expired</option><option>Gift / Sample</option></select></div></div>`,
    foot: `<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Apply</button>` });
  const sm = IX.stockMap(); const sync = () => { const id = m.querySelector('#sp').value; m.querySelector('#sc').value = IX.fmtN(sm.get(id) || 0, 0); m.querySelector('#sn').value = sm.get(id) || 0; };
  m.querySelector('#sp').onchange = sync; sync();
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-ok]').onclick = () => { const p = IX.get('products', m.querySelector('#sp').value); if (!p) return; const diff = num(m.querySelector('#sn').value) - (sm.get(p.id) || 0);
    IX.addOpening(p, diff); p.adjustments = (p.adjustments || []).concat({ date: IX.today(), diff, reason: m.querySelector('#sr').value }).slice(-50); IX.save('products', p); m.close(); IX.toast(`Stock Adjusted By ${diff > 0 ? '+' : ''}${diff}`); };
}

/* ================= EXPENSES ================= */
IX.route('expenses', v => {
  const s = IX.S.settings; let q = '', range = 'month', ecat = 'All';
  v.innerHTML = `<div class="page-h"><div><h1>Expenses</h1><p>Rent, Salaries, Bills And Everything Else — Feeds Straight Into Profit & Loss.</p></div><div class="row"><button class="btn" id="ecm"><svg class="i"><use href="#i-tag"/></svg><span>Categories</span></button><button class="btn" id="exp">Export CSV</button><button class="btn primary" id="add"><svg class="i"><use href="#i-plus"/></svg>New Expense</button></div></div>
  <div class="chips" id="ech" style="margin-bottom:12px"></div>
  <div class="row" style="margin-bottom:14px"><select class="in sm" id="rng" style="width:auto"><option value="month">This Month</option><option value="lastmonth">Last Month</option><option value="quarter">This Quarter</option><option value="year">This Year</option><option value="all">All Time</option></select><div class="grow"></div><div class="search-in" style="width:min(300px,100%)"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="q" placeholder="Search Expenses…"></div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);margin-bottom:14px" id="eg"><div id="lst"></div><div class="card"><h3>By Category</h3><div class="fig" id="ed" style="min-height:220px;margin:10px 0"></div><div id="el"></div></div></div>`;
  if (innerWidth < 900) $('#eg', v).style.gridTemplateColumns = 'minmax(0,1fr)';
  const COLS = ['#00a862', '#2f7cf6', '#f2a900', '#ff5a3c', '#7a5cff', '#0f766e', '#be185d', '#64748b', '#19d27f', '#d97706'];
  const draw = () => {
    const [a, b] = IX.rangeDates(range);
    const inRange = IX.S.expenses.filter(x => x.date >= a && x.date <= b); const cnt = {}; for (const x of inRange) cnt[x.category] = (cnt[x.category] || 0) + 1;
    $('#ech', v).innerHTML = IX.catChips('expenses', ecat, cnt);
    const list = inRange.filter(x => (ecat === 'All' || x.category === ecat) && (!q || (x.category + ' ' + (x.payee || '') + ' ' + (x.note || '')).toLowerCase().includes(q))).sort((x, y) => y.date.localeCompare(x.date));
    const total = list.reduce((s2, x) => s2 + num(x.amount), 0);
    $('#lst', v).innerHTML = list.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Category</th><th>Payee</th><th>Method</th><th>Note</th><th class="r">Amount</th></tr></thead><tbody>${list.map(x => `<tr class="click" data-id="${x.id}"><td>${esc(IX.fmtD(x.date, 'DD MMM YYYY'))}</td><td><span class="cat-dot" style="--pc:${IX.catColor(x.category, 'expenses')}"></span>${esc(x.category)}</td><td>${esc(x.payee || '')}</td><td>${esc(x.method || '')}</td><td>${esc(x.note || '')}</td><td class="r money">${esc(IX.money(x.amount))}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Total</td><td class="r money">${esc(IX.money(total))}</td></tr></tfoot></table></div>` : IX.empty('No Expenses In This Period', 'Record Your Business Spending To See True Profit.');
    const by = {}; for (const x of list) by[x.category] = (by[x.category] || 0) + num(x.amount);
    const parts = Object.entries(by).sort((x, y) => y[1] - x[1]).map(([n, val]) => ({ name: n, value: val, color: IX.catColor(n, 'expenses') }));
    IX.disposeCharts(); $('#ed', v).innerHTML = ''; IX.donut($('#ed', v), parts, [IX.short(total), 'Total Spent']);
    $('#el', v).innerHTML = parts.map(p => `<div class="hbar"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${p.color};margin-right:6px"></i>${esc(p.name)}</span><b class="money">${esc(IX.money(p.value))}</b><div class="t"><i style="width:${total ? p.value / total * 100 : 0}%;background:${p.color}"></i></div></div>`).join('');
  };
  $('#rng', v).onchange = e => { range = e.target.value; draw(); }; $('#q', v).oninput = e => { q = e.target.value.toLowerCase(); draw(); };
  $('#add', v).onclick = () => IX.editExpense();
  $('#ecm', v).onclick = () => IX.manageCategories('expenses', draw);
  $('#ech', v).onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; ecat = b.dataset.cat; draw(); };
  v.addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) IX.editExpense(tr.dataset.id); });
  $('#exp', v).onclick = () => IX.saveFile(`Expenses-${IX.today()}.csv`, IX.toCSV([['Date', 'Category', 'Payee', 'Method', 'Amount', 'Tax', 'Paid By', 'Note'], ...IX.S.expenses.map(x => [x.date, x.category, x.payee, x.method, x.amount, x.tax || 0, x.paidBy || '', x.note || ''])]), 'text/csv');
  IX.onData = draw; draw();
  IX.selectable(v, { kind: 'expenses', one: 'Expense', many: 'Expenses', extra: [{ k: 'cat', l: 'Change Category', fn: ids => moveCat('expenses', ids) }] });
});
IX.editExpense = (id) => {
  const s = IX.S.settings; const x = id ? IX.clone(IX.get('expenses', id)) : { date: IX.today(), category: s.expenseCats[0], amount: '', method: s.payMethods[0] };
  const m = IX.modal({ title: id ? 'Edit Expense' : 'New Expense', body: `<div class="fg c2">
    <div class="f"><label>Date</label><input class="in" type="date" data-k="date" value="${esc(x.date)}"></div><div class="f"><label>Amount *</label><input class="in" type="number" step="any" data-k="amount" value="${esc(x.amount)}"></div>
    <div class="f"><label>Category</label><select class="in" data-k="category" data-catsel="expenses">${[...new Set([...IX.catList('expenses'), x.category].filter(Boolean))].map(c => `<option ${c === x.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__new">+ New Category…</option></select></div>
    <div class="f"><label>Payee / Vendor</label><input class="in" data-k="payee" value="${esc(x.payee || '')}" list="supL"><datalist id="supL">${IX.S.suppliers.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist></div>
    <div class="f"><label>Payment Method</label><select class="in" data-k="method">${s.payMethods.map(p => `<option ${p === x.method ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div><div class="f"><label>Tax Included</label><input class="in" type="number" step="any" data-k="tax" value="${esc(x.tax || '')}"></div>
    <div class="f"><label>Paid By</label><input class="in" data-k="paidBy" value="${esc(x.paidBy || '')}"></div><div class="f"><label>Reference</label><input class="in" data-k="ref" value="${esc(x.ref || '')}"></div>
    <div class="f span2"><label>Note</label><textarea class="in" data-k="note" rows="2">${esc(x.note || '')}</textarea></div>
    <label class="switch span2"><input type="checkbox" id="erep" ${x.repeat ? 'checked' : ''}>Repeat Monthly (Auto-Add Next Month)</label></div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save Expense</button>` });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (IX.S.hr.some(h => h.exp === id)) { IX.toast('This Came From Salaries Or Commission. Remove It There.', 'err'); return; } if (await IX.ownerOK('delete') && await IX.confirm('Delete Expense?', 'This Expense Will Be Removed.', 'Delete')) { IX.remove('expenses', id); m.close(); } });
  m.querySelector('[data-ok]').onclick = () => { $$('[data-k]', m).forEach(el => x[el.dataset.k] = el.type === 'number' ? num(el.value) : el.value.trim()); x.repeat = m.querySelector('#erep').checked;
    if (!x.amount) { IX.toast('Enter An Amount.', 'err'); return; } if (x.category && !s.expenseCats.includes(x.category)) { s.expenseCats.push(x.category); IX.save('settings', s, true); }
    if (x.repeat && !x.repeatNext) x.repeatNext = IX.addMonths(x.date, 1);
    IX.save('expenses', x); m.close(); IX.toast('Expense Saved'); IX.sfx('ok'); };
};
IX.runRepeatExpenses = () => { let n = 0; const t = IX.today();
  for (const x of IX.S.expenses.slice()) { let g = 0; while (x.repeat && x.repeatNext && x.repeatNext <= t && g++ < 24) { const c = IX.clone(x); c.id = ''; delete c.createdAt; c.date = x.repeatNext; c.repeat = false; c.repeatNext = ''; c.auto = true; IX.save('expenses', c, true); x.repeatNext = IX.addMonths(x.repeatNext, 1); n++; } if (g) IX.save('expenses', x, true); }
  return n; };
}
