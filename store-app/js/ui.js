/* INVOXA UI kit: router, toasts, modals, palette, charts, motion */
{
const IX = window.IX; const { $, $$, esc } = IX;

/* ---------- stacked tables label their cells on phones ---------- */
IX.labelStack = (root = document) => { for (const t of root.querySelectorAll ? root.querySelectorAll('table.stack') : []) { const hs = t.rows[0]; if (!hs) continue; const heads = []; for (const c of hs.cells) for (let k = 0; k < c.colSpan; k++) heads.push([...c.childNodes].filter(n => !(n.classList && n.classList.contains('sa'))).map(n => n.textContent).join(''));
  for (const r of t.tBodies[0] ? t.tBodies[0].rows : []) { let i = 0; for (const c of r.cells) { if (c.dataset.l === undefined) c.dataset.l = heads[i] || ''; i += c.colSpan; } } } };
{ let pend = false, roots = new Set(); new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) roots.add(n); if (pend) return; pend = true;
  requestAnimationFrame(() => { pend = false; const r = [...roots]; roots.clear(); for (const n of r) { if (n.isConnected) IX.labelStack(n.matches && n.matches('table.stack') ? n.parentNode : n); } }); }).observe(document.documentElement, { childList: true, subtree: true }); }
/* long lists: show a page, load the next one when the end comes into view (keeps big stores instant) */
IX.lazyMore = (host, total, shown, more) => {
  if (shown >= total) return; const el = document.createElement('div'); el.className = 'lazy-more';
  el.innerHTML = `<button class="btn sm">Show More (${total - shown} Left)</button>`; host.appendChild(el);
  const go = () => { io && io.disconnect(); more(); }; el.firstChild.onclick = go;
  let io = null; if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) go(); }, { rootMargin: '400px' }); io.observe(el); }
};

/* ---------- toasts ---------- */
IX.toast = (msg, kind = 'ok') => {
  const box = $('#toasts'); box.innerHTML = '';
  const el = document.createElement('div'); el.className = 'toast ' + (kind === 'err' ? 'err' : '');
  el.innerHTML = `<span class="ti"><svg class="i"><use href="#i-${kind === 'err' ? 'x' : 'check'}"/></svg></span><div>${esc(msg)}</div>`;
  box.appendChild(el); if (kind === 'err') IX.sfx('err');
  clearTimeout(IX._tt); IX._tt = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220); }, kind === 'err' ? 3600 : 1900);
};

/* ---------- modal ---------- */
IX.modal = ({ title, body, foot, size = '', onClose, cls = '' }) => {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${size} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title || 'Dialog')}">
    ${title ? `<div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button></div>` : ''}
    <div class="modal-b">${body || ''}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div>`;
  const close = () => { bg.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
  const key = e => { if (e.key === 'Escape' && bg === $('#modalRoot').lastElementChild) close(); };
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  bg.querySelector('[data-x]')?.addEventListener('click', close);
  document.addEventListener('keydown', key);
  $('#modalRoot').appendChild(bg);
  const m = bg.querySelector('.modal'); m.close = close;
  /* on a phone the keyboard would cover the form at once, so there the person taps the box he wants */
  if (!matchMedia('(pointer:coarse)').matches) setTimeout(() => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(m.contains(document.activeElement) ? document.activeElement.tagName : '')) m.querySelector('input:not([type=hidden]),select,textarea')?.focus(); }, 60);
  return m;
};
IX.confirm = (title, text, okLabel = 'Confirm', danger = true) => new Promise(res => {
  let done = false;
  const m = IX.modal({ title, body: `<p class="muted" style="margin:0">${esc(text)}</p>`,
    foot: `<button class="btn" data-no>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel)}</button>`,
    onClose: () => { if (!done) res(false); } });
  m.querySelector('[data-no]').onclick = () => m.close();
  m.querySelector('[data-yes]').onclick = () => { done = true; m.close(); res(true); };
});

/* ---------- confetti ---------- */
IX.confetti = () => {}; // removed: no celebration popups

/* ---------- motion helpers ---------- */
IX.countUp = (root = document) => {
  $$('[data-count]', root).forEach(el => { const to = parseFloat(el.dataset.count) || 0; const fmt = el.dataset.fmt || 'money';
    el.textContent = fmt === 'money' ? IX.money(to) : fmt === 'int' ? Math.round(to).toLocaleString() : fmt === 'pct' ? to.toFixed(1) + '%' : IX.fmtN(to); });
};
IX.tilt = () => {};

/* ---------- charts (SVG at real pixel size) ---------- */
const ros = new Set();
IX.chart = (host, drawFn) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); host.appendChild(svg);
  const draw = () => { const W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = drawFn(W, H); };
  const ro = new ResizeObserver(draw); ro.observe(host); ros.add(ro); draw();
  return { redraw: draw };
};
IX.disposeCharts = () => { for (const r of ros) r.disconnect(); ros.clear(); };

const niceMax = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
/* area/line chart: series [{name,color,values,area}] labels [] */
IX.lineChart = (host, labels, series, opt = {}) => IX.chart(host, (W, H) => {
  const small = W < 520; const pl = small ? 8 : 58, pr = 12, pt = 14, pb = 28;
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)) * 1.05);
  const x = i => pl + (labels.length < 2 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (labels.length - 1)); const y = v => pt + (H - pt - pb) * (1 - v / max);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max * k / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="${k ? '3 5' : ''}"/>`;
    if (!small) g += `<text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink3)">${esc(IX.short(v).replace(IX.S.settings.symbol + ' ', ''))}</text>`; }
  const step = Math.ceil(labels.length / (W / 70));
  labels.forEach((l, i) => { if (i % step === 0) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink3)">${esc(l)}</text>`; });
  series.forEach((s, si) => {
    const pts = s.values.map((v, i) => [x(i), y(v)]);
    const d = pts.map((p, i) => { if (!i) return `M${p[0]},${p[1]}`; const p0 = pts[i - 1]; const cx = (p0[0] + p[0]) / 2; return `C${cx},${p0[1]} ${cx},${p[1]} ${p[0]},${p[1]}`; }).join('');
    const id = 'ga' + si + Math.random().toString(36).slice(2, 6);
    if (s.area) g += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".16"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d}L${x(pts.length - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="url(#${id})" style="animation:fade 1.2s both"/>`;
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.6}" stroke-linecap="round" class="draw" style="--len:4000" ${s.dash ? 'stroke-dasharray="6 6"' : ''}/>`;
    if (!small) pts.forEach((p, i) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="var(--card)" stroke="${s.color}" stroke-width="2"><title>${esc(labels[i])}: ${esc(IX.money(s.values[i]))}</title></circle>`; });
  });
  return g;
});
/* grouped bars */
IX.barChart = (host, labels, series) => IX.chart(host, (W, H) => {
  const small = W < 520; const pl = small ? 6 : 58, pr = 8, pt = 12, pb = 28;
  const max = niceMax(Math.max(1, ...series.flatMap(s => s.values)) * 1.05); const y = v => pt + (H - pt - pb) * (1 - v / max);
  const bw = (W - pl - pr) / labels.length; const inner = Math.min(bw * .72, 46); const each = inner / series.length;
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max * k / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="${k ? '3 5' : ''}"/>`;
    if (!small) g += `<text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink3)">${esc(IX.short(v).replace(IX.S.settings.symbol + ' ', ''))}</text>`; }
  const step = Math.ceil(labels.length / (W / 56));
  labels.forEach((l, i) => {
    const x0 = pl + i * bw + (bw - inner) / 2;
    series.forEach((s, si) => { const v = s.values[i]; const h = Math.max(0, y(0) - y(v));
      g += `<rect x="${x0 + si * each + 1}" y="${y(v)}" width="${Math.max(2, each - 2)}" height="${h}" rx="${Math.min(6, each / 2)}" fill="${s.color}" class="bar-grow" style="animation-delay:${i * 40}ms;transform-box:fill-box"><title>${esc(l)} · ${esc(s.name)}: ${esc(IX.money(v))}</title></rect>`; });
    if (i % step === 0) g += `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink3)">${esc(l)}</text>`;
  });
  return g;
});
/* donut */
IX.donut = (host, parts, center) => IX.chart(host, (W, H) => {
  const R = Math.min(W, H) / 2 - 6, r = R * .68, cx = W / 2, cy = H / 2; const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  let a0 = -Math.PI / 2, g = '';
  if (!parts.some(p => p.value)) g += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="var(--line)" stroke-width="${R - r}"/>`;
  parts.forEach((p, i) => { if (!p.value) return; const a1 = a0 + p.value / tot * Math.PI * 2 - .015; const big = a1 - a0 > Math.PI ? 1 : 0;
    const P = (a, rr) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    g += `<path d="M${P(a0, R)}A${R},${R} 0 ${big} 1 ${P(a1, R)}L${P(a1, r)}A${r},${r} 0 ${big} 0 ${P(a0, r)}Z" fill="${p.color}" style="animation:fade .6s ${i * 120}ms both"><title>${esc(p.name)}: ${esc(IX.money(p.value))}</title></path>`; a0 = a1 + .015; });
  if (center) g += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-family="Plus Jakarta Sans,Inter,sans-serif" font-weight="700" font-size="${Math.max(12, Math.min(R * .26, r * 1.5 / Math.max(3, String(center[0]).length * .62)))}" fill="var(--ink)">${esc(center[0])}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="11" fill="var(--ink3)">${esc(center[1])}</text>`;
  return g;
});
IX.spark = (values, color = '#00a862') => {
  const W = 160, H = 46, max = Math.max(1, ...values), min = Math.min(0, ...values);
  const pts = values.map((v, i) => [i * W / Math.max(1, values.length - 1), H - 4 - (v - min) / (max - min || 1) * (H - 10)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}L${W},${H}L0,${H}Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" class="draw" style="--len:600"/></svg>`;
};

/* ---------- autocomplete ---------- */
let tabAt = 0; document.addEventListener('keydown', e => { if (e.key === 'Tab') tabAt = Date.now(); }, true);
IX.autocomplete = (input, source, onPick, opt = {}) => {
  const wrap = input.parentElement; wrap.classList.add('ac'); let list = null, idx = 0, items = [];
  const close = () => { list && list.remove(); list = null; };
  const open = () => {
    items = source(input.value.trim().toLowerCase()).slice(0, 30); close();
    if (!items.length && !opt.create) return;
    list = document.createElement('div'); list.className = 'ac-list';
    list.innerHTML = items.map((it, i) => `<div class="ac-it ${i === idx ? 'on' : ''}" data-i="${i}"><span>${esc(it.label)}</span><small>${esc(it.hint || '')}</small></div>`).join('')
      + (opt.create && input.value.trim() ? `<div class="ac-it" data-new><span>+ ${esc(opt.create)} “${esc(input.value.trim())}”</span></div>` : '');
    list.addEventListener('mousedown', e => { e.preventDefault(); const t = e.target.closest('.ac-it'); if (!t) return; if (t.dataset.new !== undefined) { opt.onCreate && opt.onCreate(input.value.trim()); close(); return; } onPick(items[+t.dataset.i]); close(); });
    wrap.appendChild(list);
  };
  input.addEventListener('input', () => { idx = 0; open(); });
  /* the list opens when the person comes to the box, not when the window puts the cursor there by itself */
  let mine = 0; input.addEventListener('pointerdown', () => { mine = Date.now(); if (document.activeElement === input && !list) { idx = 0; open(); } });
  input.addEventListener('focus', () => { if (Date.now() - Math.max(mine, tabAt) < 700) { idx = 0; open(); } });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', e => {
    if (!list) return;
    if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); e.preventDefault(); open(); }
    else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); e.preventDefault(); open(); }
    else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); onPick(items[idx]); close(); }
    else if (e.key === 'Escape') close();
  });
};

/* ---------- router ---------- */
IX.routes = {};
IX.route = (name, render) => IX.routes[name] = render;
IX.go = (name) => { if (location.hash !== '#' + name) location.hash = name; else IX.render(); };
IX.current = () => (location.hash || '#dashboard').slice(1).split('-')[0] || 'dashboard';
IX.render = () => {
  let name = IX.current(); if (!IX.routes[name] || !IX.canGo(name)) { name = IX.homePage(); history.replaceState(null, '', '#' + name); } const fn = IX.routes[name] || IX.routes.dashboard;
  IX.disposeCharts(); IX.fx3d && IX.fx3d.stop();
  try { IX.paintMe && IX.paintMe(); } catch (e) {}
  const old = $('#view'); const v = old.cloneNode(false); v.classList.remove('view-in'); old.replaceWith(v); /* fresh element: drops every listener the previous page added */
  v.innerHTML = ''; IX.onData = null; fn(v); v.classList.add('view-in');
  IX.countUp(v); IX.tilt(v); IX.helpButton && IX.helpButton(name);
  $$('.nav-a').forEach(a => a.classList.toggle('on', a.dataset.r === ({ investor: 'investors', rates: 'products', variants: 'products' }[name] || name)));
  $$('#tabbar [data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === name || (a.dataset.tab === 'invoices' && /^(quotes|recurring|payments)$/.test(name)) || (a.dataset.tab === 'more' && !$(`#tabbar a[data-tab="${CSS.escape(/^(quotes|recurring|payments)$/.test(name) ? 'invoices' : name)}"]`))));
  IX.closeSide && IX.closeSide(); window.scrollTo(0, 0);
  IX.updateBadges();
};

const NAV = IX.NAV = [
  ['', [['dashboard', 'Dashboard', 'home']]],
  ['Sales', [['invoices', 'Invoices', 'doc'], ['quotes', 'Quotations', 'receipt'], ['pos', 'Quick POS', 'scan'], ['recurring', 'Recurring', 'repeat'], ['returns', 'Return Or Warranty', 'return'], ['installments', 'Installments', 'clock'], ['repairs', 'Repair Jobs', 'tool'], ['imei', 'IMEI Search', 'phone'], ['payments', 'Payments', 'cash'], ...(window.native && window.native.waOpen ? [['whatsapp', 'WhatsApp', 'whatsapp']] : [])]],
  ['Contacts', [['customers', 'Customers', 'users'], ['suppliers', 'Suppliers', 'truck']]],
  ['Cash', [['closing', 'Day Closing', 'check'], ['loads', 'Load And Wallets', 'phone'], ['cheques', 'Cheques', 'receipt']]],
  ['Stock & Spend', [['products', 'Products & Stock', 'box'], ['categories', 'Categories', 'tag'], ['used', 'Buy Used Phones', 'phone'], ['bundles', 'Bundles', 'star'], ['branches', 'Branches', 'home'], ['catalogue', 'Online Catalogue', 'grid'], ['investors', 'Investors', 'users'], ['purchases', 'Purchases', 'cart'], ['expenses', 'Expenses', 'wallet']]],
  ['Staff', [['staff', 'Staff', 'lock'], ['salaries', 'Salaries', 'cash'], ['commission', 'Commission', 'chart']]],
  ['Insights', [['reports', 'Reports', 'chart'], ['settings', 'Settings', 'gear']]],
  ...(window.INVOXA_BUILD ? [['Account', [['account', 'Plan & Account', 'star'], ['support', 'Help & Support', 'mail']]]] : [])
];
IX.buildNav = () => {
  $('#nav').innerHTML = IX.navGroups().filter(g => g[1].length).map(([h, items]) => (h ? `<div class="nav-h">${h}</div>` : '') + items.map(([r, l, ic]) =>
    `<a class="nav-a" ${r === 'whatsapp' ? 'href="#" data-wanav' : `href="#${r}"`} data-r="${r}"><svg class="i"><use href="#i-${ic}"/></svg><span>${l}</span><span class="cnt" data-cnt="${r}" hidden></span></a>`).join('')).join('') + `<button class="nav-edit" id="navEdit" type="button"><svg class="i"><use href="#i-edit"/></svg><span>Edit Menu</span></button>`; $('#navEdit').onclick = () => IX.editMenu(); IX.paintBook && IX.paintBook();
  const A = IX.Account; if (A && A.me && A.me.user && A.me.user.role === 'admin' && A.addAdminNav) A.addAdminNav();
};
IX.alertMore = [];
/* products somebody else added without knowing the cost */
IX.noCost = () => IX.S.products.filter(p => !p.service && IX.num(p.price) > 0 && !(IX.num(p.cost) > 0) && !(p.recipe || []).length);
IX.alerts = () => IX.memo('alerts' + IX.today() + (IX.me ? IX.me.id : ''), alertsRaw);
function alertsRaw() {
  const out = []; const t = IX.today(); const s = IX.S.settings;
  if (IX.canGo('invoices')) for (const d of IX.S.docs) { if (!IX.DOC_TYPES[d.type]?.sale) continue; if (IX.status(d) === 'overdue') { const l = d.plan && IX.lateOf(d); out.push({ kind: 'overdue', doc: d, late: l || null, days: IX.daysBetween(l ? l.date : d.due, t) }); } }
  if (IX.feat('cheques') && IX.can('pay')) for (const c of IX.S.cheques) if (c.status === 'waiting' && c.date <= IX.addDays(t, 1)) out.push({ kind: 'cheque', c, days: IX.daysBetween(t, c.date) });
  const sm = IX.stockMap();
  if (IX.canGo('products')) for (const p of IX.S.products) { if (p.service) continue; const q = sm.get(p.id) || 0; const lvl = p.low ?? s.lowStock; if (q <= lvl) out.push({ kind: 'stock', p, q });
    if (p.expiry && IX.daysBetween(t, p.expiry) <= s.expiryWarnDays) out.push({ kind: 'expiry', p, days: IX.daysBetween(t, p.expiry) }); }
  if (IX.can('profit') && IX.can('products')) { const L = IX.noCost().filter(p => p.by); if (L.length) { const l = L.reduce((a, p) => ((p.createdAt || 0) > (a.createdAt || 0) ? p : a)); out.push({ kind: 'note', key: 'nc:' + l.id, page: 'products', go: 'products-nocost', icon: 'tag', title: `${L.length} New Product${L.length === 1 ? ' Has' : 's Have'} No Cost Price`, sub: `Added By ${[...new Set(L.map(p => p.by))].join(', ')}. Write The Cost So Your Profit Stays Right` }); } }
  if (IX.canGo('purchases')) for (const d of IX.S.docs) { if (!IX.DOC_TYPES[d.type]?.sale && d.type === 'bill' && IX.status(d) === 'overdue') out.push({ kind: 'billdue', doc: d, days: IX.daysBetween(d.due, t) }); }
  for (const f of IX.alertMore) try { f(out, t); } catch (e) { console.error(e); }
  return out;
}
/* a number shows only for what has not been read yet: opening the bell reads everything, opening a page reads that page */
IX.updateBadges = () => {
  IX.seePage(IX.current());
  const al = IX.alerts(); const seen = IX.seenKeys(); const un = al.filter(a => !seen[IX.alertKey(a)]); const bc = $('#bellCount'); bc.hidden = !un.length; bc.textContent = un.length > 99 ? '99+' : un.length;
  const P = IX.pageKeys(al); const hot = { invoices: 1, products: 1, installments: 1, cheques: 1, orders: 1, expiry: 1, appts: 1 };
  $$('[data-cnt]').forEach(el => { const n = (P[el.dataset.cnt] || []).filter(k => !seen[k]).length; el.hidden = !n; el.textContent = n > 99 ? '99+' : n; el.classList.toggle('hot', !!hot[el.dataset.cnt]); });
};

/* ---------- command palette ---------- */
IX.palette = () => {
  const cmds = [
    ['New Invoice', 'Alt+N', () => IX.newDoc('invoice')], ['New Quotation', 'Alt+Q', () => IX.newDoc('quote')], ['New Sales Receipt', '', () => IX.newDoc('receipt')],
    ['New Proforma Invoice', '', () => IX.newDoc('proforma')], ['New Credit Note', '', () => IX.newDoc('credit')], ['New Delivery Note', '', () => IX.newDoc('delivery')],
    ['New Purchase Order', '', () => IX.newDoc('po')], ['New Purchase Bill', '', () => IX.newDoc('bill')], ['New Customer', 'Alt+C', () => IX.editParty('customers')],
    ['New Product', 'Alt+P', () => IX.editProduct()], ['Bulk Add Products', 'Alt+B', () => IX.bulkAddProducts && IX.bulkAddProducts()], ['Return Or Warranty', '', () => IX.go('returns')], ['New Investor', '', () => IX.editInvestor && IX.editInvestor()], ['New Expense', 'Alt+E', () => IX.editExpense()], ['Open Quick POS', '', () => IX.go('pos')],
    ...NAV.flatMap(g => g[1]).filter(x => x[0] !== 'whatsapp').map(([r, l]) => ['Go To ' + l, '', () => IX.go(r), r]),
    ['New Repair Job', '', () => IX.go('repairs-new'), 'repairs'], ['Sell On Installments', '', () => IX.go('installments-new'), 'installments'], ['Buy A Used Phone', '', () => IX.go('used-new'), 'used'], ['Change Many Rates', '', () => IX.go('rates'), 'rates'], ['Color And Size', '', () => IX.go('variants'), 'variants'],
    ['Backup Data (JSON)', '', () => IX.backup(), 'settings'], ['Thermal Printer Settings', '', () => { location.hash = 'settings'; setTimeout(() => IX.openSettingsTab && IX.openSettingsTab('thermal'), 50); }, 'settings']
  ].filter(c => (!c[3] || IX.canGo(c[3])) && true);
  const palNeed = { 'New Invoice': 'invoices', 'New Quotation': 'quotes', 'New Sales Receipt': 'invoices', 'New Proforma Invoice': 'invoices', 'New Credit Note': 'returns', 'New Delivery Note': 'invoices', 'New Customer': 'customers', 'Return Or Warranty': 'returns', 'Open Quick POS': 'pos', 'New Purchase Order': 'purchases', 'New Purchase Bill': 'purchases', 'New Investor': 'investors', 'New Expense': 'expenses', 'Bulk Add Products': 'categories', 'New Product': 'categories' }; for (let i = cmds.length; i--;) if (palNeed[cmds[i][0]] && !IX.canGo(palNeed[cmds[i][0]])) cmds.splice(i, 1);
  const m = IX.modal({ body: `<input class="in" id="palIn" placeholder="Type A Command, Invoice No., Customer Or Product…" autocomplete="off"><div class="pal-list" id="palList"></div>`, cls: 'pal' });
  m.querySelector('.modal-b').style.padding = 0;
  const inp = m.querySelector('#palIn'), list = m.querySelector('#palList'); let idx = 0, flat = [];
  const draw = () => {
    const q = inp.value.trim().toLowerCase(); flat = [];
    const groups = [['Actions', cmds.filter(c => !q || c[0].toLowerCase().includes(q)).slice(0, q ? 8 : 10).map(c => ({ l: c[0], k: c[1], fn: c[2] }))]];
    if (q) {
      groups.push(['Documents', IX.S.docs.filter(d => IX.canGo(IX.DOC_TYPES[d.type]?.sale ? 'invoices' : 'purchases') && (d.number + ' ' + (IX.party(d).name || '')).toLowerCase().includes(q)).slice(0, 8).map(d => ({ l: `${d.number} · ${IX.party(d).name || ''}`, k: IX.money(IX.calc(d).total), fn: () => IX.viewDoc(d.id) }))]);
      if (IX.canGo('customers')) groups.push(['Customers', IX.S.customers.filter(c => (c.name + ' ' + (c.phone || '') + (c.company || '')).toLowerCase().includes(q)).slice(0, 6).map(c => ({ l: c.name, k: c.phone || '', fn: () => IX.viewParty('customers', c.id) }))]);
      if (IX.canGo('products')) groups.push(['Products', IX.S.products.filter(p => (p.name + ' ' + (p.sku || '') + (p.barcode || '')).toLowerCase().includes(q)).slice(0, 6).map(p => ({ l: p.name, k: IX.money(p.price), fn: () => IX.editProduct(p.id) }))]);
    }
    list.innerHTML = groups.filter(g => g[1].length).map(([h, its]) => `<div class="pal-g">${h}</div>` + its.map(it => { flat.push(it); const i = flat.length - 1; return `<div class="pal-it ${i === idx ? 'on' : ''}" data-i="${i}"><span>${esc(it.l)}</span><span class="k">${esc(it.k)}</span></div>`; }).join('')).join('') || '<div class="empty">No Matches</div>';
  };
  const run = i => { const it = flat[i]; if (!it) return; m.close(); it.fn(); };
  inp.addEventListener('input', () => { idx = 0; draw(); });
  inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { idx = Math.min(flat.length - 1, idx + 1); draw(); e.preventDefault(); } if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); } if (e.key === 'Enter') run(idx); });
  list.addEventListener('click', e => { const t = e.target.closest('.pal-it'); if (t) run(+t.dataset.i); });
  draw();
};

/* ---------- empty state art ---------- */
IX.emptyArt = () => `<svg class="big" viewBox="0 0 120 120"><ellipse cx="60" cy="108" rx="34" ry="6" fill="var(--line)"/><g transform="rotate(-8 60 60)"><rect x="32" y="18" width="56" height="74" rx="8" fill="var(--card2)" stroke="var(--line2)"/></g><rect x="34" y="16" width="56" height="74" rx="8" fill="var(--card)" stroke="var(--line2)"/><rect x="42" y="28" width="26" height="5" rx="2.5" fill="var(--g)"/><rect x="42" y="40" width="40" height="4" rx="2" fill="var(--line2)"/><rect x="42" y="50" width="34" height="4" rx="2" fill="var(--line2)"/><rect x="42" y="60" width="40" height="4" rx="2" fill="var(--line2)"/><rect x="56" y="74" width="26" height="7" rx="3.5" fill="var(--mist)" stroke="var(--g)"/></svg>`;
IX.empty = (title, text, btn) => `<div class="empty">${IX.emptyArt()}<h3>${esc(title)}</h3><p>${esc(text)}</p>${btn || ''}</div>`;
IX.pill = s => `<span class="pill ${s}">${esc(IX.statusLabel(s))}</span>`;

/* ---------- Tick-to-select + bulk actions for any list (tables and product cards) ---------- */
IX.removeMany = (kind, ids, opt) => {
  const all = opt && opt.all; const set = new Set(ids); let gone = IX.S[kind].filter(x => set.has(x.id));
  if (kind === 'docs' && !all) { const n = gone.length; gone = gone.filter(d => !d.usedBuy && !(d.tradeIn && d.tradeIn.usedId)); if (gone.length < n) IX.toast('Bills With A Used Phone Must Be Deleted One By One.', 'err'); gone.forEach(IX.undoReturn); gone.forEach(IX.undoJob); }
  if (!gone.length) return []; for (const d of [...set]) if (!gone.some(x => x.id === d)) set.delete(d);
  if (IX.readOnly && IX.readOnly(kind)) return []; IX.S[kind] = IX.S[kind].filter(x => !set.has(x.id)); IX.bump(kind === 'products'); if (IX.toBin) IX.toBin(kind, gone);
  for (const o of gone) IX.Store.queue(kind, o, true); IX.Store.saveLocal(); IX.Store.emit(kind); return gone;
};
IX.selectable = (v, cfg) => {
  const host = $(cfg.root || '#lst', v); if (!host) return; const sel = new Set(); let bar = null;
  const label = n => `${n} ${n === 1 ? cfg.one : cfg.many}`;
  const ids = () => $$('tr[data-id],.pcard[data-id]', host).map(r => r.dataset.id);
  const allIds = () => cfg.allIds ? cfg.allIds() : ids();
  const paint = () => {
    for (const r of $$('tr[data-id],.pcard[data-id]', host)) { const on = sel.has(r.dataset.id); r.classList.toggle('picked', on); const cb = r.querySelector('.sel-cb input'); if (cb) cb.checked = on; }
    const all = $('.sel-all input', host); if (all) { const n = ids().length; all.checked = n > 0 && ids().every(i => sel.has(i)); all.indeterminate = sel.size > 0 && !all.checked; }
    if (!sel.size) { bar && bar.remove(); bar = null; return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'selbar'; document.body.appendChild(bar);
      bar.onclick = async e => { const b = e.target.closest('[data-sa]'); if (!b) return; const k = b.dataset.sa; const list = [...sel];
        if (k === 'clear') { sel.clear(); return paint(); }
        if (k === 'all') { allIds().forEach(i => sel.add(i)); return paint(); }
        if (k === 'del') {
          if (!(await IX.ownerOK('delete'))) return;
          if (!(await IX.confirm(`Delete ${label(list.length)}?`, 'They Will Be Removed From This Device And Your Cloud Backup. You Can Undo Right After.', 'Delete'))) return;
          const gone = IX.removeMany(cfg.kind, list); sel.clear(); paint(); undoToast(gone); return; }
        const ex = (cfg.extra || []).find(x => x.k === k); if (ex) { await ex.fn(list); sel.clear(); paint(); } }; }
    bar.innerHTML = `<b>${label(sel.size)} Selected</b><button class="btn sm" data-sa="all">Select All${cfg.allIds ? ' (' + allIds().length + ')' : ''}</button>${(cfg.extra || []).map(x => `<button class="btn sm" data-sa="${x.k}">${esc(x.l)}</button>`).join('')}<button class="btn sm danger" data-sa="del"><svg class="i"><use href="#i-trash"/></svg><span>Delete</span></button><button class="btn sm ghost" data-sa="clear" aria-label="Clear Selection"><svg class="i"><use href="#i-x"/></svg></button>`;
  };
  const undoToast = gone => {
    const box = $('#toasts'); box.innerHTML = ''; const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = `<span class="ti"><svg class="i"><use href="#i-trash"/></svg></span><div>${esc(label(gone.length))} Deleted</div><button class="btn sm" style="margin-left:8px;min-height:28px;background:transparent;color:#5fe3a8;border-color:rgba(255,255,255,.25);box-shadow:none">Undo</button>`;
    box.appendChild(el); clearTimeout(IX._tt);
    el.querySelector('button').onclick = () => { for (const o of gone) { delete o.deleted; IX.save(cfg.kind, o, true); if (cfg.kind === 'docs') IX.relinkJob(o); } IX.Store.emit(cfg.kind); el.remove(); IX.toast('Restored'); };
    IX._tt = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 220); }, 7000);
  };
  const inject = () => {
    const tbl = $('table', host);
    if (tbl && !$('.sel-all', tbl)) { const hr = $('thead tr', tbl); if (hr) { const th = document.createElement('th'); th.className = 'sel-all'; th.innerHTML = '<input type="checkbox" aria-label="Select All">'; hr.prepend(th); }
      for (const r of $$('tbody tr[data-id]', tbl)) { const td = document.createElement('td'); td.className = 'sel-cb'; td.dataset.l = 'Select'; td.innerHTML = '<input type="checkbox" aria-label="Select">'; r.prepend(td); } for (const r of $$('tfoot tr', tbl)) if (!r._sel && r.cells[0]) { r._sel = 1; r.cells[0].colSpan++; } }
    for (const c of $$('.pcard[data-id]', host)) if (!$('.sel-cb', c)) { const s = document.createElement('label'); s.className = 'sel-cb pc'; s.innerHTML = '<input type="checkbox" aria-label="Select">'; c.prepend(s); }
    for (const id of [...sel]) if (!IX.get(cfg.kind, id)) sel.delete(id);
    paint();
  };
  host.addEventListener('click', e => {
    const cb = e.target.closest('.sel-cb'); const all = e.target.closest('.sel-all');
    if (!cb && !all) return; e.stopPropagation();
    if (all) { const on = $('input', all).checked; (on ? allIds() : ids()).forEach(i => on ? sel.add(i) : sel.delete(i)); return paint(); }
    if (e.target.tagName !== 'INPUT') { e.preventDefault(); const inp = $('input', cb); inp.checked = !inp.checked; }
    const id = cb.closest('[data-id]').dataset.id; $('input', cb).checked ? sel.add(id) : sel.delete(id); paint();
  }, true);
  new MutationObserver(() => inject()).observe(host, { childList: true }); inject();
  const leave = () => { bar && bar.remove(); window.removeEventListener('hashchange', leave); }; window.addEventListener('hashchange', leave);
};
}
