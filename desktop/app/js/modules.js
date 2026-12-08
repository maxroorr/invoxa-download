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
      ${list.map(c => { const st = IX.partyStats(kind, c.id); return `<tr class="click" data-id="${c.id}"><td><div class="row" style="flex-wrap:nowrap"><span class="avatar" style="width:34px;height:34px;font-size:13px;flex:none">${esc(c.name.slice(0, 2).toUpperCase())}</span><div><b>${esc(c.name)}</b>${c.group ? ` <span class="tag" style="background:${IX.catColor(c.group, 'customers')}1a;color:${IX.catColor(c.group, 'customers')}">${esc(c.group)}</span>` : ''}${c.company ? `<br><span class="dim" style="font-size:12px">${esc(c.company)}</span>` : ''}</div></div></td><td>${esc(c.phone || '')}</td><td>${esc(c.email || '')}</td><td>${esc(c.city || '')}</td><td class="r money">${esc(IX.money(st.billed))}</td><td class="r money" style="color:${st.due > 0 ? 'var(--coral)' : 'inherit'}">${esc(IX.money(st.due))}</td><td>${st.last ? esc(IX.fmtD(st.last, 'DD MMM YYYY')) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`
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
  const isC = kind === 'customers'; const c = id ? IX.clone(IX.get(kind, id)) : { name: '', ...preset };
  const F = (k, l, type = 'text', cls = '') => `<div class="f ${cls}"><label>${l}</label><input class="in" data-k="${k}" type="${type}" value="${esc(c[k] ?? '')}"></div>`;
  const m = IX.modal({ title: `${id ? 'Edit' : 'New'} ${isC ? 'Customer' : 'Supplier'}`, size: 'wide', body: `<div class="fg c2">
    ${F('name', 'Full Name *')}${F('company', 'Company')}${F('phone', 'Phone / WhatsApp', 'tel')}${F('email', 'Email', 'email')}
    <div class="f span2"><label>Address</label><textarea class="in" data-k="address" rows="2">${esc(c.address || '')}</textarea></div>
    ${F('city', 'City')}${F('country', 'Country')}${F('taxNo', (IX.S.settings.taxLabel || 'Tax') + ' / NTN Number')}
    <div class="f"><label>Default Payment Terms</label><select class="in" data-k="terms"><option value="">Use Company Default</option>${[0, 7, 14, 15, 30, 45, 60, 90].map(n => `<option value="${n}" ${String(c.terms) === String(n) ? 'selected' : ''}>${n ? 'Net ' + n + ' Days' : 'Due On Receipt'}</option>`).join('')}</select></div>
    ${F('credit', 'Credit Limit', 'number')}${F('opening', 'Opening Balance', 'number')}
    ${isC ? `<div class="f"><label>Customer Group</label><input class="in" data-k="group" list="cgL" value="${esc(c.group || '')}" placeholder="E.g. Wholesale, Retail, VIP"><datalist id="cgL">${IX.catList('customers').map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>` : ''}
    <div class="f span2"><label>Private Notes</label><textarea class="in" data-k="notes" rows="2">${esc(c.notes || '')}</textarea></div></div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save</button>` });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (IX.S.docs.some(d => d.partyId === id)) { IX.toast('This Contact Has Documents — It Cannot Be Deleted.', 'err'); return; } if (await IX.confirm('Delete Contact?', `${c.name} will be removed.`, 'Delete')) { IX.remove(kind, id); m.close(); } });
  m.querySelector('[data-ok]').onclick = () => { $$('[data-k]', m).forEach(el => c[el.dataset.k] = el.value.trim());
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
    ${docs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Document</th><th>Date</th><th>Status</th><th class="r">Total</th><th class="r">Balance</th></tr></thead><tbody>${docs.map(d => { const cc = IX.calc(d); return `<tr class="click" data-doc="${d.id}"><td><b>${esc(d.number)}</b> <span class="tag">${esc(T[d.type].label)}</span></td><td>${esc(IX.fmtD(d.date, 'DD MMM YYYY'))}</td><td>${IX.pill(IX.status(d))}</td><td class="r money">${esc(IX.money(cc.total))}</td><td class="r money">${T[d.type].pay ? esc(IX.money(cc.due)) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="dim">No Documents Yet.</p>'}`,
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
IX.catList = (kind) => { const K = CAT_KIND[kind]; const s = IX.S.settings; const set = new Set(s[K.list] || []); for (const x of IX.S[K.col]) if (x[K.field]) set.add(x[K.field]); return [...set].filter(Boolean); };
IX.catChips = (kind, cur, counts) => {
  const all = IX.catList(kind).filter(c => !counts || counts[c] || c === cur); const total = Object.values(counts || {}).reduce((a, b) => a + b, 0);
  return `<button class="chip ${cur === 'All' ? 'on' : ''}" data-cat="All">All${counts ? ` <em>${total}</em>` : ''}</button>` + all.map(c => `<button class="chip ${cur === c ? 'on' : ''}" data-cat="${esc(c)}"><span class="cdot" style="background:${IX.catColor(c, kind)}"></span>${esc(c)}${counts ? ` <em>${counts[c] || 0}</em>` : ''}</button>`).join('');
};
IX.manageCategories = (kind = 'products', onDone) => {
  const K = CAT_KIND[kind]; const s = IX.S.settings;
  const count = c => IX.S[K.col].filter(x => (x[K.field] || '') === c).length;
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
    for (const x of IX.S[K.col]) if (x[K.field] === old) { x[K.field] = nw; IX.save(K.col, x, true); }
    save(); draw(); });
  m.querySelector('#cl').addEventListener('click', async e => { const b = e.target.closest('[data-del]'); if (!b) return; const c = b.closest('[data-c]').dataset.c; const n = count(c);
    if (n && !(await IX.confirm('Remove ' + c + '?', `${n} Record${n > 1 ? 's' : ''} Will Move To ${K.fallback || 'No Group'}.`, 'Remove'))) return;
    s[K.list] = (s[K.list] || []).filter(x => x !== c); for (const x of IX.S[K.col]) if (x[K.field] === c) { x[K.field] = K.fallback; IX.save(K.col, x, true); }
    save(); draw(); });
  m.querySelector('[data-done]').onclick = () => { m.close(); IX.Store.emit(K.col); onDone && onDone(); };
};

/* a category dropdown's "+ New" option turns it into a text box */
document.addEventListener('change', e => { const sel = e.target.closest('select[data-catsel]'); if (!sel || sel.value !== '__new') return;
  const inp = document.createElement('input'); inp.className = 'in'; inp.dataset.k = sel.dataset.k; inp.placeholder = 'New Category Name'; sel.replaceWith(inp); inp.focus(); });
/* bulk: move selected records to a category / group */
function moveCat(kind, ids) { return new Promise(done => {
  const K = CAT_KIND[kind]; const list = IX.catList(kind);
  const m = IX.modal({ title: kind === 'customers' ? 'Set Customer Group' : 'Change Category', body: `<p class="muted" style="margin:0 0 12px">${ids.length} Selected</p><div class="f"><label>${kind === 'customers' ? 'Group' : 'Category'}</label><input class="in" id="mvCat" list="mvCatL" placeholder="Choose Or Type A New One"><datalist id="mvCatL">${list.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>`, foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Apply</button>' });
  m.querySelector('[data-c]').onclick = () => { m.close(); done(); };
  m.querySelector('[data-ok]').onclick = () => { const c = m.querySelector('#mvCat').value.trim(); if (!c) return; const st = IX.S.settings; st[K.list] = st[K.list] || []; if (!st[K.list].includes(c)) { st[K.list].push(c); IX.save('settings', st, true); }
    for (const id of ids) { const x = IX.get(K.col, id); if (x) { x[K.field] = c; IX.save(K.col, x, true); } } IX.Store.emit(K.col); m.close(); IX.toast(`${ids.length} Moved To ${c}`); done(); };
}); }
/* ================= CATEGORIES PAGE ================= */
IX.route('categories', v => {
  let kind = (location.hash.split('-')[1] || 'products'); if (!CAT_KIND[kind]) kind = 'products';
  const LBL = { products: ['Product Categories', 'box', 'Group Products For Faster POS, Filters And Reports.'], expenses: ['Expense Categories', 'wallet', 'Rent, Salaries, Bills — See Where Money Goes.'], customers: ['Customer Groups', 'users', 'Wholesale, Retail, VIP — Filter And Target Customers.'] };
  const draw = () => {
    const K = CAT_KIND[kind]; const s = IX.S.settings; const all = IX.catList(kind);
    const count = c => IX.S[K.col].filter(x => (x[K.field] || '') === c).length;
    const money = c => kind === 'expenses' ? IX.S.expenses.filter(x => x.category === c).reduce((a, x) => a + num(x.amount), 0) : kind === 'products' ? null : null;
    v.innerHTML = `<div class="page-h"><div><h1>Categories</h1><p>Organise Products, Expenses And Customers With Colour-Coded Categories.</p></div></div>
      <div class="grid g3" style="margin-bottom:16px">${Object.entries(LBL).map(([k, [l, ic, sub]]) => `<button class="qa ${k === kind ? '' : ''}" data-k="${k}" style="${k === kind ? 'border-color:var(--g);box-shadow:0 0 0 3px var(--glow)' : ''}"><span class="qi"><svg class="i"><use href="#i-${ic}"/></svg></span><span>${l}<small>${IX.catList(k).length} Total · ${sub}</small></span></button>`).join('')}</div>
      <div class="card"><div class="card-h"><div><h3>${LBL[kind][0]}</h3><p>Rename, Change Colour Or Remove. Changes Update Every Record Instantly.</p></div>
        <div class="row" style="flex-wrap:nowrap"><input class="in" id="nc" placeholder="New ${kind === 'customers' ? 'Group' : 'Category'} Name" style="max-width:260px"><button class="btn primary" id="ad"><svg class="i"><use href="#i-plus"/></svg><span>Add</span></button></div></div>
        ${all.length ? `<div class="pgrid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${all.map(c => { const col = IX.catColor(c, kind); const n = count(c); const m = money(c);
          return `<div class="card" data-c="${esc(c)}" style="padding:14px;border-left:4px solid ${col}"><div class="row" style="flex-wrap:nowrap"><input type="color" value="${col}" data-col style="width:34px;height:34px;border:1px solid var(--line2);border-radius:10px;padding:2px;background:#fff;cursor:pointer;flex:none"><input class="in sm grow" value="${esc(c)}" data-name></div>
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
    if (e.target.closest('[data-open]')) return IX.go(K.col);
    if (e.target.closest('[data-del]')) { const n = IX.S[K.col].filter(x => x[K.field] === c).length;
      if (!(await IX.confirm('Remove ' + c + '?', n ? `${n} Record${n > 1 ? 's' : ''} Will Move To ${K.fallback || 'No Group'}.` : 'It Is Not Used Anywhere.', 'Remove'))) return;
      s[K.list] = (s[K.list] || []).filter(x => x !== c); for (const x of IX.S[K.col]) if (x[K.field] === c) { x[K.field] = K.fallback; IX.save(K.col, x, true); } save(); IX.Store.emit(K.col); draw(); }
  });
  v.addEventListener('keydown', e => { if (e.target.id === 'nc' && e.key === 'Enter') add(); });
  v.addEventListener('input', e => { const card = e.target.closest('[data-c]'); if (card && e.target.matches('[data-col]')) { const s = IX.S.settings; s.catColors = { ...(s.catColors || {}), [kind + ':' + card.dataset.c]: e.target.value }; card.style.borderLeftColor = e.target.value; save(); } });
  v.addEventListener('change', e => { const card = e.target.closest('[data-c]'); if (!card || !e.target.matches('[data-name]')) return; const old = card.dataset.c, nw = e.target.value.trim(); if (!nw || nw === old) return;
    const K = CAT_KIND[kind]; const s = IX.S.settings;
    s[K.list] = [...new Set((s[K.list] || []).map(x => x === old ? nw : x).concat(nw))]; if (s.catColors && s.catColors[kind + ':' + old]) { s.catColors[kind + ':' + nw] = s.catColors[kind + ':' + old]; delete s.catColors[kind + ':' + old]; }
    for (const x of IX.S[K.col]) if (x[K.field] === old) { x[K.field] = nw; IX.save(K.col, x, true); } save(); IX.Store.emit(K.col); IX.toast('Renamed'); draw(); });
  IX.onData = draw; draw();
});

/* ================= PRODUCTS & STOCK ================= */
IX.route('products', v => {
  const s = IX.S.settings; let q = '', view = 'grid', cat = 'All', flt = 'all';
  v.innerHTML = `<div class="page-h"><div><h1>Products & Stock</h1><p>Live Stock From Every Sale And Purchase — Low-Stock And Expiry Alerts Built In.</p></div>
    <div class="row"><label class="btn"><svg class="i"><use href="#i-upload"/></svg>Import CSV<input type="file" accept=".csv,text/csv" hidden id="imp"></label><button class="btn" id="exp">Export CSV</button><button class="btn" id="adj">Stock Adjustment</button><button class="btn primary" id="add"><svg class="i"><use href="#i-plus"/></svg>New Product</button></div></div>
    <div class="grid g4" id="pk" style="margin-bottom:14px"></div>
    <div class="row" style="margin-bottom:14px"><div class="seg" id="pf"><button data-f="all" class="on">All</button><button data-f="low">Low Stock</button><button data-f="out">Out Of Stock</button><button data-f="service">Services</button><button data-f="exp">Expiring</button></div>
      <div class="grow"></div><div class="search-in" style="width:min(300px,100%)"><svg class="i"><use href="#i-search"/></svg><input class="in sm" id="q" placeholder="Search Name, SKU, Barcode…"></div>
      <div class="seg" id="pv"><button data-v="grid" class="on">Cards</button><button data-v="table">Table</button></div></div>
    <div class="row" style="margin-bottom:14px;flex-wrap:nowrap"><div class="chips grow" id="pc"></div><button class="btn sm" id="mc"><svg class="i"><use href="#i-tag"/></svg><span>Categories</span></button></div><div id="lst"></div>`;
  const draw = () => {
    const sm = IX.stockMap(); const t = IX.today();
    const cnt = {}; for (const p of IX.S.products) { const c = p.category || 'General'; cnt[c] = (cnt[c] || 0) + 1; }
    $('#pc', v).innerHTML = IX.catChips('products', cat, cnt);
    const goods = IX.S.products.filter(p => !p.service);
    const val = goods.reduce((a, p) => a + Math.max(0, sm.get(p.id) || 0) * num(p.cost), 0); const rv = goods.reduce((a, p) => a + Math.max(0, sm.get(p.id) || 0) * num(p.price), 0);
    const low = goods.filter(p => (sm.get(p.id) || 0) <= (p.low ?? s.lowStock)).length;
    $('#pk', v).innerHTML = [['Products', IX.S.products.length, 'box', 'int'], ['Stock Value (Cost)', val, 'wallet', 'money'], ['Retail Value', rv, 'cash', 'money'], ['Low / Out Of Stock', low, 'bell', 'int']].map(([l, n, ic, f], i) => `<div class="card kpi tilt ${i === 3 && n ? 'coral' : ''}"><div class="lbl"><span class="dot"><svg class="i" style="width:16px"><use href="#i-${ic}"/></svg></span>${l}</div><div class="val" data-count="${n}" data-fmt="${f}"></div></div>`).join('');
    IX.countUp($('#pk', v)); IX.tilt($('#pk', v));
    const list = IX.S.products.filter(p => {
      if (cat !== 'All' && (p.category || 'General') !== cat) return false; const st = sm.get(p.id) || 0;
      if (flt === 'low' && (p.service || st > (p.low ?? s.lowStock))) return false; if (flt === 'out' && (p.service || st > 0)) return false; if (flt === 'service' && !p.service) return false;
      if (flt === 'exp' && !(p.expiry && IX.daysBetween(t, p.expiry) <= s.expiryWarnDays)) return false;
      return !q || (p.name + ' ' + (p.sku || '') + ' ' + (p.barcode || '') + ' ' + (p.category || '')).toLowerCase().includes(q);
    }).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) { $('#lst', v).innerHTML = IX.empty('No Products Here', 'Add Products And Services To Bill Faster And Track Stock Automatically.', '<button class="btn primary" data-addp>Add Product</button>'); return; }
    if (view === 'grid') $('#lst', v).innerHTML = `<div class="pgrid">${list.map(p => { const st = sm.get(p.id) || 0; const lv = p.low ?? s.lowStock; const lowp = !p.service && st <= lv;
      return `<div class="card pcard tilt" data-id="${p.id}"><div class="ph">${p.img ? `<img src="${p.img}" alt="">` : `<span class="ini" style="--pc:${IX.catColor(p.category || 'General')}">${esc(p.name.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '#')}</span>`}<span class="pcat" style="--pc:${IX.catColor(p.category || 'General')}"><i></i>${esc(p.category || 'General')}</span><span class="stock pill ${p.service ? 'sent' : lowp ? 'overdue' : 'paid'}">${p.service ? 'Service' : esc(IX.fmtN(st, 0) + ' ' + (p.unit || ''))}</span></div>
      <div class="pb"><b>${esc(p.name)}</b><div class="dim" style="font-size:12px">${esc(p.sku || (p.unit || 'Pcs'))}</div><div class="row" style="justify-content:space-between;margin-top:auto;padding-top:6px"><span class="money" style="font-weight:700;color:var(--g2)">${esc(IX.money(p.price))}</span><span class="dim money" style="font-size:12px">Cost ${esc(IX.money(p.cost || 0))}</span></div>
      ${p.service ? '' : `<div class="meter"><i class="${lowp ? 'low' : ''}" style="width:${Math.min(100, Math.max(4, st / Math.max(1, lv * 4) * 100))}%"></i></div>`}</div></div>`; }).join('')}</div>`;
    else $('#lst', v).innerHTML = `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th class="r">Stock</th><th class="r">Cost</th><th class="r">Price</th><th class="r">Margin</th><th>Expiry</th></tr></thead><tbody>${list.map(p => { const st = sm.get(p.id) || 0; const mg = num(p.price) ? (num(p.price) - num(p.cost)) / num(p.price) * 100 : 0;
      return `<tr class="click" data-id="${p.id}"><td><b>${esc(p.name)}</b></td><td>${esc(p.sku || '')}</td><td><span class="cat-dot" style="--pc:${IX.catColor(p.category || 'General')}"></span>${esc(p.category || '')}</td><td class="r" style="color:${!p.service && st <= (p.low ?? s.lowStock) ? 'var(--coral)' : 'inherit'}">${p.service ? '—' : esc(IX.fmtN(st, 0))}</td><td class="r money">${esc(IX.money(p.cost || 0))}</td><td class="r money">${esc(IX.money(p.price))}</td><td class="r">${mg.toFixed(1)}%</td><td>${p.expiry ? esc(IX.fmtD(p.expiry, 'DD MMM YYYY')) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
    IX.tilt($('#lst', v));
  };
  let qt; $('#q', v).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value.toLowerCase(); draw(); }, 120); };
  $('#pc', v).onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; draw(); };
  $('#mc', v).onclick = () => IX.manageCategories('products', draw);
  $('#pf', v).onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; flt = b.dataset.f; $$('#pf button', v).forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#pv', v).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; $$('#pv button', v).forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#add', v).onclick = () => IX.editProduct();
  $('#adj', v).onclick = () => stockAdjust();
  v.addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c && !e.target.closest('button')) IX.editProduct(c.dataset.id); if (e.target.closest('[data-addp]')) IX.editProduct(); });
  $('#exp', v).onclick = () => { const sm = IX.stockMap(); IX.saveFile(`Products-${IX.today()}.csv`, IX.toCSV([['Name', 'SKU', 'Barcode', 'Category', 'Unit', 'Cost', 'Price', 'Tax', 'Stock', 'Low Stock Level', 'Expiry', 'Description', 'Service'], ...IX.S.products.map(p => [p.name, p.sku, p.barcode, p.category, p.unit, p.cost, p.price, (s.taxes.find(t => t.id === p.tax) || {}).rate || 0, sm.get(p.id) || 0, p.low ?? '', p.expiry || '', p.desc || '', p.service ? 'Yes' : 'No'])]), 'text/csv'); };
  $('#imp', v).onchange = async e => { const f = e.target.files[0]; if (!f) return; const rows = IX.parseCSV(await f.text()); if (rows.length < 2) { IX.toast('The File Has No Rows.', 'err'); return; }
    const h = rows[0].map(x => x.trim().toLowerCase()); const col = (...n) => h.findIndex(x => n.some(k => x === k || x.includes(k)));
    const ix = { name: col('name', 'product', 'item'), sku: col('sku', 'code'), barcode: col('barcode'), category: col('category'), unit: col('unit'), cost: col('cost', 'purchase'), price: col('price', 'sale', 'rate'), opening: col('stock', 'qty', 'quantity'), desc: col('description') };
    let n = 0; for (const r of rows.slice(1)) { const o = { tax: s.defaultTax }; for (const [k, i] of Object.entries(ix)) if (i >= 0) o[k] = (r[i] || '').trim(); if (!o.name) continue; o.cost = num(o.cost); o.price = num(o.price); o.opening = num(o.opening);
      const ex = IX.S.products.find(p => p.name.toLowerCase() === o.name.toLowerCase()); if (ex) { Object.assign(ex, { ...o, opening: ex.opening }); IX.save('products', ex, true); } else IX.save('products', o, true); n++; }
    IX.Store.emit('products'); IX.toast(`Imported ${n} Products`); draw(); };
  IX.onData = draw; draw();
  IX.selectable(v, { kind: 'products', one: 'Product', many: 'Products', extra: [{ k: 'cat', l: 'Change Category', fn: ids => moveCat('products', ids) }] });
});

IX.editProduct = (id, preset = {}, after) => {
  const s = IX.S.settings; const p = id ? IX.clone(IX.get('products', id)) : { name: '', unit: 'Pcs', category: 'General', tax: s.defaultTax, price: 0, cost: 0, opening: 0, ...preset };
  const sm = IX.stockMap(); const stock = id ? sm.get(id) || 0 : num(p.opening);
  const F = (k, l, type = 'text', extra = '') => `<div class="f"><label>${l}</label><input class="in" data-k="${k}" type="${type}" ${type === 'number' ? 'step="any"' : ''} value="${esc(p[k] ?? '')}" ${extra}></div>`;
  const m = IX.modal({ title: id ? 'Edit Product' : 'New Product', size: 'wide', body: `<div class="grid" style="grid-template-columns:160px minmax(0,1fr);gap:18px">
    <div><label class="logo-drop" id="pimg" style="width:150px;height:150px">${p.img ? `<img src="${p.img}" alt="">` : 'Click To Add<br>Product Image'}<input type="file" accept="image/*" hidden></label>${p.img ? '<button class="btn sm ghost" id="rmimg" style="margin-top:6px">Remove Image</button>' : ''}
      ${id && !p.service ? `<div class="card" style="margin-top:12px;padding:12px;text-align:center"><div class="dim" style="font-size:12px">In Stock</div><div style="font:700 26px var(--f1)">${esc(IX.fmtN(stock, 0))}</div><div class="dim" style="font-size:12px">${esc(p.unit || '')}</div></div>` : ''}</div>
    <div class="fg c2">${F('name', 'Product / Service Name *')}<div class="f"><label>Type</label><select class="in" data-k="service"><option value="">Stock Item (Goods)</option><option value="1" ${p.service ? 'selected' : ''}>Service (No Stock)</option></select></div>
    ${F('sku', 'SKU / Code')}<div class="f"><label>Barcode</label><div class="row" style="flex-wrap:nowrap"><input class="in" data-k="barcode" value="${esc(p.barcode || '')}"><button class="btn sm" id="genbc" type="button">Generate</button></div></div>
    <div class="f"><label>Category</label><select class="in" data-k="category" data-catsel="products">${[...new Set(['General', ...IX.catList('products'), p.category || 'General'])].map(c => `<option ${c === (p.category || 'General') ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__new">+ New Category…</option></select></div>
    <div class="f"><label>Unit</label><input class="in" data-k="unit" list="unitL" value="${esc(p.unit || '')}"><datalist id="unitL">${s.units.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    ${F('cost', 'Cost Price', 'number')}${F('price', 'Sale Price *', 'number')}
    <div class="f"><label>Tax</label><select class="in" data-k="tax">${s.taxes.map(t => `<option value="${t.id}" ${t.id === p.tax ? 'selected' : ''}>${esc(t.name)} (${t.rate}%)</option>`).join('')}</select></div>
    <div class="f"><label>Margin</label><input class="in" id="mg" disabled></div>
    ${id ? `<div class="f"><label>Opening Stock</label><input class="in" data-k="opening" type="number" step="any" value="${esc(p.opening || 0)}"></div>` : F('opening', 'Opening Stock', 'number')}
    ${F('low', 'Low Stock Alert At', 'number', `placeholder="${s.lowStock}"`)}${F('expiry', 'Expiry Date', 'date')}${F('batch', 'Batch No')}
    <div class="f span2"><label>Description (Shows On Invoice)</label><textarea class="in" data-k="desc" rows="2">${esc(p.desc || '')}</textarea></div>
    ${p.barcode && window.JsBarcode ? '<div class="span2" id="bcPrev" style="background:#fff;border-radius:12px;padding:10px;text-align:center"></div>' : ''}</div></div>`,
    foot: `${id ? '<button class="btn danger" data-del>Delete</button><button class="btn" data-label>Print Barcode Labels</button><span class="grow"></span>' : ''}<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><svg class="i"><use href="#i-check"/></svg>Save Product</button>` });
  const mg = () => { const c = num(m.querySelector('[data-k=cost]').value), pr = num(m.querySelector('[data-k=price]').value); m.querySelector('#mg').value = pr ? `${((pr - c) / pr * 100).toFixed(1)}% · Profit ${IX.money(pr - c)}` : '—'; };
  m.addEventListener('input', mg); mg();
  const bcp = m.querySelector('#bcPrev'); if (bcp) { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); try { JsBarcode(svg, p.barcode, { height: 50, fontSize: 13 }); bcp.appendChild(svg); } catch (e) { bcp.remove(); } }
  m.querySelector('#genbc').onclick = () => { m.querySelector('[data-k=barcode]').value = '2' + String(Date.now()).slice(-11); };
  m.querySelector('#pimg input').onchange = async e => { const f = e.target.files[0]; if (!f) return; p.img = await IX.imgToData(f, 220, 'image/jpeg', .82); m.querySelector('#pimg').innerHTML = `<img src="${p.img}" alt=""><input type="file" accept="image/*" hidden>`; };
  m.querySelector('#rmimg')?.addEventListener('click', () => { p.img = ''; m.querySelector('#pimg').innerHTML = 'Image Removed<input type="file" accept="image/*" hidden>'; });
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await IX.confirm('Delete Product?', `${p.name} will be removed. Past documents keep their lines.`, 'Delete')) { IX.remove('products', id); m.close(); } });
  m.querySelector('[data-label]')?.addEventListener('click', () => barcodeLabels(IX.get('products', id)));
  m.querySelector('[data-ok]').onclick = () => {
    $$('[data-k]', m).forEach(el => { const k = el.dataset.k; p[k] = el.type === 'number' ? (el.value === '' ? (k === 'low' ? undefined : 0) : num(el.value)) : el.value.trim(); });
    p.service = !!p.service; if (!p.name) { IX.toast('Name Is Required.', 'err'); return; }
    if (p.category && !s.categories.includes(p.category)) { s.categories.push(p.category); IX.save('settings', s, true); }
    if (p.low === undefined) delete p.low;
    const saved = IX.save('products', p); m.close(); IX.toast('Product Saved'); after && after(saved);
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
    p.opening = num(p.opening) + diff; p.adjustments = (p.adjustments || []).concat({ date: IX.today(), diff, reason: m.querySelector('#sr').value }).slice(-50); IX.save('products', p); m.close(); IX.toast(`Stock Adjusted By ${diff > 0 ? '+' : ''}${diff}`); };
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
  m.querySelector('[data-del]')?.addEventListener('click', async () => { if (await IX.confirm('Delete Expense?', 'This expense will be removed.', 'Delete')) { IX.remove('expenses', id); m.close(); } });
  m.querySelector('[data-ok]').onclick = () => { $$('[data-k]', m).forEach(el => x[el.dataset.k] = el.type === 'number' ? num(el.value) : el.value.trim()); x.repeat = m.querySelector('#erep').checked;
    if (!x.amount) { IX.toast('Enter An Amount.', 'err'); return; } if (x.category && !s.expenseCats.includes(x.category)) { s.expenseCats.push(x.category); IX.save('settings', s, true); }
    if (x.repeat && !x.repeatNext) x.repeatNext = IX.addMonths(x.date, 1);
    IX.save('expenses', x); m.close(); IX.toast('Expense Saved'); IX.sfx('ok'); };
};
IX.runRepeatExpenses = () => { let n = 0; const t = IX.today();
  for (const x of IX.S.expenses.slice()) { let g = 0; while (x.repeat && x.repeatNext && x.repeatNext <= t && g++ < 24) { const c = IX.clone(x); c.id = ''; delete c.createdAt; c.date = x.repeatNext; c.repeat = false; c.repeatNext = ''; c.auto = true; IX.save('expenses', c, true); x.repeatNext = IX.addMonths(x.repeatNext, 1); n++; } if (g) IX.save('expenses', x, true); }
  return n; };
}
