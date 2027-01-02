/* INVOXA settings, backup, sample data */
{
const IX = window.IX; const { $, $$, esc, num } = IX;
const TABS = [['company', 'Company & Logo'], ['business', 'My Business And Menu'], ['docs', 'Invoice & Numbering'], ['design', 'Templates & Branding'], ['thermal', 'Thermal Printer'], ['tax', 'Taxes'], ['money', 'Currency & Format'], ['pay', 'Payments & Bank'], ['features', 'Features On / Off'], ['fbr', 'FBR Digital Invoice'], ['auto', 'Automation'], ['lists', 'Lists'], ['security', 'Security (PIN)'], ['data', 'Backup & Data'], ['about', 'About']];
let tab = 'company';
IX.SETTINGS_TABS = TABS;
IX.openSettingsTab = k => { tab = k; if (IX.current() === 'settings') IX.render(); };

IX.route('settings', v => {
  v.innerHTML = `<div class="page-h"><div><h1>Settings</h1><p>Everything Saves Automatically The Moment You Change It.</p></div></div>
  <div class="set-layout"><div class="set-nav" id="sn">${TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="sb"></div></div>`;
  $('#sn', v).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; $$('#sn button', v).forEach(x => x.classList.toggle('on', x === b)); draw(); IX.sfx('tap'); };
  const draw = () => { const sb = $('#sb', v); sb.innerHTML = ''; sb.classList.remove('view-in'); void sb.offsetWidth; sb.classList.add('view-in'); (PANES[tab] || PANES.company)(sb); };
  draw();
});

/* bind inputs with data-s="path.to.key" to settings */
function bind(root, after) {
  const s = IX.S.settings;
  const get = p => p.split('.').reduce((o, k) => o?.[k], s);
  const set = (p, val) => { const ks = p.split('.'); let o = s; for (const k of ks.slice(0, -1)) o = o[k] = o[k] || {}; o[ks.at(-1)] = val; };
  $$('[data-s]', root).forEach(el => {
    const p = el.dataset.s; const val = get(p);
    if (el.type === 'checkbox') el.checked = !!val; else if (val !== undefined) el.value = val;
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
      let nv = el.type === 'checkbox' ? el.checked : el.type === 'number' ? num(el.value) : el.value;
      if (el.dataset.raw === 'num') nv = el.value === 'custom' ? 'custom' : num(el.value);
      set(p, nv); clearTimeout(bind.t); bind.t = setTimeout(() => { IX.save('settings', s, true); IX.flash(); }, 300); after && after(p, nv);
    });
  });
}
IX.flash = () => { const el = $('#sync'); if (!el) return; el.classList.add('busy'); setTimeout(() => el.classList.remove('busy'), 600); };
const card = (title, body, sub = '') => `<div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>${title}</h3>${sub ? `<div class="dim" style="font-size:13px;margin-top:4px">${sub}</div>` : ''}</div></div>${body}</div>`;
const inp = (path, label, type = 'text', extra = '') => `<div class="f"><label>${label}</label><input class="in" data-s="${path}" type="${type}" ${type === 'number' ? 'step="any"' : ''} ${extra}></div>`;
const sw = (path, label) => `<label class="switch"><input type="checkbox" data-s="${path}">${label}</label>`;

const PANES = {
  business(el) { IX.SETTINGS_BIZ(el); },
  fbr(el) { IX.SETTINGS_FBR(el); },
  company(el) {
    const s = IX.S.settings;
    el.innerHTML = card('Business Details', `<div class="grid" style="grid-template-columns:170px minmax(0,1fr);gap:18px" id="cg">
      <div><div class="img-box"><label class="logo-drop" id="lg">${s.company.logo ? `<img src="${s.company.logo}" alt="Logo">` : 'Click To Upload<br>Your Logo'}<input type="file" accept="image/*" hidden></label>${s.company.logo ? '<button class="img-x" id="rmlgX" title="Remove Logo" aria-label="Remove Logo"><svg class="i"><use href="#i-x"/></svg></button>' : ''}</div>
        ${s.company.logo ? '<div class="row img-acts"><button class="btn sm" id="chlg"><span>Change</span></button><button class="btn sm danger" id="rmlg"><svg class="i"><use href="#i-trash"/></svg><span>Remove Logo</span></button></div>' : ''}
        <div style="margin-top:14px"><div class="img-box"><label class="logo-drop" id="sg" style="height:80px">${s.company.signature ? `<img src="${s.company.signature}" alt="Signature">` : 'Upload Signature<br>Or Stamp'}<input type="file" accept="image/*" hidden></label>${s.company.signature ? '<button class="img-x" id="rmsgX" title="Remove Signature" aria-label="Remove Signature"><svg class="i"><use href="#i-x"/></svg></button>' : ''}</div>
        ${s.company.signature ? '<div class="row img-acts"><button class="btn sm danger" id="rmsg"><svg class="i"><use href="#i-trash"/></svg><span>Remove Signature</span></button></div>' : ''}</div></div>
      <div class="fg c2">${inp('company.name', 'Business Name')}${inp('company.tagline', 'Tagline')}<div class="f span2"><label>Address</label><textarea class="in" data-s="company.address" rows="2"></textarea></div>
      ${inp('company.city', 'City')}${inp('company.country', 'Country')}${inp('company.phone', 'Phone / WhatsApp', 'tel')}${inp('company.email', 'Email', 'email')}${inp('company.website', 'Website')}${inp('company.taxNo', 'Tax / NTN / GST Number')}${inp('company.regNo', 'Registration No')}${inp('taxLabel', 'Tax Label (GST, VAT, Sales Tax)')}</div></div>`, 'This Appears On Every Invoice, Receipt And Report.');
    if (innerWidth < 600) $('#cg', el).style.gridTemplateColumns = 'minmax(0,1fr)';
    bind(el, p => { if (p === 'company.name') IX.paintMe(); });
    $('#lg input', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; s.company.logo = await IX.imgToData(f, 320); IX.save('settings', s, true); IX.paintMe(); PANES.company(el); IX.toast('Logo Updated'); };
    $('#sg input', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; s.company.signature = await IX.imgToData(f, 300); IX.save('settings', s, true); PANES.company(el); IX.toast('Signature Saved'); };
    const rmLogo = async () => { if (!(await IX.confirm('Remove Logo?', 'Your Logo Will Be Removed From The App And From New Invoices. You Can Upload It Again Any Time.', 'Remove'))) return; s.company.logo = ''; IX.save('settings', s, true); IX.paintMe(); PANES.company(el); IX.toast('Logo Removed'); };
    const rmSign = async () => { if (!(await IX.confirm('Remove Signature?', 'The Signature / Stamp Will No Longer Print On Invoices.', 'Remove'))) return; s.company.signature = ''; IX.save('settings', s, true); PANES.company(el); IX.toast('Signature Removed'); };
    $('#rmlg', el)?.addEventListener('click', rmLogo); $('#rmlgX', el)?.addEventListener('click', rmLogo);
    $('#rmsg', el)?.addEventListener('click', rmSign); $('#rmsgX', el)?.addEventListener('click', rmSign);
    $('#chlg', el)?.addEventListener('click', () => $('#lg input', el).click());
  },
  docs(el) {
    const s = IX.S.settings;
    el.innerHTML = card('Numbering', `<div class="fg c2"><div class="f"><label>Number Format</label><select class="in" data-s="numbering">${['{P}-{YYYY}-{N4}', '{P}-{N4}', '{P}{YY}{MM}-{N3}', '{P}/{YYYY}/{MM}/{N3}', '{P}-{YYYY}{MM}{DD}-{N2}', '{N5}'].map(f => `<option>${f}</option>`).join('')}</select></div>
      <div class="f"><label>Preview</label><input class="in" id="nprev" disabled></div></div><p class="dim" style="font-size:13px">{P} Prefix · {YYYY}/{YY} Year · {MM} Month · {DD} Day · {N4} Running Number With 4 Digits. Numbers Never Repeat — INVOXA Skips Any That Are Used.</p>
      <div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Document</th><th>Prefix</th><th>Next No</th><th>Printed Title</th></tr></thead><tbody>${Object.entries(IX.DOC_TYPES).map(([k, t]) => `<tr><td><b>${t.label}</b></td><td><input class="in sm" data-s="docs.${k}.prefix" style="width:90px"></td><td><input class="in sm" type="number" data-s="docs.${k}.next" style="width:90px"></td><td><input class="in sm" data-s="docs.${k}.title"></td></tr>`).join('')}</tbody></table></div>`)
      + card('Defaults For New Documents', `<div class="fg c2"><div class="f"><label>Default Payment Terms</label><select class="in" data-s="termsDays" data-raw="num">${[0, 7, 14, 15, 30, 45, 60, 90].map(n => `<option value="${n}">${n ? 'Net ' + n + ' Days' : 'Due On Receipt'}</option>`).join('')}</select></div><div></div>
      <div class="f"><label>Default Notes</label><textarea class="in" data-s="defaultNotes"></textarea></div><div class="f"><label>Default Terms & Conditions</label><textarea class="in" data-s="defaultTerms"></textarea></div></div>`)
      + card('Messages Per Document Type', `<div class="fg">${['invoice', 'quote', 'receipt', 'credit'].map(k => `<div class="fg c2"><div class="f"><label>${IX.DOC_TYPES[k].label} · Top Message</label><textarea class="in" data-s="docs.${k}.top" rows="2"></textarea></div><div class="f"><label>${IX.DOC_TYPES[k].label} · Bottom Message</label><textarea class="in" data-s="docs.${k}.bottom" rows="2"></textarea></div></div>`).join('')}</div>`, 'Printed Above And Below The Items, Like Simple Invoice’s Document Messages.');
    const prev = () => $('#nprev', el).value = IX.nextNumber('invoice');
    bind(el, prev); prev();
  },
  design(el) {
    const s = IX.S.settings;
    el.innerHTML = card('Default Template', `<div class="tpl-pick" id="tp">${IX.TEMPLATES.map(([k, l]) => `<button data-t="${k}" class="${k === s.template ? 'on' : ''}"><div class="thumb" style="height:80px;background:#fff"></div>${l}</button>`).join('')}</div>
      <div class="fg c3" style="margin-top:14px"><div class="f"><label>Brand Colour</label><input type="color" class="in" data-s="accent"></div><div class="f"><label>Paper Size</label><select class="in" data-s="paper">${Object.keys(IX.PAPERS).map(p => `<option>${p}</option>`).join('')}</select></div>
      <div class="f"><label>Document Font</label><select class="in" data-s="font"><option>Inter</option><option>Arial</option><option>Georgia</option><option>Tahoma</option><option>Verdana</option><option>Courier New</option></select></div></div>`)
      + card('Show On Documents', `<div class="fg c2">${sw('show.logo', 'Company Logo')}${sw('show.words', 'Amount In Words')}${sw('show.qr', 'QR Code (Invoice Summary)')}${sw('show.signature', 'Signature Block')}${sw('show.bank', 'Bank Details')}${sw('show.sku', 'SKU Next To Item')}${sw('show.qtyCol', 'Quantity Column')}${sw('show.unitCol', 'Unit Column')}${sw('show.discountCol', 'Discount Column')}${sw('show.taxCol', 'Tax Column')}${sw('show.paidStamp', 'Paid / Overdue Stamp')}</div>`)
      + `<div class="card"><div class="card-h"><h3>Live Preview</h3></div><div class="paper-wrap" id="pw"><div class="paper-scale" id="ps"></div></div></div>`;
    const sample = sampleDoc();
    const fit = () => { const ps = $('#ps', el), pw = $('#pw', el); if (!ps || !pw) return; const p = ps.firstElementChild; if (!p) return; const k = Math.min(1, (pw.clientWidth - 36) / p.offsetWidth); ps.style.transform = `scale(${k})`; pw.style.height = p.offsetHeight * k + 36 + 'px'; };
    const prev = () => { $('#ps', el).innerHTML = IX.paperHTML(sample); fit(); $$('#tp button', el).forEach(b => { b.querySelector('.thumb').innerHTML = `<div style="transform:scale(.12);transform-origin:top left;width:794px;pointer-events:none">${IX.paperHTML({ ...sample, template: b.dataset.t })}</div>`; }); };
    new ResizeObserver(fit).observe($('#pw', el));
    $('#tp', el).onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; s.template = b.dataset.t; sample.template = s.template; $$('#tp button', el).forEach(x => x.classList.toggle('on', x === b)); IX.save('settings', s, true); prev(); };
    bind(el, (p) => { if (p === 'accent') sample.accent = s.accent; setTimeout(prev, 320); }); prev();
  },
  thermal(el) {
    const s = IX.S.settings;
    el.innerHTML = card('Thermal Receipt Printer', `<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,auto);gap:18px;align-items:start" id="tg"><div class="fg">
      <div class="f"><label>Default Print Format <span class="dim" style="font-weight:500">(What The Print Button Uses)</span></label><div class="seg" id="tdk"><button data-k="thermal">Thermal Receipt</button><button data-k="a4">A4 Invoice</button></div></div>
      <div class="f"><label>Paper Width</label><div class="seg" id="tw">${[['58', '58 mm'], ['80', '80 mm'], ['custom', 'Custom']].map(([k, l]) => `<button data-w="${k}" class="${String(s.thermal.width) === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="fg c2"><div class="f" id="cwf" ${s.thermal.width === 'custom' ? '' : 'hidden'}><label>Custom Width (mm)</label><input class="in" type="number" data-s="thermal.customWidth" min="30" max="120"></div>
      ${inp('thermal.margin', 'Side Margin (mm)', 'number')}${inp('thermal.font', 'Font Size (px)', 'number')}${inp('thermal.copies', 'Copies Per Print', 'number')}${inp('thermal.cutLines', 'Blank Lines Before Cut', 'number')}</div>
      <div class="f"><label>Header Text</label><textarea class="in" data-s="thermal.header" rows="2" placeholder="E.g. Open 10am–10pm · Free Home Delivery"></textarea></div>
      <div class="f"><label>Footer Text</label><textarea class="in" data-s="thermal.footer" rows="2"></textarea></div>
      <div class="fg c2">${sw('thermal.logo', 'Print Logo')}${sw('thermal.barcode', 'Print Barcode Of Receipt No')}${sw('thermal.autoPrint', 'Auto-Print Every POS Sale')}${sw('auto.printAfterSave', 'Auto-Print After Saving Any Document')}</div>
      <div class="card" style="background:var(--mist);border:0"><b>How Auto-Adjust Works</b><p class="muted" style="margin:6px 0 0;font-size:14px">INVOXA Measures The Receipt After Building It And Sets The Page To Exactly ${'{width}'} × Content Height — No Blank Paper, No Cut-Off Lines. 58 mm Rolls Get A Smaller Font Automatically. Works With Any ESC/POS Printer Installed In Windows (Set It As The Printer In The Print Dialog).</p></div>
      <div class="row"><button class="btn primary" id="tt"><svg class="i"><use href="#i-print"/></svg>Test Print</button><button class="btn" id="tpdf"><svg class="i"><use href="#i-pdf"/></svg>Test PDF</button></div>
    </div><div><div class="paper-wrap" style="padding:16px;display:flex;justify-content:center;min-width:260px" id="tpv"></div><div class="dim" style="font-size:12px;text-align:center;margin-top:6px" id="tdim"></div></div></div>`, 'Receipt Size Adjusts Itself To Your Paper Roll.');
    $('#tpv', el).parentElement.parentElement.style.gridTemplateColumns = innerWidth < 900 ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,auto)';
    const sample = sampleDoc('receipt');
    const prev = () => { const html = IX.thermalHTML(sample); $('#tpv', el).innerHTML = html; const node = IX.renderOff(html); $('#tdim', el).textContent = `Page: ${IX.thermalWidthMM()} mm × ${IX.thermalHeightMM(node)} mm (Auto)`; document.getElementById('renderRoot').innerHTML = ''; };
    { const pc = s.printers = s.printers || {}; const paintK = () => $$('#tdk button', el).forEach(b => b.classList.toggle('on', b.dataset.k === IX.defaultPrintKind())); paintK();
      $('#tdk', el).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; pc.defaultKind = b.dataset.k; IX.save('settings', s, true); paintK(); IX.toast('Print Button Now Uses ' + (b.dataset.k === 'thermal' ? 'Thermal Receipt' : 'A4 Invoice')); }; }
    $('#tw', el).onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; s.thermal.width = b.dataset.w === 'custom' ? 'custom' : +b.dataset.w; $$('#tw button', el).forEach(x => x.classList.toggle('on', x === b)); $('#cwf', el).hidden = b.dataset.w !== 'custom'; IX.save('settings', s, true); prev(); };
    $('#tt', el).onclick = async () => { const r = await IX.printHTML(IX.thermalHTML(sample), 'thermal'); if (r === null) { IX.toast('Direct Printing Works In The Installed App — Here Is A PDF Instead.'); IX.toPDF(IX.thermalHTML(sample), 'Thermal-Test.pdf', 'thermal'); } };
    $('#tpdf', el).onclick = () => IX.toPDF(IX.thermalHTML(sample), 'Thermal-Test.pdf', 'thermal');
    bind(el, () => setTimeout(prev, 50)); prev();
    const note = el.querySelector('.card .muted'); note.textContent = note.textContent.replace('{width}', 'Roll Width');
  },
  tax(el) {
    const s = IX.S.settings;
    const draw = () => { el.innerHTML = card('Tax Rates', `<div style="display:grid;gap:8px" id="tl">${s.taxes.map((t, i) => `<div class="row" style="flex-wrap:nowrap"><input class="in sm" data-i="${i}" data-k="name" value="${esc(t.name)}" ${t.id === 't0' ? 'disabled' : ''}><input class="in sm" type="number" step="any" data-i="${i}" data-k="rate" value="${t.rate}" style="width:110px" ${t.id === 't0' ? 'disabled' : ''}><span>%</span><label class="switch" style="white-space:nowrap"><input type="radio" name="dt" value="${t.id}" ${s.defaultTax === t.id ? 'checked' : ''}>Default</label>${t.id === 't0' ? '<span style="width:42px"></span>' : `<button class="btn sm ghost" data-del="${i}" aria-label="Remove"><svg class="i"><use href="#i-trash"/></svg></button>`}</div>`).join('')}</div>
      <button class="btn sm" id="ta" style="margin-top:10px"><svg class="i"><use href="#i-plus"/></svg>Add Tax Rate</button><div style="margin-top:14px">${sw('taxInclusive', 'Prices Include Tax By Default (Inclusive Pricing)')}</div>`, 'Multiple Rates Per Invoice Are Supported — Each Line Picks Its Own.');
      bind(el);
      $('#tl', el).addEventListener('input', e => { const x = e.target.closest('[data-i]'); if (!x) return; s.taxes[+x.dataset.i][x.dataset.k] = x.dataset.k === 'rate' ? num(x.value) : x.value; IX.save('settings', s, true); });
      $('#tl', el).addEventListener('change', e => { if (e.target.name === 'dt') { s.defaultTax = e.target.value; IX.save('settings', s, true); } });
      $('#tl', el).addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) { s.taxes.splice(+d.dataset.del, 1); IX.save('settings', s, true); draw(); } });
      $('#ta', el).onclick = () => { s.taxes.push({ id: IX.uid('t'), name: 'New Tax', rate: 0 }); IX.save('settings', s, true); draw(); };
    }; draw();
  },
  money(el) {
    el.innerHTML = card('Currency', `<div class="fg c2"><div class="f"><label>Currency</label><select class="in" id="cur">${IX.CURRENCIES.map(([c, n]) => `<option value="${c}">${c} · ${n}</option>`).join('')}</select></div>${inp('symbol', 'Symbol')}
      <div class="f"><label>Symbol Position</label><select class="in" data-s="symbolPos"><option value="before">Before Amount (Rs 1,000)</option><option value="after">After Amount (1,000 Rs)</option></select></div>
      <div class="f"><label>Decimal Places</label><select class="in" data-s="decimals" data-raw="num"><option value="0">0</option><option value="2">2</option><option value="3">3</option></select></div>
      <div class="f"><label>Amount In Words Style</label><select class="in" data-s="wordsSystem"><option value="auto">Automatic</option><option value="south">Lakh / Crore</option><option value="intl">Million / Billion</option></select></div><div class="f"><label>Example</label><input class="in" id="wex" disabled></div></div>`)
      + card('Dates', `<div class="fg c2"><div class="f"><label>Date Format</label><select class="in" data-s="dateFormat">${['DD MMM YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD-MM-YYYY', 'MMM DD YYYY'].map(f => `<option>${f}</option>`).join('')}</select></div><div class="f" style="align-self:end">${sw('hijri', 'Also Show Hijri Date')}</div></div>`);
    const s = IX.S.settings; const ex = () => $('#wex', el).value = IX.money(125750.5) + ' → ' + IX.words(125750.5);
    $('#cur', el).value = s.currency; $('#cur', el).onchange = e => { const c = IX.CURRENCIES.find(x => x[0] === e.target.value); s.currency = c[0]; s.symbol = c[2]; IX.save('settings', s, true); PANES.money(el); };
    bind(el, () => setTimeout(ex, 320)); ex();
  },
  pay(el) {
    const s = IX.S.settings;
    el.innerHTML = card('Bank Details (Printed On Invoices)', `<div class="fg c2">${inp('bank.name', 'Bank Name')}${inp('bank.title', 'Account Title')}${inp('bank.account', 'Account Number')}${inp('bank.iban', 'IBAN')}${inp('bank.swift', 'SWIFT / Branch Code')}${inp('bank.note', 'Extra Note (E.g. JazzCash 03xx…)')}</div>`)
      + card('Payment Methods', `<textarea class="in" id="pm" rows="3">${esc(s.payMethods.join(', '))}</textarea><p class="dim" style="font-size:13px">Separate With Commas.</p>`)
      + card('Quick Fee Buttons (Up To 4)', `<div style="display:grid;gap:8px">${s.fees.map((f, i) => `<div class="row" style="flex-wrap:nowrap"><input class="in sm" data-s="fees.${i}.name" placeholder="Fee Name"><input class="in sm" type="number" step="any" data-s="fees.${i}.amount" style="width:110px"><select class="in sm" data-s="fees.${i}.type" style="width:120px"><option value="flat">Fixed</option><option value="pct">Percent</option></select></div>`).join('')}</div>`, 'One-Tap Extra Charges In The Invoice Editor — Delivery, Service, Packing, Card Fees.');
    bind(el);
    $('#pm', el).oninput = e => { s.payMethods = e.target.value.split(',').map(x => x.trim()).filter(Boolean); clearTimeout(bind.t); bind.t = setTimeout(() => IX.save('settings', s, true), 300); };
  },
  features(el) {
    const s = IX.S.settings; const gr = [...new Set(IX.FEATURES.map(f => f[3]))].sort((a, b) => ['For Your Trade', 'Everyday Tools', 'Shop Tools'].indexOf(a) - ['For Your Trade', 'Everyday Tools', 'Shop Tools'].indexOf(b)); el.innerHTML = gr.map((g, gi) => card(g, IX.FEATURES.filter(f => f[3] === g && f[0] !== 'fbr').map(([k, l, h]) => `<label class="perm"><span><b>${esc(l)}</b><small>${esc(h)}</small></span><span class="switch"><input type="checkbox" data-ft="${k}" ${IX.feat(k) ? 'checked' : ''}></span></label>`).join(''), gi ? '' : 'Turn Off What You Do Not Need And It Leaves The Menu. Nothing Is Deleted.')).join('');
    el.onchange = e => { const k = e.target.dataset.ft; if (!k) return; if (k === 'branches' && !e.target.checked && IX.S.branches.length > 1) IX.toast('All Branches Now Count As One Shop.'); s.features = { ...(s.features || {}), [k]: e.target.checked }; IX.save('settings', s, true); IX.bump(); IX.buildNav(); IX.paintLock(); IX.paintBranch(); IX.updateBadges(); $$('.nav-a').forEach(a => a.classList.toggle('on', a.dataset.r === 'settings')); IX.flash(); };
  },
  auto(el) {
    el.innerHTML = card('Automation', `<div style="display:grid;gap:6px">
      ${sw('auto.recurring', 'Create Recurring Invoices Automatically When Due')}
      ${sw('auto.overdueReminders', 'Flag Overdue Invoices And Prepare WhatsApp Reminders')}
      ${sw('auto.lastPrice', 'Remember Each Customer’s Last Price Per Product')}
      ${sw('auto.markSentOnPrint', 'Mark Documents As Sent When Printed')}
      ${sw('auto.printAfterSave', 'Print Automatically After Saving')}
      ${sw('thermal.autoPrint', 'Auto-Print Thermal Receipt On Every POS Sale')}
      ${sw('auto.roundTotal', 'Round Totals To The Nearest Whole Number')}
      ${sw('allowNegativeStock', 'Allow Selling Below Zero Stock')}
      ${sw('sound', 'Sound Effects')}
      ${sw('sendErrors', 'Tell The INVOXA Team What Does Not Work And Which Pages You Use (No Bills, Names Or Amounts Are Sent)')}</div>
      <div class="fg c2" style="margin-top:14px">${inp('lowStock', 'Default Low Stock Level', 'number')}${inp('expiryWarnDays', 'Warn Before Expiry (Days)', 'number')}${inp('checkDays', 'Check Warranty (Days)', 'number', 'min="0"')}</div>`, 'INVOXA Runs These Checks Every Time You Open It — Nothing To Remember.');
    bind(el, p => { if (p === 'sound') IX.paintSound(); });
  },
  lists(el) {
    const s = IX.S.settings; const L = [['units', 'Units Of Measure'], ['categories', 'Product Categories'], ['expenseCats', 'Expense Categories'], ['salespeople', 'Salespeople']];
    el.innerHTML = L.map(([k, l]) => card(l, `<textarea class="in" data-l="${k}" rows="2">${esc(s[k].join(', '))}</textarea>`)).join('') + '<p class="dim" style="font-size:13px">Separate Items With Commas.</p>';
    el.addEventListener('input', e => { const t = e.target.closest('[data-l]'); if (!t) return; s[t.dataset.l] = t.value.split(',').map(x => x.trim()).filter(Boolean); clearTimeout(bind.t); bind.t = setTimeout(() => IX.save('settings', s, true), 300); });
  },
  security(el) {
    const s = IX.S.settings;
    el.innerHTML = card('App Lock PIN', `<p class="muted" style="margin-top:0">Ask For A 4–6 Digit PIN Every Time INVOXA Opens On This Device. Handy On A Shared Shop Counter.</p>
      <div class="fg c2"><div class="f"><label>${s.pinHash ? 'New PIN' : 'Set PIN'}</label><input class="in" id="p1" type="password" inputmode="numeric" maxlength="6"></div><div class="f"><label>Confirm PIN</label><input class="in" id="p2" type="password" inputmode="numeric" maxlength="6"></div></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="ps"><svg class="i"><use href="#i-lock"/></svg>Save PIN</button>${s.pinHash ? '<button class="btn danger" id="pr">Remove PIN</button><button class="btn" id="pl">Lock Now</button>' : ''}</div>
      <p class="dim" style="font-size:13px">The PIN Keeps Casual Users Out; Your Data Itself Is Private To Your INVOXA Account. For A PIN Per Person, Open Staff.</p>`);
    $('#ps', el).onclick = async () => { const a = $('#p1', el).value, b = $('#p2', el).value; if (!/^\d{4,6}$/.test(a)) { IX.toast('Use 4 To 6 Digits.', 'err'); return; } if (a !== b) { IX.toast('PINs Do Not Match.', 'err'); return; } const hh = await IX.sha(a); if (IX.S.staff.some(x => x.pin === hh)) { IX.toast('This PIN Is Used By A Staff Member.', 'err'); return; } if (!await IX.ownerOK('owner')) return; s.pinHash = hh; if (IX.S.staff.length) s.ownerPin = hh; IX.paintLock(); IX.save('settings', s, true); IX.toast('PIN Saved'); PANES.security(el); };
    $('#pr', el)?.addEventListener('click', async () => { if (IX.S.staff.some(x => x.pin && x.active !== false) && IX.feat('staff')) { IX.toast('Your Staff Sign In With PINs, So The Owner PIN Must Stay.', 'err'); return; } if (!await IX.ownerOK('owner')) return; s.pinHash = ''; s.ownerPin = ''; IX.paintLock(); IX.save('settings', s, true); IX.toast('PIN Removed'); PANES.security(el); });
    $('#pl', el)?.addEventListener('click', async () => { await IX.lock(); IX.render(); });
  },
  data(el) {
    const n = IX.KINDS.reduce((a, k) => a + IX.S[k].length, 0);
    el.innerHTML = card('Backup & Restore', `<p class="muted" style="margin-top:0">${IX.Account && IX.Account.enabled ? 'Your Data Is Saved On This Device And Synced To Your INVOXA Account.' : 'Your Data Is Saved On This Device.'} Download A Backup File Any Time.</p>
      <div class="row"><button class="btn primary" id="bk"><svg class="i"><use href="#i-pdf"/></svg>Download Full Backup</button><label class="btn"><svg class="i"><use href="#i-upload"/></svg>Restore From Backup<input type="file" accept=".json,application/json" hidden id="rs"></label></div>
      <p class="dim" style="font-size:13px">${n} Records · Last Backup: ${IX.S.settings.lastBackup ? esc(new Date(IX.S.settings.lastBackup).toLocaleString()) : 'Never'}</p>`)
      + card('Sample Data', `<p class="muted" style="margin-top:0">Load Realistic Sample Customers, Products And Six Months Of Invoices To Explore Every Screen.</p><div class="row"><button class="btn" id="sd">Load Sample Data</button>${IX.S.settings.sample ? '<button class="btn danger" id="cs">Remove Sample Data</button>' : ''}</div>`)
      + card('Danger Zone', `<p class="muted" style="margin-top:0">Delete Every Document, Contact, Product And Expense. Settings And Logo Stay.</p><button class="btn danger" id="wipe"><svg class="i"><use href="#i-trash"/></svg>Erase All Business Data</button>`);
    $('#bk', el).onclick = () => IX.backup();
    $('#rs', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d.settings || !Array.isArray(d.docs)) throw 0;
      if (!await IX.confirm('Restore This Backup?', `This replaces current data with ${d.docs.length} documents from the backup file.`, 'Restore')) return;
      for (const k of IX.DATA_KINDS) IX.removeMany(k, IX.S[k].map(x => x.id), { all: true });
      IX.save('settings', IX.deepMerge(IX.defaultSettings(), d.settings), true); for (const k of IX.DATA_KINDS) if ((d[k] || []).length) IX.saveMany(k, d[k]);
      for (const [id, data] of Object.entries(d.photos || {})) if (/^data:image\//.test(data)) await IX.Photos.put(id, data, true);
      IX.Photos.push();
      IX.Store.emit('all'); IX.toast('Backup Restored'); IX.paintMe(); IX.render(); } catch (x) { IX.toast('That File Is Not An INVOXA Backup.', 'err'); } };
    $('#sd', el).onclick = () => { IX.loadSample(); IX.toast('Sample Data Loaded'); IX.go('dashboard'); };
    $('#cs', el)?.addEventListener('click', async () => { if (await IX.confirm('Remove Sample Data?', 'Only The Sample Records Will Be Deleted.', 'Remove')) { for (const k of IX.DATA_KINDS) IX.removeMany(k, IX.S[k].filter(x => x.sample).map(x => x.id)); IX.saveSettings({ sample: false }); IX.toast('Sample Data Removed'); IX.render(); } });
    $('#wipe', el).onclick = async () => { if (await IX.confirm('Erase All Business Data?', 'Every Document, Contact, Product And Expense Will Be Deleted Forever. Download A Backup First If You Are Not Sure.', 'Erase Everything')) { for (const k of IX.DATA_KINDS) IX.removeMany(k, IX.S[k].map(x => x.id), { all: true }); IX.saveSettings({ sample: false }); IX.toast('All Data Erased'); IX.render(); } };
  },
  about(el) {
    el.innerHTML = `<div id="updCard"></div>
      <div class="hero" style="min-height:240px;grid-template-columns:minmax(0,1fr) 180px"><div><h1>INVOXA Invoice Studio</h1><p>Free, Advanced Invoicing, POS, Stock And Reports — Built And Maintained By NEXORA LLC.</p>
      <div class="actions"><a class="btn primary" href="https://www.linkedin.com/company/nexorallc-official" target="_blank" rel="noopener">NEXORA LLC On LinkedIn</a><a class="btn" href="https://www.nexorallc.co" target="_blank" rel="noopener">www.nexorallc.co</a></div></div>
      <svg viewBox="0 0 120 120" style="width:160px;animation:float 5s ease-in-out infinite;filter:drop-shadow(0 20px 40px rgba(0,0,0,.5))"><use href="#ix-mark"/></svg></div>
      ${card('What’s Inside', `<div class="fg c2" style="font-size:14px">${['9 Document Types: Invoice, Quotation, Proforma, Sales Receipt, Credit Note, Delivery Note, Purchase Order, Purchase Bill, Purchase Return', '6 Print Templates + Thermal 58/80/Custom mm With Auto Page Height', 'Quick POS With Barcode Scanning And Auto-Print', 'Live Stock From Every Sale, Purchase And Return', 'Recurring Invoices And Repeating Expenses', '16 Reports With PDF And CSV Export', 'WhatsApp Sharing And Overdue Reminders', 'Private Cloud Sync, Backup, PIN Lock'].map(x => `<div class="row" style="flex-wrap:nowrap;align-items:flex-start"><svg class="i" style="color:var(--g2)"><use href="#i-check"/></svg><span>${x}</span></div>`).join('')}</div>`)}
      ${card('Keyboard Shortcuts', `<div class="fg c2" style="font-size:14px">${[['Ctrl K', 'Search & Commands'], ['Alt N', 'New Invoice'], ['Alt Q', 'New Quotation'], ['Alt C', 'New Customer'], ['Alt P', 'New Product'], ['Alt E', 'New Expense'], ['Ctrl S', 'Save In Editor'], ['Esc', 'Close Window']].map(([k, l]) => `<div class="row"><kbd>${k}</kbd><span>${l}</span></div>`).join('')}</div>`)}`;
    IX.paintUpdateCard(el.querySelector('#updCard'));
  }
};

IX.SETTINGS_PANES = PANES;
IX.backup = async () => { const s = IX.S.settings; const ok = await IX.saveFile(`INVOXA-Backup-${IX.today()}.json`, JSON.stringify({ app: 'INVOXA', v: 1, at: new Date().toISOString(), ...IX.S, photos: await IX.Photos.all() }, null, 1), 'application/json'); if (ok) { s.lastBackup = Date.now(); IX.save('settings', s, true); } };

/* sample doc for previews */
function sampleDoc(type = 'invoice') {
  return { id: 'preview', type, number: IX.nextNumber(type), date: IX.today(), due: IX.addDays(IX.today(), 14), partySnap: { name: 'Ayesha Traders', address: 'Shop 12, Saddar Bazaar', city: 'Karachi', phone: '0300 1234567' }, partyId: '',
    items: [{ name: 'Wireless Mouse', qty: 2, unit: 'Pcs', price: 1850, disc: 0, tax: IX.S.settings.defaultTax }, { name: 'USB-C Charger 65W', qty: 1, unit: 'Pcs', price: 4200, disc: 5, tax: IX.S.settings.defaultTax }, { name: 'Setup & Installation', qty: 1, unit: 'Service', price: 1500, disc: 0, tax: IX.S.settings.defaultTax }],
    discount: 0, discType: 'pct', shipping: 0, fees: [], payments: type === 'receipt' ? [{ amount: 9300, method: 'Cash', date: IX.today() }] : [], tendered: type === 'receipt' ? 10000 : 0, notes: IX.S.settings.defaultNotes, terms: IX.S.settings.defaultTerms, template: IX.S.settings.template, accent: IX.S.settings.accent, status: 'sent', createdAt: Date.now() };
}

/* sample data (marked sample:true) */
IX.loadSample = () => {
  const s = IX.S.settings; const R = (a, b) => Math.floor(a + Math.random() * (b - a + 1)); const pick = a => a[R(0, a.length - 1)];
  const cs = [['Ayesha Traders', 'Karachi', '03001234567'], ['Bilal Electronics', 'Lahore', '03211234567'], ['Crescent Textiles', 'Faisalabad', '03331234567'], ['Danish Mart Retail', 'Islamabad', '03451234567'], ['Emaan Bakers', 'Hyderabad', '03011234567'], ['Falcon Logistics', 'Multan', '03121234567'], ['Gulshan Pharmacy', 'Karachi', '03061234567'], ['Hamza Builders', 'Rawalpindi', '03151234567']]
    .map(([n, c, p]) => IX.save('customers', { name: n, city: c, phone: p, email: n.split(' ')[0].toLowerCase() + '@example.com', address: 'Main Boulevard', sample: true }, true));
  const sp = [['Prime Wholesale Co', 'Karachi'], ['Metro Distributors', 'Lahore'], ['Star Imports', 'Karachi']].map(([n, c]) => IX.save('suppliers', { name: n, city: c, phone: '0213' + R(1000000, 9999999), sample: true }, true));
  const ps = [['Wireless Mouse', 'Electronics', 1100, 1850, 40], ['Mechanical Keyboard', 'Electronics', 5200, 7900, 18], ['USB-C Charger 65W', 'Electronics', 2600, 4200, 25], ['27" LED Monitor', 'Electronics', 31000, 38500, 30], ['Laptop Stand', 'Hardware', 1400, 2600, 9], ['HDMI Cable 2m', 'Hardware', 250, 650, 80], ['Office Chair', 'Hardware', 14000, 19500, 25], ['Website Design', 'Services', 0, 45000, 0, true], ['Annual IT Support', 'Services', 0, 60000, 0, true], ['Printer Toner', 'Hardware', 3200, 4800, 12]]
    .map(([n, c, cost, price, op, svc], i) => IX.save('products', { name: n, category: c, cost, price, opening: op, service: !!svc, unit: svc ? 'Service' : 'Pcs', sku: 'NX-' + (101 + i), barcode: '2000000' + (10001 + i), tax: s.defaultTax, sample: true }, true));
  const goods = ps.filter(p => !p.service);
  for (let i = 0; i < 4; i++) { const d = IX.addDays(IX.today(), -R(100, 170)); const items = goods.slice(i * 2, i * 2 + 3).map(p => ({ id: IX.uid('l'), pid: p.id, name: p.name, unit: 'Pcs', qty: R(10, 30), price: p.cost, cost: p.cost, disc: 0, discType: 'pct', tax: s.defaultTax }));
    const doc = { type: 'bill', number: IX.nextNumber('bill', false), date: d, due: IX.addDays(d, 30), partyId: pick(sp).id, items, discount: 0, discType: 'pct', shipping: 0, fees: [], payments: [], status: 'sent', sample: true };
    doc.payments = [{ id: IX.uid('p'), date: IX.addDays(d, 10), amount: IX.calc(doc).total, method: 'Bank Transfer' }]; IX.save('docs', doc, true); }
  for (let i = 0; i < 46; i++) {
    const back = i < 9 ? R(0, new Date().getDate() - 1) : R(0, 175); const d = IX.addDays(IX.today(), -back); const c = pick(cs); const n = R(1, 4); const chosen = [...ps].sort(() => Math.random() - .5).slice(0, n);
    const items = chosen.map(p => ({ id: IX.uid('l'), pid: p.id, name: p.name, unit: p.unit, qty: p.service ? 1 : R(1, 4), price: p.price, cost: p.cost, disc: Math.random() < .2 ? 5 : 0, discType: 'pct', tax: s.defaultTax, sku: p.sku }));
    const type = Math.random() < .2 ? 'receipt' : 'invoice';
    const doc = { type, number: IX.nextNumber(type, false), date: d, due: type === 'receipt' ? d : IX.addDays(d, 14), termsDays: 14, partyId: c.id, items, discount: 0, discType: 'pct', shipping: 0, fees: [], payments: [], notes: s.defaultNotes, terms: s.defaultTerms, status: 'sent', salesperson: pick(['Ali', 'Sara', 'Usman']), sample: true, createdAt: Date.now() - back * 864e5 };
    const tot = IX.calc(doc).total; const roll = Math.random();
    if (type === 'receipt' || (back > 20 && roll < .78)) doc.payments.push({ id: IX.uid('p'), date: IX.addDays(d, type === 'receipt' ? 0 : R(1, 12)), amount: tot, method: pick(['Cash', 'Bank Transfer', 'JazzCash', 'Card']) });
    else if (roll < .88) doc.payments.push({ id: IX.uid('p'), date: IX.addDays(d, 3), amount: Math.round(tot / 2), method: 'Cash' });
    IX.save('docs', doc, true);
  }
  for (let i = 0; i < 3; i++) { const c = pick(cs); IX.save('docs', { type: 'quote', number: IX.nextNumber('quote', false), date: IX.addDays(IX.today(), -R(1, 20)), due: IX.addDays(IX.today(), R(5, 20)), partyId: c.id, items: [{ id: IX.uid('l'), pid: ps[7].id, name: ps[7].name, unit: 'Service', qty: 1, price: ps[7].price, disc: 0, discType: 'pct', tax: s.defaultTax }], discount: 0, discType: 'pct', shipping: 0, fees: [], payments: [], status: 'open', sample: true }, true); }
  const rec = { type: 'invoice', number: IX.nextNumber('invoice', false), date: IX.addDays(IX.today(), -20), due: IX.addDays(IX.today(), -6), termsDays: 14, partyId: cs[5].id, items: [{ id: IX.uid('l'), pid: ps[8].id, name: 'Monthly IT Support Retainer', unit: 'Service', qty: 1, price: 5000, disc: 0, discType: 'pct', tax: s.defaultTax }], discount: 0, discType: 'pct', shipping: 0, fees: [], payments: [], status: 'sent', recurring: { active: true, freq: 'monthly', next: IX.addDays(IX.today(), 10) }, sample: true };
  IX.save('docs', rec, true);
  for (let m = 0; m < 6; m++) for (const [cat, amt] of [['Rent', 45000], ['Salaries', 120000], ['Utilities', R(8000, 15000)], ['Internet', 4500], ['Marketing', R(5000, 20000)]]) IX.save('expenses', { date: IX.addDays(IX.addMonths(IX.today(), -m), -R(0, 20)), category: cat, amount: amt, method: pick(['Bank Transfer', 'Cash']), payee: cat === 'Rent' ? 'Property Owner' : '', sample: true }, true);
  { const lap = ps.find(p => /monitor/i.test(p.name)) || goods[0];
    IX.save('investors', { name: 'Sample Investor — Hamza Ali', phone: '03001112233', defPct: 10, catRates: [{ cat: 'Electronics', pct: 12 }, { cat: 'Hardware', pct: 8 }], notes: 'Sample', sample: true, payouts: [{ id: IX.uid('o'), date: IX.addDays(IX.today(), -20), type: 'profit', amount: 5000, note: 'Bank Transfer' }],
      investments: [{ id: IX.uid('i'), date: IX.addDays(IX.today(), -90), basis: 'category', cat: 'Electronics', amount: 300000, pct: 12, note: 'Electronics Stock', mode: 'fixed' }, { id: IX.uid('i'), date: IX.addDays(IX.today(), -60), basis: 'product', pid: lap.id, pname: lap.name, units: 5, lot: 10, mode: 'sales', pct: 50, amount: 150000, note: '5 Of 10 Units' }] }, true); }
  IX.saveSettings({ sample: true, onboarded: true });
  IX.Store.emit('all');
};
}


/* ---------- version & updates ---------- */
const vnum = v => String(v || '0').split('.').map(n => parseInt(n, 10) || 0);
IX.vNewer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
/* asks the server which version is currently released; the web build, installer and APK are always released together */
IX.latestVersion = async () => { const b = window.INVOXA_BUILD || {}; const r = await fetch((b.api || '') + '/app/js/config.js?_=' + Date.now(), { cache: 'no-store' }); const m = /"version"\s*:\s*"([\d.]+)"/.exec(await r.text()); return m ? m[1] : null; };
IX.checkUpdate = async (silent) => {
  const b = window.INVOXA_BUILD || {}, N = window.native; const cur = b.version || '';
  let latest = null; try { latest = await IX.latestVersion(); } catch (e) {}
  const res = { cur, latest, newer: !!(latest && cur && IX.vNewer(latest, cur)), err: !latest };
  IX.updInfo = res; try { localStorage.setItem('invoxa.updchk', String(Date.now())); } catch (e) {}
  if (res.newer && N && N.checkUpdate && !b.store) N.checkUpdate().catch(() => {});   /* installer build: downloads in the background, banner then offers Restart */
  const vt = document.getElementById('verTxt'); if (vt) vt.textContent = 'INVOXA Invoice Studio' + (cur ? ' v' + cur : '') + (res.newer ? ' · Update Available' : '');
  if (res.newer && silent) IX.toast('INVOXA ' + latest + ' Is Available — Open Settings › About To Update.');
  return res;
};
IX.paintUpdateCard = (host) => {
  if (!host) return; const b = window.INVOXA_BUILD || {}, N = window.native; const esc = IX.esc;
  const plat = b.store ? 'Microsoft Store' : b.platform === 'desktop' ? 'Windows App' : b.platform === 'mobile' ? 'Android App' : 'Web App';
  const draw = (u, busy) => {
    const newer = u && u.newer; const msg = busy ? 'Checking…' : !u ? 'Not Checked Yet' : u.err ? 'Could Not Reach The Update Server — Check Your Internet.' : newer ? 'Version ' + u.latest + ' Is Available' : 'You Have The Latest Version';
    const act = !newer ? '' : b.store ? '<button class="btn primary" id="uOpen">Update In Microsoft Store</button>' : b.platform === 'desktop' ? '<span class="dim" style="font-size:13px">Downloading In The Background — A Restart Button Will Appear.</span>' : b.platform === 'mobile' ? '<button class="btn primary" id="uApk">Download New APK</button>' : '<button class="btn primary" id="uReload">Update Now</button>';
    host.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Version & Updates</h3><div class="dim" style="font-size:13px;margin-top:4px">${esc(msg)}</div></div><div class="row" style="gap:8px"><button class="btn" id="uChk" ${busy ? 'disabled' : ''}><svg class="i"><use href="#i-repeat"/></svg>Check For Updates</button>${act}</div></div>
      <div class="sum-box"><div><span class="muted">Installed Version</span><b>INVOXA ${esc(b.version || '—')}</b></div><div><span class="muted">Running As</span><span>${esc(plat)}</span></div><div><span class="muted">Latest Version</span><span>${u && u.latest ? esc(u.latest) : '—'}</span></div></div></div>`;
    host.querySelector('#uChk').onclick = async () => { draw(IX.updInfo, true); const r = await IX.checkUpdate(false); draw(r); if (!r.err && !r.newer) IX.toast('You Already Have The Latest Version'); };
    host.querySelector('#uOpen')?.addEventListener('click', () => N.openExternal('https://apps.microsoft.com/detail/9NL3PJ4JSH2D'));
    host.querySelector('#uApk')?.addEventListener('click', () => window.open('https://github.com/maxroorr/invoxa-download/releases/latest/download/INVOXA-Android.apk', '_blank'));
    host.querySelector('#uReload')?.addEventListener('click', () => { try { caches && caches.keys().then(k => k.forEach(x => caches.delete(x))); } catch (e) {} location.reload(); });
  };
  draw(IX.updInfo); IX.checkUpdate(false).then(r => host.isConnected && draw(r));
};
/* quiet background check shortly after start, at most twice a day */
setTimeout(() => { try { const last = +localStorage.getItem('invoxa.updchk') || 0; if (Date.now() - last > 12 * 3600e3) IX.checkUpdate(true); else IX.checkUpdate(false); } catch (e) {} }, 20000);

{ const vt = document.getElementById('verTxt'); if (vt) { vt.style.cursor = 'pointer'; vt.title = 'Version & Updates'; vt.onclick = () => { IX.openSettingsTab('about'); IX.go('settings'); }; } }
