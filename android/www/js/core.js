/* INVOXA core: state, persistence (local + cloud db), maths, formatting */
window.IX = window.IX || {};
{
const IX = window.IX;

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
const round = (v, d = 2) => { const f = 10 ** d; return Math.round((v + Number.EPSILON) * f) / f; };
const pad = (n, l = 2) => String(n).padStart(l, '0');
Object.assign(IX, { $, $$, esc, uid, clone, num, round, pad });

/* ---------- dates (local, never UTC) ---------- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const parseD = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const d = parseD(s) || new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => { const d = parseD(s) || new Date(); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
Object.assign(IX, { today, parseD, ymd, addDays, addMonths, daysBetween });

/* ---------- default state ---------- */
const DOC_TYPES = {
  invoice:  { label: 'Invoice',        plural: 'Invoices',        prefix: 'INV', sale: true,  stock: -1, pay: true,  title: 'INVOICE' },
  quote:    { label: 'Quotation',      plural: 'Quotations',      prefix: 'QT',  sale: true,  stock: 0,  pay: false, title: 'QUOTATION' },
  proforma: { label: 'Proforma',       plural: 'Proforma Invoices', prefix: 'PF', sale: true,  stock: 0,  pay: false, title: 'PROFORMA INVOICE' },
  receipt:  { label: 'Sales Receipt',  plural: 'Sales Receipts',  prefix: 'RC',  sale: true,  stock: -1, pay: true,  title: 'SALES RECEIPT' },
  credit:   { label: 'Credit Note',    plural: 'Credit Notes',    prefix: 'CN',  sale: true,  stock: 1,  pay: true,  title: 'CREDIT NOTE' },
  delivery: { label: 'Delivery Note',  plural: 'Delivery Notes',  prefix: 'DN',  sale: true,  stock: 0,  pay: false, title: 'DELIVERY NOTE' },
  po:       { label: 'Purchase Order', plural: 'Purchase Orders', prefix: 'PO',  sale: false, stock: 0,  pay: false, title: 'PURCHASE ORDER' },
  bill:     { label: 'Purchase Bill',  plural: 'Purchase Bills',  prefix: 'BL',  sale: false, stock: 1,  pay: true,  title: 'PURCHASE BILL' },
  preturn:  { label: 'Purchase Return',plural: 'Purchase Returns',prefix: 'PR',  sale: false, stock: -1, pay: true,  title: 'PURCHASE RETURN' }
};
IX.DOC_TYPES = DOC_TYPES;

const CURRENCIES = [
  ['PKR','Pakistani Rupee','Rs'],['USD','US Dollar','$'],['EUR','Euro','€'],['GBP','British Pound','£'],['AED','UAE Dirham','AED'],
  ['SAR','Saudi Riyal','SAR'],['INR','Indian Rupee','₹'],['BDT','Bangladeshi Taka','৳'],['CAD','Canadian Dollar','C$'],['AUD','Australian Dollar','A$'],
  ['QAR','Qatari Riyal','QAR'],['KWD','Kuwaiti Dinar','KD'],['OMR','Omani Rial','OMR'],['TRY','Turkish Lira','₺'],['MYR','Malaysian Ringgit','RM'],
  ['CNY','Chinese Yuan','¥'],['JPY','Japanese Yen','¥'],['ZAR','South African Rand','R'],['NGN','Nigerian Naira','₦'],['EGP','Egyptian Pound','E£'],['USDT','Tether (USDT)','USDT']
];
IX.CURRENCIES = CURRENCIES;

function defaultSettings() {
  const docs = {};
  for (const [k, t] of Object.entries(DOC_TYPES)) docs[k] = { prefix: t.prefix, next: 1, title: t.title, top: '', bottom: '' };
  return {
    v: 1,
    company: { name: 'Your Company Name', tagline: '', address: '', city: '', country: 'Pakistan', phone: '', email: '', website: '', taxNo: '', regNo: '', logo: '', signature: '' },
    currency: 'PKR', symbol: 'Rs', symbolPos: 'before', decimals: 2, wordsSystem: 'auto',
    dateFormat: 'DD MMM YYYY', hijri: false,
    taxes: [{ id: 't0', name: 'No Tax', rate: 0 }, { id: 't1', name: 'GST', rate: 17 }, { id: 't2', name: 'Sales Tax', rate: 18 }, { id: 't3', name: 'VAT', rate: 5 }],
    defaultTax: 't0', taxInclusive: false, taxLabel: 'Tax',
    numbering: '{P}-{YYYY}-{N4}', docs,
    termsDays: 14, defaultNotes: 'Thank you for your business!', defaultTerms: 'Payment is due within 14 days. Please include the invoice number with your payment.',
    template: 'aurora', accent: '#00a862', font: 'Inter', paper: 'A4',
    show: { logo: true, words: true, qr: true, signature: true, bank: true, sku: false, discountCol: true, taxCol: true, unitCol: true, qtyCol: true, paidStamp: true, hsn: false },
    bank: { name: '', title: '', account: '', iban: '', swift: '', note: '' },
    thermal: { width: 80, customWidth: 72, margin: 3, font: 12, logo: true, autoPrint: true, cutLines: 3, header: '', footer: 'Thank You! Please Visit Again.', barcode: true, copies: 1 },
    fees: [{ name: 'Delivery Charges', amount: 200, type: 'flat' }, { name: 'Service Charges', amount: 5, type: 'pct' }, { name: 'Packing', amount: 100, type: 'flat' }, { name: 'Card Fee', amount: 2, type: 'pct' }],
    units: ['Pcs', 'Box', 'Kg', 'g', 'Ltr', 'm', 'ft', 'Hour', 'Day', 'Service', 'Dozen', 'Pack'],
    categories: ['General', 'Electronics', 'Services', 'Clothing', 'Food', 'Hardware', 'Software'],
    expenseCats: ['Rent', 'Salaries', 'Utilities', 'Internet', 'Transport', 'Marketing', 'Office Supplies', 'Maintenance', 'Taxes', 'Other'],
    payMethods: ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'JazzCash', 'Easypaisa', 'PayPal', 'Online', 'USDT'],
    salespeople: [],
    lowStock: 5, expiryWarnDays: 30, checkDays: 3, allowNegativeStock: true,
    auto: { overdueReminders: true, recurring: true, stock: true, lastPrice: true, printAfterSave: false, markSentOnPrint: true, receiptAutoPaid: true, roundTotal: false },
    printers: { a4: '', thermal: '', silentThermal: true, silentA4: false, defaultKind: '' },
    features: {}, sendErrors: true, ownerPin: '',
    sound: false, pinHash: '', sample: false, onboarded: false
  };
}
IX.defaultSettings = defaultSettings;

IX.S = { settings: defaultSettings(), docs: [], customers: [], suppliers: [], products: [], expenses: [], investors: [] };
const KINDS = ['docs', 'customers', 'suppliers', 'products', 'expenses', 'investors', 'jobs', 'cheques', 'loads', 'closings', 'staff', 'hr', 'branches', 'transfers', 'bundles', 'used', 'ratelog',
  /* 1.8 */ 'held', 'orders', 'measures', 'appts', 'vehicles', 'members', 'projects', 'times', 'builds', 'supclaims', 'rolls', 'tables', 'trash', 'trail', 'books'];
for (const k of KINDS) IX.S[k] = IX.S[k] || [];
IX.KINDS = KINDS; IX.DATA_KINDS = KINDS.filter(k => k !== 'books' && k !== 'trail');

/* ---------- persistence ---------- */
const LS_KEY = 'invoxa.v1';
/* one account can keep more than one business: each has its own data file, 'main' is the first one */
IX.demo = !!(window.INVOXA_BUILD && window.INVOXA_BUILD.platform === 'web' && /[?&]demo=1/.test(location.search));
IX.book = 'main'; if (!IX.demo) try { IX.book = localStorage.getItem('invoxa.book') || 'main'; } catch (e) {}
IX.lsKey = (b = IX.book) => b === 'main' ? LS_KEY : `${LS_KEY}~${b}`;
const Store = IX.Store = {
  db: null, uid: null, cloud: false, pending: new Map(), timer: null, busy: false, listeners: new Set(),
  onChange(fn) { this.listeners.add(fn); },
  emit(what) { for (const fn of this.listeners) try { fn(what); } catch (e) { console.error(e); } },
  loadLocal() {
    if (IX.demo) return false;
    try {
      let raw = localStorage.getItem(IX.lsKey());
      if (!raw) return false;
      const d = JSON.parse(raw);
      IX.S.settings = deepMerge(defaultSettings(), d.settings || {});
      for (const k of KINDS) IX.S[k] = Array.isArray(d[k]) ? d[k] : [];
      return true;
    } catch (e) { return false; }
  },
  saveLocal() {
    clearTimeout(this._lt);
    this._lt = setTimeout(() => this.writeLocal(), 700);
  },
  writeLocal() {
    if (IX.demo) return;
    clearTimeout(this._lt); this._lt = 0;
    try { localStorage.setItem(IX.lsKey(), JSON.stringify(IX.S)); } catch (e) { if (!this._full) { this._full = true; IX.toast && IX.toast(IX.Account && IX.Account.enabled ? 'Could Not Save To Disk, This Browser Is Full. Your Data Is Still Saved In Your INVOXA Account.' : 'Could Not Save To Disk, This Browser Is Full.', 'err'); } }
  },
  key(kind, id) { return `${kind}_${id}`.replace(/[^A-Za-z0-9_\-.~:@+]/g, '_'); },
  col() { return this.db.collection('data/users/' + this.uid); },
  queue(kind, obj, del = false) {
    if (!this.cloud) return;
    this.pending.set(this.key(kind, obj.id), { kind, obj: del ? null : obj });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 700);
    IX.setSync && IX.setSync('busy');
  },
  async flush() {
    if (!this.cloud || this.busy) return;
    this.busy = true;
    const items = [...this.pending.entries()]; this.pending.clear();
    for (const [k, it] of items) {
      try {
        const ref = this.col().doc(k);
        if (!it.obj) await ref.delete();
        else await ref.set({ kind: it.kind, u: it.obj.updatedAt || Date.now(), v: it.obj });
      } catch (e) {
        if (e && e.code === 'unavailable') { this.pending.set(k, it); }
        else if (e && e.code === 'quota_exceeded') { IX.toast && IX.toast('Cloud Storage Is Full — Data Is Still Saved On This Device.', 'err'); }
        else console.warn('db write', e);
      }
    }
    this.busy = false;
    if (this.pending.size) { setTimeout(() => this.flush(), 2000 + Math.random() * 1500); }
    IX.setSync && IX.setSync(this.cloud ? 'cloud' : 'local');
  },
  /* connect to the artifact db (per-user private subtree) */
  async connect() {
    try {
      if (!window.claude || !window.claude.use) return false;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return false;
      const id = await user.id();
      if (!id) return false;
      this.db = db; this.uid = id;
      const snap = await Promise.race([this.col().get(), new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 12000))]);
      this.cloud = true;
      const remote = { settings: null };
      for (const k of KINDS) remote[k] = new Map();
      for (const d of snap.docs) {
        const b = d.data(); if (!b || !b.v) continue;
        if (b.kind === 'settings') remote.settings = b.v;
        else if (remote[b.kind]) remote[b.kind].set(b.v.id, b.v);
      }
      const hasRemote = remote.settings || KINDS.some(k => remote[k].size);
      // merge: newest updatedAt wins, local-only items get pushed
      if (remote.settings) {
        if ((remote.settings.updatedAt || 0) >= (IX.S.settings.updatedAt || 0)) IX.S.settings = deepMerge(defaultSettings(), remote.settings);
        else this.queue('settings', { ...IX.S.settings, id: 'main' });
      } else if (IX.S.settings.onboarded || hasLocalData()) this.queue('settings', { ...IX.S.settings, id: 'main' });
      for (const k of KINDS) {
        const loc = new Map(IX.S[k].map(x => [x.id, x]));
        for (const [id, r] of remote[k]) { const l = loc.get(id); if (!l || (r.updatedAt || 0) >= (l.updatedAt || 0)) loc.set(id, r); }
        for (const [id, l] of loc) { const r = remote[k].get(id); if (!r || (l.updatedAt || 0) > (r.updatedAt || 0)) this.queue(k, l); }
        IX.S[k] = [...loc.values()];
      }
      IX.bump(); this.saveLocal();
      return { hasRemote };
    } catch (e) {
      console.warn('cloud connect failed', e);
      this.cloud = false;
      return false;
    }
  }
};
/* closing the tab or leaving the app right after a bill must not lose it */
for (const ev of ['pagehide', 'visibilitychange']) addEventListener(ev, () => { if (Store._lt && !window.native && (ev === 'pagehide' || document.hidden)) Store.writeLocal(); }, true);
function hasLocalData() { return KINDS.some(k => IX.S[k].length); }
IX.hasLocalData = hasLocalData;
const _libs = {};
IX.need = (...names) => Promise.all(names.map(n => _libs[n] || (_libs[n] = new Promise((res, rej) => {
  const ok = { three: () => window.THREE, h2c: () => window.html2canvas, pdf: () => window.jspdf }[n];
  if (ok && ok()) return res();
  const sc = document.createElement('script'); sc.src = (window.IX_LIBS || {})[n]; sc.async = true;
  sc.onload = () => res(); sc.onerror = () => { delete _libs[n]; rej(new Error('Could Not Load ' + n)); };
  document.head.appendChild(sc);
}))));
IX.resetLocalData = () => { IX.bump(); for (const k of KINDS) IX.S[k] = []; IX.S.settings = defaultSettings(); try { for (const k of Object.keys(localStorage)) if (k.startsWith(LS_KEY + '~')) localStorage.removeItem(k); localStorage.removeItem('invoxa.book'); } catch (e) {} IX.book = 'main'; if (window.native && window.native.clearBooks) window.native.clearBooks(); Store.saveLocal(); IX.Photos && IX.Photos.clear(); };
function deepMerge(a, b) {
  if (Array.isArray(b)) return b.slice();
  if (b && typeof b === 'object') { const o = { ...a }; for (const k of Object.keys(b)) o[k] = (a && typeof a[k] === 'object' && !Array.isArray(a[k]) && a[k]) ? deepMerge(a[k], b[k]) : b[k]; return o; }
  return b === undefined ? a : b;
}
IX.deepMerge = deepMerge;

/* data version: every change bumps it, so heavy maths can be cached between changes */
IX.ver = 1; IX.cver = 1; /* ver: any data change · cver: only changes that alter document maths (settings, product costs) */
IX.bump = (heavy = true) => { IX.ver++; if (heavy) IX.cver++; };
const _idx = {};
IX.index = kind => { const c = _idx[kind]; if (c && c.v === IX.ver && c.n === IX.S[kind].length) return c.m; const m = new Map(IX.S[kind].map(x => [x.id, x])); _idx[kind] = { v: IX.ver, n: IX.S[kind].length, m }; return m; };
IX.memo = (key, fn) => { const c = _idx['@' + key]; if (c && c.v === IX.ver) return c.m; const m = fn(); _idx['@' + key] = { v: IX.ver, m }; return m; };
/* CRUD */
IX.save = (kind, obj, quiet) => {
  if (IX.readOnly && IX.readOnly(kind)) return obj;
  const was = kind !== 'settings' && obj.id ? IX.get(kind, obj.id) : null; IX.beforeSave && IX.beforeSave(kind, obj, was);
  obj.updatedAt = Date.now();
  if (kind === 'settings') { IX.bump(true); IX.S.settings = obj; Store.queue('settings', { ...obj, id: 'main' }); }
  else {
    if (!obj.id) obj.id = uid(kind[0]);
    const fresh = !obj.createdAt; if (fresh) obj.createdAt = Date.now();
    IX.stampNew && IX.stampNew(kind, obj); IX.logSave && IX.logSave(kind, obj, was, fresh);
    /* remember the categories an item had when it was sold, so later category changes never rewrite past investor earnings */
    if (kind === 'docs' && DOC_TYPES[obj.type]?.sale) for (const it of obj.items || []) if (it.pid && (!it.pcs || it.pcs.p !== it.pid)) { const p = IX.get('products', it.pid); if (p && IX.pcats) it.pcs = { p: it.pid, c: IX.pcats(p).slice() }; }
    const arr = IX.S[kind]; const i = arr.findIndex(x => x.id === obj.id);
    IX.bump(kind === 'products' && i >= 0 && num(arr[i].cost) !== num(obj.cost));
    if (i >= 0) arr[i] = obj; else arr.push(obj);
    Store.queue(kind, obj);
  }
  Store.saveLocal();
  if (!quiet) Store.emit(kind);
  return obj;
};
IX.remove = (kind, id, forGood) => {
  if (IX.readOnly && IX.readOnly(kind)) return;
  const arr = IX.S[kind]; const i = arr.findIndex(x => x.id === id);
  if (i < 0) return;
  const [o] = arr.splice(i, 1); IX.bump(kind === 'products'); if (!forGood && IX.toBin) IX.toBin(kind, [o]);
  Store.queue(kind, o, true); Store.saveLocal(); Store.emit(kind);
};
/* save many records in ONE pass (imports, bulk add): one index, one disk write, one redraw */
IX.saveMany = (kind, objs) => {
  if (IX.readOnly && IX.readOnly(kind)) return objs;
  const arr = IX.S[kind]; const at = new Map(arr.map((x, i) => [x.id, i])); const now = Date.now(); let costs = false;
  for (const obj of objs) {
    obj.updatedAt = now; if (!obj.id) obj.id = uid(kind[0]) + Math.random().toString(36).slice(2, 5); if (!obj.createdAt) { obj.createdAt = now; if (kind === 'products' && !obj.by && IX.me) obj.by = IX.me.name; }
    const i = at.get(obj.id);
    if (i !== undefined) { if (kind === 'products' && num(arr[i].cost) !== num(obj.cost)) costs = true; arr[i] = obj; } else { at.set(obj.id, arr.length); arr.push(obj); }
    Store.queue(kind, obj);
  }
  IX.bump(costs); Store.saveLocal(); Store.emit(kind); return objs;
};
IX.saveSettings = (patch) => { const s = deepMerge(IX.S.settings, patch || {}); IX.save('settings', s); };
IX.get = (kind, id) => id ? IX.index(kind).get(id) : undefined;

/* ---------- money & numbers ---------- */
IX.cur = () => IX.S.settings;
IX.fmtN = (v, d) => { const s = IX.S.settings; const dd = d ?? s.decimals; return (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: dd, maximumFractionDigits: dd }); };
IX.money = (v, opt = {}) => {
  const s = IX.S.settings; const sym = opt.sym ?? s.symbol ?? s.currency; const n = Number(v) || 0;
  const body = IX.fmtN(Math.abs(n), opt.d);
  const str = s.symbolPos === 'after' ? `${body} ${sym}` : `${sym} ${body}`;
  return (n < 0 ? '-' : '') + str;
};
IX.short = v => { const n = Math.abs(v); const sg = v < 0 ? '-' : ''; const s = IX.S.settings.symbol;
  if (n >= 1e7 && s === 'Rs') return `${sg}${s} ${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5 && s === 'Rs') return `${sg}${s} ${(n / 1e5).toFixed(2)} Lac`;
  if (n >= 1e6) return `${sg}${s} ${(n / 1e6).toFixed(2)}M`; if (n >= 1e4) return `${sg}${s} ${(n / 1e3).toFixed(1)}K`; return IX.money(v, { d: 0 }); };

const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
IX.MON = MON;
IX.fmtD = (s, fmt) => {
  if (!s) return ''; const d = parseD(s); if (!d) return '';
  const f = fmt || IX.S.settings.dateFormat;
  let out = f.replace('YYYY', d.getFullYear()).replace('MMM', MON[d.getMonth()]).replace('MM', pad(d.getMonth() + 1)).replace('DD', pad(d.getDate()));
  if (IX.S.settings.hijri && !fmt) { try { out += ' · ' + new Intl.DateTimeFormat('en-u-ca-islamic', { day: 'numeric', month: 'short', year: 'numeric' }).format(d); } catch (e) {} }
  return out;
};

/* amount in words */
const ONES = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function w99(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); }
function w999(n) { const h = Math.floor(n / 100), r = n % 100; return (h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? w99(r) : ''); }
function intl(n) { if (n === 0) return 'Zero'; const sc = ['', ' Thousand', ' Million', ' Billion', ' Trillion']; let out = [], i = 0; while (n > 0) { const c = n % 1000; if (c) out.unshift(w999(c) + sc[i]); n = Math.floor(n / 1000); i++; } return out.join(' '); }
function south(n) { if (n === 0) return 'Zero'; const parts = []; const cr = Math.floor(n / 1e7); n %= 1e7; const la = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (cr) parts.push((cr > 999 ? south(cr) : w999(cr)) + ' Crore'); if (la) parts.push(w99(la) + ' Lakh'); if (th) parts.push(w99(th) + ' Thousand'); if (n) parts.push(w999(n)); return parts.join(' '); }
const CUR_WORDS = { PKR: ['Rupees', 'Paisa'], INR: ['Rupees', 'Paise'], USD: ['Dollars', 'Cents'], EUR: ['Euros', 'Cents'], GBP: ['Pounds', 'Pence'], AED: ['Dirhams', 'Fils'], SAR: ['Riyals', 'Halalas'], BDT: ['Taka', 'Poisha'], CAD: ['Dollars', 'Cents'], AUD: ['Dollars', 'Cents'], QAR: ['Riyals', 'Dirhams'], KWD: ['Dinars', 'Fils'], OMR: ['Rials', 'Baisa'], TRY: ['Lira', 'Kurus'], MYR: ['Ringgit', 'Sen'], CNY: ['Yuan', 'Fen'], JPY: ['Yen', ''], ZAR: ['Rand', 'Cents'], NGN: ['Naira', 'Kobo'], EGP: ['Pounds', 'Piastres'], USDT: ['USDT', 'Cents'] };
IX.words = (v) => {
  const s = IX.S.settings; const n = Math.abs(round(v, 2)); const ip = Math.floor(n); const fp = Math.round((n - ip) * 100);
  const sys = s.wordsSystem === 'auto' ? (['PKR', 'INR', 'BDT'].includes(s.currency) ? 'south' : 'intl') : s.wordsSystem;
  const f = sys === 'south' ? south : intl; const [maj, min] = CUR_WORDS[s.currency] || [s.currency, 'Cents'];
  return `${f(ip)} ${maj}${fp && min ? ' And ' + w99(fp) + ' ' + min : ''} Only`;
};

/* ---------- document maths ---------- */
IX.taxRate = id => { const t = IX.S.settings.taxes.find(x => x.id === id); return t ? num(t.rate) : num(id); };
const _calc = new WeakMap(); const _live = new WeakSet();
IX.liveDoc = d => { _live.add(d); return d; };
IX.calc = (doc) => {
  if (!_live.has(doc)) { const c = _calc.get(doc); if (c && c.v === IX.cver && c.u === doc.updatedAt && c.n === (doc.items || []).length && c.p === (doc.payments || []).length) return c.r;
    const r = calcRaw(doc); _calc.set(doc, { v: IX.cver, u: doc.updatedAt, n: (doc.items || []).length, p: (doc.payments || []).length, r }); return r; }
  return calcRaw(doc);
};
function calcRaw(doc) {
  const s = IX.S.settings; const incl = doc.taxInclusive ?? s.taxInclusive;
  let gross = 0, lineDisc = 0, lines = [];
  for (const it of doc.items || []) {
    const q = num(it.qty), p = num(it.price); const g = q * p;
    const d = it.discType === 'flat' ? num(it.disc) : g * num(it.disc) / 100;
    lines.push({ g, d, net: g - d, rate: IX.taxRate(it.tax) });
    gross += g; lineDisc += d;
  }
  const afterLine = gross - lineDisc;
  const docDisc = doc.discType === 'flat' ? num(doc.discount) : afterLine * num(doc.discount) / 100;
  const ratio = afterLine ? (afterLine - docDisc) / afterLine : 1;
  let tax = 0, taxable = 0; const taxBy = {};
  lines.forEach((l, i) => {
    const base = l.net * ratio; let t;
    if (incl) { t = base - base / (1 + l.rate / 100); taxable += base - t; } else { t = base * l.rate / 100; taxable += base; }
    tax += t; const it = doc.items[i]; const tn = (s.taxes.find(x => x.id === it.tax) || {}).name || 'Tax';
    if (l.rate) { const key = `${tn} ${l.rate}%`; taxBy[key] = (taxBy[key] || 0) + t; }
    l.total = incl ? base : base + t; l.tax = t;
  });
  const subtotal = afterLine - docDisc;
  let fees = 0; const feeRows = [];
  for (const f of doc.fees || []) { const a = f.type === 'pct' ? (incl ? subtotal : subtotal + tax) * num(f.amount) / 100 : num(f.amount); fees += a; feeRows.push({ name: f.name, amount: a }); }
  const ship = num(doc.shipping);
  let total = (incl ? subtotal : subtotal + tax) + fees + ship;
  let roundOff = 0;
  if (doc.roundTotal ?? s.auto.roundTotal) { const r = Math.round(total); roundOff = r - total; total = r; }
  total = round(total, 4);
  const paid = (doc.payments || []).reduce((a, p) => a + num(p.amount), 0);
  const cost = (doc.items || []).reduce((a, it) => { const p = it.pid && IX.get('products', it.pid); return a + num(it.qty) * num(it.cost ?? (p ? num(p.cost) * (num(it.per) || 1) : 0)); }, 0);
  return { gross, lineDisc, docDisc, discount: lineDisc + docDisc, subtotal, taxable, tax, taxBy, fees, feeRows, ship, roundOff, total, paid, due: round(total - paid, 4), lines, cost, profit: (incl ? taxable : subtotal) - cost };
}

IX.status = (doc) => {
  const t = DOC_TYPES[doc.type] || {}; const c = IX.calc(doc);
  if (doc.void) return 'void';
  if (doc.type === 'quote' || doc.type === 'proforma') return doc.converted ? 'converted' : (doc.status || 'open');
  if (doc.type === 'po') return doc.converted ? 'received' : (doc.status || 'open');
  if (doc.type === 'delivery') return doc.status || 'sent';
  if (!t.pay) return doc.status || 'open';
  if (doc.status === 'draft') return 'draft';
  if (c.total > 0 && c.due <= 0.004) return 'paid';
  if (c.total <= 0) return 'paid';
  if (doc.plan ? IX.lateOf(doc) : doc.due && doc.due < today() && c.due > 0) return 'overdue';
  if (c.paid > 0) return 'partial';
  return 'sent';
};
IX.statusLabel = s => ({ paid: 'Paid', overdue: 'Overdue', partial: 'Partially Paid', sent: 'Unpaid', draft: 'Draft', open: 'Open', accepted: 'Accepted', declined: 'Declined', converted: 'Converted', received: 'Received', void: 'Void' }[s] || s);

/* numbering */
IX.nextNumber = (type, peek = true) => {
  const s = IX.S.settings; const cfg = s.docs[type]; const d = new Date();
  const fmt = s.numbering || '{P}-{N4}';
  const make = n => fmt.replace('{P}', cfg.prefix).replace('{YYYY}', d.getFullYear()).replace('{YY}', String(d.getFullYear()).slice(2)).replace('{MM}', pad(d.getMonth() + 1)).replace('{DD}', pad(d.getDate()))
    .replace(/\{N(\d)?\}/, (_, l) => pad(n, +(l || 1)));
  let n = cfg.next || 1; let out = make(n);
  const used = new Set(IX.S.docs.filter(x => x.type === type).map(x => x.number));
  while (used.has(out)) { n++; out = make(n); }
  if (!peek) { s.docs[type].next = n + 1; IX.save('settings', s, true); }
  return out;
};

/* stock (computed from documents, never drifts) */
/* with branches on, every page shows the stock of the branch this device works in; '' = all branches together */
IX.stockMap = () => IX.stockOf(IX.branchOn && IX.branchOn() ? IX.branch() : '');
IX.stockOf = b => IX.memo('stock' + b, () => stockRaw(b));
const inB = (x, b) => !b || (x || 'main') === b;
IX.openingOf = (p, b) => { const o = p.openingB || {}; return !b ? num(p.opening) + Object.values(o).reduce((a, n) => a + num(n), 0) : b === 'main' ? num(p.opening) : num(o[b]); };
IX.addOpening = (p, n) => { const b = IX.branchOn && IX.branchOn() ? IX.branch() || 'main' : 'main'; if (b === 'main') p.opening = num(p.opening) + n; else p.openingB = { ...(p.openingB || {}), [b]: num((p.openingB || {})[b]) + n }; return p; };
function stockRaw(b) {
  const m = new Map(IX.S.products.map(p => [p.id, IX.openingOf(p, b)]));
  for (const d of IX.S.docs) {
    const t = DOC_TYPES[d.type]; if (!t || !t.stock || d.void || d.status === 'draft' || !inB(d.branch, b)) continue;
    for (const it of d.items || []) if (it.pid && !(it.damaged && d.type === 'credit')) IX.eachStock(it, (pid, q) => { if (m.has(pid)) m.set(pid, m.get(pid) + t.stock * q); });
    /* warranty replacement: a new piece went out, the faulty one is back for sale only when it is not damaged */
    for (const c of d.claims || []) if (c.kind === 'replace' && c.damaged && m.has(c.pid)) m.set(c.pid, m.get(c.pid) - num(c.qty));
  }
  if (b) for (const t of IX.S.transfers) for (const it of t.items || []) if (m.has(it.pid)) { if (t.from === b) m.set(it.pid, m.get(it.pid) - num(it.qty)); if (t.to === b) m.set(it.pid, m.get(it.pid) + num(it.qty)); }
  /* parts put into a repair leave the shelf when they are fitted; the bill made at delivery takes over from there */
  for (const j of IX.S.jobs) if (!j.docId && j.status !== 'cancelled' && inB(j.branch, b)) for (const it of j.parts || []) if (m.has(it.pid)) m.set(it.pid, m.get(it.pid) - num(it.qty));
  const add = (pid, q) => { if (m.has(pid)) m.set(pid, m.get(pid) + q); };
  /* rolls of cloth or wire, things made in the shop, and faulty pieces sent to a supplier */
  for (const r of IX.S.rolls) if (r.add && inB(r.branch, b)) add(r.pid, num(r.length));
  for (const x of IX.S.builds) if (inB(x.branch, b)) { add(x.pid, num(x.qty)); for (const p of x.parts || []) add(p.pid, -num(p.qty)); }
  for (const c of IX.S.supclaims) if (inB(c.branch, b)) { const back = c.status === 'back' || c.status === 'replaced'; if (c.from === 'stock') add(c.pid, back ? 0 : -num(c.qty)); else if (back) add(c.pid, num(c.qty)); }
  /* a dish with a recipe has no shelf of its own: it can be made as often as its ingredients allow */
  for (const p of IX.S.products) if (p.recipe && p.recipe.length) { let n = Infinity; for (const r of p.recipe) if (num(r.qty) > 0 && m.has(r.pid)) n = Math.min(n, Math.floor(m.get(r.pid) / num(r.qty) + 1e-6)); m.set(p.id, n === Infinity ? 0 : n); }
  return m;
}
/* how many base units a bill line really is (2 cartons of 24 = 48), and what leaves the shelf for it */
IX.sq = it => num(it.qty) * (num(it.per) || 1);
IX.eachStock = (it, fn) => { const q = IX.sq(it); const rc = it.rc; if (rc && rc.length) { for (const [pid, n] of rc) fn(pid, q * num(n)); } else fn(it.pid, q); };
IX.stockNeed = items => { const m = new Map(); for (const it of items || []) if (it.pid) { const p = IX.get('products', it.pid); const x = it.rc || !p || !p.recipe || !p.recipe.length ? it : { ...it, rc: p.recipe.map(r => [r.pid, num(r.qty)]) }; IX.eachStock(x, (pid, q) => m.set(pid, (m.get(pid) || 0) + q)); } return m; };
/* damaged pieces that came back and are not for sale */
IX.damagedMap = () => IX.memo('damaged', () => { const m = new Map(); const add = (id, q) => m.set(id, (m.get(id) || 0) + num(q));
  for (const d of IX.S.docs) { if (d.void || d.status === 'draft') continue; if (d.type === 'credit') for (const it of d.items || []) if (it.pid && it.damaged) add(it.pid, it.qty); for (const c of d.claims || []) if (c.kind === 'replace' && c.damaged && c.pid) add(c.pid, c.qty); }
  for (const c of IX.S.supclaims) if (c.from === 'damaged' && c.pid) add(c.pid, -num(c.qty));
  return m; });
IX.party = (doc) => (DOC_TYPES[doc.type]?.sale ? IX.get('customers', doc.partyId) : IX.get('suppliers', doc.partyId)) || doc.partySnap || { name: DOC_TYPES[doc.type]?.sale ? 'Walk-In Customer' : 'No Supplier' };

/* ---------- sound fx (Web Audio, tiny synth) ---------- */
let actx = null;
IX.sfx = (kind = 'tap') => {
  if (!IX.S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime; const o = actx.createOscillator(); const g = actx.createGain();
    const map = { tap: [660, 880, .05, .05], ok: [523, 1046, .12, .09], pop: [400, 900, .08, .07], err: [220, 140, .18, .08], cash: [880, 1760, .25, .1], whoosh: [200, 600, .2, .05] };
    const [f1, f2, dur, vol] = map[kind] || map.tap;
    o.type = kind === 'err' ? 'sawtooth' : 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .08);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + .1);
    if (kind === 'cash') setTimeout(() => IX.sfx('ok'), 120);
  } catch (e) {}
};

/* ---------- file save (downloads capability → anchor fallback) ---------- */
IX.saveFile = async (filename, data, mime = 'application/octet-stream') => {
  try {
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) {
      await dl.save({ filename, data });
      IX.toast(`Saved ${filename}`); return true;
    }
  } catch (e) {
    if (e && e.code === 'declined') { IX.toast('Download Cancelled.', 'err'); return false; }
    if (e && e.code === 'rate_limited') { IX.toast('Please Wait A Moment And Try Again.', 'err'); return false; }
    if (e && e.code && !['unavailable', 'not_granted', 'capability_disabled', 'capability_removed', 'host_unavailable'].includes(e.code)) { IX.toast('Could Not Save: ' + (e.message || e.code), 'err'); return false; }
  }
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    IX.toast(`Downloading ${filename}`); return true;
  } catch (e) { IX.toast('Downloads Are Not Available In This View.', 'err'); return false; }
};

/* CSV */
IX.toCSV = (rows) => rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\r\n');
IX.parseCSV = (text) => {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
};

/* image → compressed data URL (keeps cloud docs small) */
IX.imgToData = (file, max = 360, type = 'image/png', q = .9) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => { const im = new Image(); im.onload = () => {
    const sc = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas');
    c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    res(c.toDataURL(type, q)); }; im.onerror = rej; im.src = r.result; };
  r.onerror = rej; r.readAsDataURL(file);
});

IX.sha = async (s) => { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('invoxa:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'p' + s; } };
}
