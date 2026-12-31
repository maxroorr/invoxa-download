/* INVOXA document templates: 6 A4/Letter/A5 designs, thermal receipt (58/80/custom mm, auto height), packing slip, statement */
{
const IX = window.IX; const { esc } = IX;

IX.PAPERS = { A4: [794, 1123, '210mm 297mm'], Letter: [816, 1056, '8.5in 11in'], Legal: [816, 1344, '8.5in 14in'], A5: [559, 794, '148mm 210mm'] };
IX.TEMPLATES = [
  ['aurora', 'Aurora'], ['classic', 'Classic'], ['bold', 'Bold Edge'], ['minimal', 'Minimal'], ['elegant', 'Elegant'], ['corporate', 'Corporate']
];
const MM = 3.7795; // px per mm at 96dpi
// html2canvas cannot parse color-mix(), so tints are computed here
const hex2 = h => { h = String(h || '#00a862').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (h, w, k) => { const a = hex2(h); const b = w === 'w' ? [255, 255, 255] : [0, 0, 0]; return 'rgb(' + a.map((v, i) => Math.round(v * (1 - k) + b[i] * k)).join(',') + ')'; };
IX.accentVars = acc => `--a:${acc};--a2:${mix(acc, 'w', .88)};--ad:${mix(acc, 'b', .45)};--a5:${mix(acc, 'w', .5)};--a25:${mix(acc, 'w', .75)}`;

const css = `
.paper{background:#fff;color:#16181d;font:12.5px/1.5 Inter,Arial,sans-serif;position:relative;overflow:hidden;box-shadow:0 20px 50px -20px rgba(0,0,0,.35);--a:#00a862;--a2:#e9f8f0}
.paper *{box-sizing:border-box}
.paper h1,.paper h2,.paper h3{font-family:'Space Grotesk',Arial,sans-serif;margin:0;color:#0b0b10;letter-spacing:-.01em}
.paper .pad{padding:44px 48px}
.paper .flex{display:flex;justify-content:space-between;gap:24px}
.paper .logo{max-height:64px;max-width:200px;object-fit:contain;display:block}
.paper .co-name{font:700 20px 'Space Grotesk',Arial;color:#0b0b10}
.paper .sm{font-size:11.5px;color:#5a6470;line-height:1.55}
.paper .lbl{font-size:10.5px;font-weight:700;color:#8a939d;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px}
.paper .doc-t{font:700 30px 'Space Grotesk',Arial;color:var(--a);letter-spacing:.02em}
.paper .meta{display:grid;grid-template-columns:auto auto;gap:3px 14px;font-size:12px;justify-content:end;text-align:right}
.paper .meta b{color:#0b0b10}
.paper table.it{width:100%;border-collapse:collapse;margin-top:22px;font-size:12px}
.paper table.it th{background:var(--a);color:#fff;font-weight:600;text-align:left;padding:9px 10px;font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.paper table.it td{padding:9px 10px;border-bottom:1px solid #eceff2;vertical-align:top}
.paper table.it .r{text-align:right;white-space:nowrap}
.paper table.it tr:nth-child(even) td{background:#fafbfc}
.paper .idesc{font-size:11px;color:#6b7580;margin-top:2px;white-space:pre-line}
.paper .totals{width:300px;margin-left:auto;margin-top:14px;font-size:12.5px}
.paper .totals div{display:flex;justify-content:space-between;padding:5px 10px}
.paper .totals .gt{background:var(--a);color:#fff;font:700 16px 'Space Grotesk',Arial;border-radius:8px;padding:10px 12px;margin-top:4px}
.paper .totals .due{font-weight:700;color:#0b0b10;border-top:1px solid #e3e7ea;margin-top:4px}
.paper .totals .ph{font-size:10.5px;font-weight:700;color:#66707a;text-transform:uppercase;letter-spacing:.06em;padding-top:12px;padding-bottom:2px}
.paper .totals .pay{border-bottom:1px solid #eceff2}.paper .totals .pay span:last-child{white-space:nowrap}.paper .totals .pay i{font-style:normal;color:#66707a;margin-left:8px;font-size:11.5px}.paper .totals .pt{font-weight:600}
.paper .words{margin-top:12px;font-size:11.5px;color:#3a434c;font-style:italic}
.paper .notes{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:26px;font-size:11.5px;color:#4a545e;white-space:pre-line}
.paper .bank{background:#f6f8f9;border-radius:10px;padding:12px 14px;font-size:11.5px}
.paper .foot{position:absolute;left:0;right:0;bottom:0;padding:14px 48px;font-size:10.5px;color:#8a939d;display:flex;justify-content:space-between;border-top:1px solid #eef1f3;background:#fff}
.paper .stamp{position:absolute;top:208px;left:300px;transform:rotate(-9deg);border:3px solid var(--a);color:var(--a);font:800 24px 'Space Grotesk',Arial;padding:3px 14px;border-radius:9px;opacity:.85;letter-spacing:.1em}
.paper.t-corporate .stamp{top:330px}
.paper .stamp.od{border-color:#e5482c;color:#e5482c}
.paper .sig{margin-top:30px;text-align:right}
.paper .sig img{max-height:56px;max-width:180px}
.paper .sig .line{border-top:1px solid #9aa3ac;width:200px;margin-left:auto;padding-top:4px;font-size:11px;color:#6b7580}
.paper .qr{width:84px;height:84px;image-rendering:pixelated}
.paper .billto{font-size:12.5px;line-height:1.6}
.paper .billto b{font-size:14px;color:#0b0b10}
/* aurora */
.t-aurora .band{background:linear-gradient(120deg,var(--a),var(--ad));color:#fff;padding:34px 48px 30px;position:relative;overflow:hidden}
.t-aurora .band::after{content:"";position:absolute;right:-60px;top:-80px;width:260px;height:260px;border-radius:50%;background:rgba(255,255,255,.08)}
.t-aurora .band .co-name,.t-aurora .band .sm{color:#fff}.t-aurora .band .sm{opacity:.85}
.t-aurora .band .doc-t{color:#fff;font-size:34px}
.t-aurora .band .meta,.t-aurora .band .meta b{color:#fff}
.t-aurora .logo-box{background:#fff;border-radius:12px;padding:6px 10px;display:inline-block;margin-bottom:10px}
/* classic */
.t-classic{font-family:Georgia,'Times New Roman',serif}
.t-classic .doc-t{color:#0b0b10;font-family:Georgia,serif;font-weight:400;font-size:34px;letter-spacing:.12em}
.t-classic table.it th{background:#fff;color:#0b0b10;border-top:2px solid #0b0b10;border-bottom:2px solid #0b0b10}
.t-classic table.it tr:nth-child(even) td{background:#fff}
.t-classic .totals .gt{background:#fff;color:#0b0b10;border-top:2px solid #0b0b10;border-bottom:4px double #0b0b10;border-radius:0}
.t-classic .hr{height:3px;background:var(--a);margin:16px 0}
/* bold */
.t-bold .side{position:absolute;left:0;top:0;bottom:0;width:14px;background:var(--a)}
.t-bold .pad{padding-left:60px}
.t-bold .doc-t{font-size:56px;color:#0b0b10;line-height:.9}
.t-bold .doc-t span{color:var(--a)}
.t-bold table.it th{background:#0b0b10}
.t-bold .totals .gt{background:#0b0b10}
.t-bold .hl{background:var(--a2);border-radius:12px;padding:14px 16px}
/* minimal */
.t-minimal .doc-t{color:#0b0b10;font-weight:500;font-size:26px}
.t-minimal table.it th{background:#fff;color:#8a939d;border-bottom:1px solid #0b0b10;padding-left:0}
.t-minimal table.it td{padding-left:0}
.t-minimal table.it tr:nth-child(even) td{background:#fff}
.t-minimal .totals .gt{background:#fff;color:#0b0b10;border-top:1px solid #0b0b10;border-radius:0;padding-left:0}
.t-minimal .totals div{padding-left:0}
.t-minimal .dotline{height:1px;background:#e5e8eb;margin:22px 0}
/* elegant */
.t-elegant{background:#fffdf8}
.t-elegant .frame{position:absolute;inset:16px;border:1px solid var(--a5);border-radius:4px;pointer-events:none}
.t-elegant .frame::after{content:"";position:absolute;inset:4px;border:1px solid var(--a25)}
.t-elegant .center{text-align:center}
.t-elegant .doc-t{font-family:Georgia,serif;font-style:italic;font-weight:400;font-size:38px;color:var(--a)}
.t-elegant table.it th{background:transparent;color:var(--a);border-bottom:1px solid var(--a);border-top:1px solid var(--a)}
.t-elegant table.it tr:nth-child(even) td{background:transparent}
.t-elegant .foot{background:transparent;border:0}
/* corporate */
.t-corporate .top{display:grid;grid-template-columns:1fr auto;background:#0f1720;color:#fff}
.t-corporate .top .l{padding:28px 48px}.t-corporate .top .co-name{color:#fff}.t-corporate .top .sm{color:#c5ced8}
.t-corporate .top .r{background:var(--a);padding:28px 36px;min-width:260px}
.t-corporate .top .r .doc-t{color:#fff;font-size:26px}.t-corporate .top .r .meta{color:#fff;justify-content:start;text-align:left}.t-corporate .top .r .meta b{color:#fff}
.t-corporate table.it th{background:#0f1720}
.t-corporate .boxes{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:22px}
.t-corporate .boxes>div{border:1px solid #e3e7ea;border-radius:10px;padding:12px 14px}
/* packing slip & statement */
.paper .chk{width:16px;height:16px;border:1.5px solid #8a939d;border-radius:4px;display:inline-block}
.plan-b{margin-top:18px;break-inside:avoid}.paper table.it.plan{margin-top:6px}.paper table.it.plan td,.paper table.it.plan th{padding-top:5px;padding-bottom:5px}
/* thermal */
.thermal{background:#fff;color:#000;font-family:'Courier New',Consolas,monospace;box-shadow:0 20px 50px -20px rgba(0,0,0,.35);line-height:1.35}
.thermal *{box-sizing:border-box}
.thermal .c{text-align:center}.thermal .b{font-weight:700}
.thermal .lg{font-size:1.35em;font-weight:700}
.thermal hr{border:0;border-top:1px dashed #000;margin:5px 0}
.thermal hr.s{border-top-style:solid}
.thermal.raster{font-weight:600;-webkit-font-smoothing:none}.thermal.raster b,.thermal.raster .b,.thermal.raster .lg{font-weight:800}.thermal.raster hr{border-top-width:2px}
.thermal table{width:100%;border-collapse:collapse}
.thermal td{vertical-align:top;padding:1px 0}
.thermal .r{text-align:right;white-space:nowrap}
.thermal .row{display:flex;justify-content:space-between;gap:6px}
.thermal img.tl{max-width:60%;max-height:70px;display:block;margin:0 auto 4px;filter:grayscale(1) contrast(1.4)}
.thermal svg.bc{width:100%;height:auto;display:block}
.thermal .cut{border-top:1px dashed #999;text-align:center;font-size:9px;color:#999;margin-top:4px}
`;
IX.injectPaperCSS = () => { if (document.getElementById('paperCSS')) return; const st = document.createElement('style'); st.id = 'paperCSS'; st.textContent = css; document.head.appendChild(st); };

const fm = (v, doc) => IX.money(v, { sym: doc.symbol || IX.S.settings.symbol });
function coBlock(s, light) {
  const c = s.company;
  return `<div class="co-name">${esc(c.name)}</div>${c.tagline ? `<div class="sm">${esc(c.tagline)}</div>` : ''}
  <div class="sm">${[c.address, [c.city, c.country].filter(Boolean).join(', ')].filter(Boolean).map(esc).join('<br>')}
  ${c.phone ? '<br>' + esc(c.phone) : ''}${c.email ? ' · ' + esc(c.email) : ''}${c.website ? '<br>' + esc(c.website) : ''}
  ${c.taxNo ? `<br>${esc(s.taxLabel || 'Tax')} No: ${esc(c.taxNo)}` : ''}${c.regNo ? ` · Reg: ${esc(c.regNo)}` : ''}</div>`;
}
function partyBlock(doc, title) {
  const p = IX.party(doc);
  const ship = doc.shipTo && doc.shipTo.trim();
  return `<div class="flex" style="justify-content:flex-start;gap:40px"><div class="billto"><div class="lbl">${esc(title)}</div><b>${esc(p.name || '')}</b>${p.company ? '<br>' + esc(p.company) : ''}
    ${p.address ? '<br>' + esc(p.address).replace(/\n/g, '<br>') : ''}${p.city ? '<br>' + esc(p.city) : ''}${p.phone ? '<br>' + esc(p.phone) : ''}${p.email ? '<br>' + esc(p.email) : ''}${p.taxNo ? `<br>${esc(IX.S.settings.taxLabel)} No: ${esc(p.taxNo)}` : ''}</div>
    ${ship ? `<div class="billto"><div class="lbl">Ship To</div>${esc(ship).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
}
function metaRows(doc) {
  const t = IX.DOC_TYPES[doc.type]; const rows = [[`${t.label} No`, doc.number], ['Date', IX.fmtD(doc.date)]];
  if (doc.due && t.pay) rows.push(['Due Date', IX.fmtD(doc.due)]);
  if (doc.type === 'quote' && doc.due) rows[2] = ['Valid Until', IX.fmtD(doc.due)];
  if (doc.po) rows.push(['PO / Ref', doc.po]);
  if (doc.salesperson) rows.push(['Salesperson', doc.salesperson]);
  if (doc.payMethod) rows.push(['Payment', doc.payMethod]);
  for (const cf of doc.custom || []) if (cf.label && cf.value) rows.push([cf.label, cf.value]);
  return `<div class="meta">${rows.map(([a, b]) => `<span>${esc(a)}</span><b>${esc(b)}</b>`).join('')}</div>`;
}
function itemsTable(doc, c) {
  const s = IX.S.settings; const sh = { ...s.show, ...(doc.show || {}) };
  const hasDisc = sh.discountCol && (doc.items || []).some(i => IX.num(i.disc)); const hasTax = sh.taxCol && (doc.items || []).some(i => IX.taxRate(i.tax));
  const cols = [['#', ''], ['Description', ''], sh.qtyCol ? ['Qty', 'r'] : null, sh.unitCol ? ['Unit', ''] : null, ['Price', 'r'], hasDisc ? ['Disc', 'r'] : null, hasTax ? [s.taxLabel || 'Tax', 'r'] : null, ['Amount', 'r']].filter(Boolean);
  const rows = (doc.items || []).map((it, i) => {
    const l = c.lines[i]; const cells = [`<td>${i + 1}</td>`, `<td><b>${esc(it.name)}</b>${sh.sku && it.sku ? ` <span class="sm">(${esc(it.sku)})</span>` : ''}${it.desc ? `<div class="idesc">${esc(it.desc)}</div>` : ''}${IX.lineExtra(doc, it).map(x => `<div class="idesc">${esc(x)}</div>`).join('')}</td>`];
    if (sh.qtyCol) cells.push(`<td class="r">${IX.fmtN(it.qty, Number.isInteger(+it.qty) ? 0 : 2)}</td>`);
    if (sh.unitCol) cells.push(`<td>${esc(it.unit || '')}</td>`);
    cells.push(`<td class="r">${esc(fm(it.price, doc))}</td>`);
    if (hasDisc) cells.push(`<td class="r">${IX.num(it.disc) ? (it.discType === 'flat' ? esc(fm(it.disc, doc)) : IX.num(it.disc) + '%') : '–'}</td>`);
    if (hasTax) cells.push(`<td class="r">${IX.taxRate(it.tax) ? IX.taxRate(it.tax) + '%' : '–'}</td>`);
    cells.push(`<td class="r"><b>${esc(fm(l.total, doc))}</b></td>`);
    return `<tr>${cells.join('')}</tr>`;
  }).join('');
  return `<table class="it"><thead><tr>${cols.map(([h, cl]) => `<th class="${cl}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${cols.length}" style="text-align:center;color:#9aa3ac;padding:26px">No Items Yet</td></tr>`}</tbody></table>`;
}
/* every payment in date order; a bill settled in one go keeps its single "Paid" line */
IX.payList = doc => (doc.payments || []).filter(p => IX.num(p.amount)).map((p, i) => ({ p, i })).sort((a, b) => String(a.p.date || '').localeCompare(String(b.p.date || '')) || a.i - b.i).map(x => x.p);
IX.showPayList = (doc, c) => { const n = IX.payList(doc).length; return n > 1 || (n === 1 && c.due > 0.004); };
function totalsBlock(doc, c) {
  const s = IX.S.settings; const t = IX.DOC_TYPES[doc.type]; const r = [];
  r.push(['Subtotal', c.gross]);
  if (c.discount) r.push(['Discount', -c.discount]);
  for (const [k, v] of Object.entries(c.taxBy)) r.push([(doc.taxInclusive ?? s.taxInclusive) ? `${k} (Incl.)` : k, v]);
  for (const f of c.feeRows) r.push([f.name, f.amount]);
  if (c.ship) r.push(['Shipping', c.ship]);
  if (c.roundOff) r.push(['Round Off', c.roundOff]);
  let h = r.map(([a, b]) => `<div><span>${esc(a)}</span><span>${esc(fm(b, doc))}</span></div>`).join('');
  h += `<div class="gt"><span>Total</span><span>${esc(fm(c.total, doc))}</span></div>`;
  const list = t.pay && c.paid && IX.showPayList(doc, c) ? IX.payList(doc) : null;
  if (list) h += `<div class="ph"><span>Payments Received</span></div>` + list.map(p => `<div class="pay"><span>${esc(IX.fmtD(p.date))}${p.method ? `<i>${esc(p.method)}</i>` : ''}</span><span>${esc(fm(-IX.num(p.amount), doc))}</span></div>`).join('') + (list.length > 1 ? `<div class="pt"><span>Total Paid</span><span>${esc(fm(-c.paid, doc))}</span></div>` : '') + `<div class="due"><span>Balance Due</span><span>${esc(fm(c.due, doc))}</span></div>`;
  else if (t.pay && c.paid) h += `<div><span>Paid</span><span>${esc(fm(-c.paid, doc))}</span></div><div class="due"><span>Balance Due</span><span>${esc(fm(c.due, doc))}</span></div>`;
  return `<div class="totals">${h}</div>`;
}
function qrImg(doc, c) {
  if (!window.QRious) return '';
  const vl = IX.verifyLink && IX.verifyLink(doc);
  try { if (vl) return `<div style="text-align:center;display:inline-block"><img class="qr" alt="Check This Bill" src="${new QRious({ value: vl, size: 220, level: 'M' }).toDataURL()}"><div class="sm" style="font-size:9.5px">Scan To Check This Bill</div></div>`; const s = IX.S.settings; const txt = `${s.company.name}\n${IX.DOC_TYPES[doc.type].label} ${doc.number}\nDate ${doc.date}\nTotal ${fm(c.total, doc)}${c.paid ? `\nDue ${fm(c.due, doc)}` : ''}${s.bank.iban ? `\nIBAN ${s.bank.iban}` : ''}`;
    return `<img class="qr" alt="QR Code" src="${new QRious({ value: txt, size: 168, level: 'M' }).toDataURL()}">`; } catch (e) { return ''; }
}
function extras(doc, c) {
  const s = IX.S.settings; const sh = { ...s.show, ...(doc.show || {}) }; const t = IX.DOC_TYPES[doc.type]; const b = s.bank;
  const words = sh.words ? `<div class="words"><b>Amount In Words:</b> ${esc(IX.words(c.total))}</div>` : '';
  const bank = sh.bank && t.pay && (b.account || b.iban) ? `<div class="bank"><div class="lbl">Bank Details</div>${b.name ? esc(b.name) + '<br>' : ''}${b.title ? 'Title: ' + esc(b.title) + '<br>' : ''}${b.account ? 'A/C: ' + esc(b.account) + '<br>' : ''}${b.iban ? 'IBAN: ' + esc(b.iban) + '<br>' : ''}${b.swift ? 'SWIFT: ' + esc(b.swift) : ''}${b.note ? '<br>' + esc(b.note) : ''}</div>` : '';
  const notes = `${doc.plan && t.pay ? IX.planHTML(doc) : ''}<div class="notes">${doc.notes ? `<div><div class="lbl">Notes</div>${esc(doc.notes)}</div>` : '<div></div>'}${doc.terms ? `<div><div class="lbl">Terms & Conditions</div>${esc(doc.terms)}</div>` : '<div></div>'}</div>`;
  const sig = sh.signature ? `<div class="sig">${s.company.signature ? `<img src="${s.company.signature}" alt="Signature">` : '<div style="height:40px"></div>'}<div class="line">Authorized Signature</div></div>` : '';
  const qr = sh.qr ? qrImg(doc, c) : '';
  const msgTop = s.docs[doc.type]?.top ? `<div class="sm" style="margin-top:14px;white-space:pre-line">${esc(s.docs[doc.type].top)}</div>` : '';
  const msgBottom = s.docs[doc.type]?.bottom ? `<div class="sm" style="margin-top:14px;white-space:pre-line">${esc(s.docs[doc.type].bottom)}</div>` : '';
  return { words, bank, notes: notes + (IX.fbrQR ? IX.fbrQR(doc) : ''), sig, qr, msgTop, msgBottom };
}
function stamp(doc) {
  const s = IX.S.settings; if (!s.show.paidStamp) return ''; const st = IX.status(doc);
  if (st === 'paid' && IX.DOC_TYPES[doc.type].pay && IX.calc(doc).total > 0) return `<div class="stamp">PAID</div>`;
  if (st === 'overdue') return `<div class="stamp od">OVERDUE</div>`;
  if (st === 'void') return `<div class="stamp od">VOID</div>`;
  if (st === 'draft') return `<div class="stamp od" style="opacity:.35">DRAFT</div>`;
  return '';
}
function logo(s, cls = 'logo') { return s.show.logo && s.company.logo ? `<img class="${cls}" src="${s.company.logo}" alt="Logo">` : ''; }
function footer(doc) { const s = IX.S.settings; return `<div class="foot"><span>${esc(s.company.name)}${s.company.website ? ' · ' + esc(s.company.website) : ''}</span><span>${esc(doc.number)}</span></div>`; }

/* -------- main A4-style renderer -------- */
IX.paperHTML = (doc, opt = {}) => {
  IX.injectPaperCSS();
  const s = IX.S.settings; const c = IX.calc(doc); const t = IX.DOC_TYPES[doc.type];
  const tpl = opt.template || doc.template || s.template; const acc = doc.accent || s.accent;
  const [W, H] = IX.PAPERS[opt.paper || doc.paper || s.paper] || IX.PAPERS.A4;
  const title = (s.docs[doc.type]?.title || t.title);
  const x = extras(doc, c); const billTitle = t.sale ? 'Bill To' : 'Supplier';
  const style = `width:${W}px;min-height:${H}px;${IX.accentVars(acc)};font-family:${s.font === 'Inter' ? 'Inter,Arial' : esc(s.font)},sans-serif`;
  let body = '';
  if (tpl === 'aurora') body = `<div class="band"><div class="flex"><div>${s.company.logo && s.show.logo ? `<div class="logo-box">${logo(s)}</div>` : ''}${coBlock(s)}</div><div style="text-align:right"><div class="doc-t">${esc(title)}</div>${metaRows(doc)}</div></div></div>
    <div class="pad" style="padding-bottom:90px"><div class="flex">${partyBlock(doc, billTitle)}<div style="text-align:right"><div class="lbl">${t.pay ? 'Amount Due' : 'Total'}</div><div style="font:700 26px 'Space Grotesk',Arial;color:var(--a)">${esc(fm(t.pay ? c.due : c.total, doc))}</div>${x.qr}</div></div>
    ${x.msgTop}${itemsTable(doc, c)}<div class="flex" style="align-items:flex-start"><div style="flex:1;padding-top:14px">${x.bank}</div>${totalsBlock(doc, c)}</div>${x.words}${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  else if (tpl === 'classic') body = `<div class="pad" style="padding-bottom:90px"><div class="flex"><div>${logo(s)}<div style="margin-top:8px">${coBlock(s)}</div></div><div style="text-align:right"><div class="doc-t">${esc(title)}</div><div style="margin-top:10px">${metaRows(doc)}</div></div></div>
    <div class="hr"></div><div class="flex">${partyBlock(doc, billTitle)}${x.qr}</div>${x.msgTop}${itemsTable(doc, c)}<div class="flex" style="align-items:flex-start"><div style="flex:1;padding-top:14px">${x.bank}</div>${totalsBlock(doc, c)}</div>${x.words}${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  else if (tpl === 'bold') body = `<div class="side"></div><div class="pad" style="padding-bottom:90px"><div class="flex"><div class="doc-t">${esc(title.split(' ')[0])}<span>.</span></div><div style="text-align:right">${logo(s)}</div></div>
    <div class="flex" style="margin-top:26px"><div>${coBlock(s)}</div><div>${metaRows(doc)}</div></div>
    <div class="hl flex" style="margin-top:22px">${partyBlock(doc, billTitle)}<div style="text-align:right"><div class="lbl">${t.pay ? 'Amount Due' : 'Total'}</div><div style="font:700 30px 'Space Grotesk',Arial;color:#0b0b10">${esc(fm(t.pay ? c.due : c.total, doc))}</div>${doc.due ? `<div class="sm">Due ${esc(IX.fmtD(doc.due))}</div>` : ''}</div></div>
    ${x.msgTop}${itemsTable(doc, c)}<div class="flex" style="align-items:flex-start"><div style="flex:1;padding-top:14px">${x.bank}<div style="margin-top:10px">${x.qr}</div></div>${totalsBlock(doc, c)}</div>${x.words}${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  else if (tpl === 'minimal') body = `<div class="pad" style="padding:56px 60px 90px"><div class="flex"><div>${logo(s)}<div class="doc-t" style="margin-top:14px">${esc(title)} <span style="color:#9aa3ac">${esc(doc.number)}</span></div></div><div style="text-align:right">${coBlock(s)}</div></div>
    <div class="dotline"></div><div class="flex">${partyBlock(doc, billTitle)}<div>${metaRows(doc)}</div></div>${x.msgTop}${itemsTable(doc, c)}${totalsBlock(doc, c)}${x.words}<div class="dotline"></div><div class="flex"><div style="flex:1">${x.bank}</div>${x.qr}</div>${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  else if (tpl === 'elegant') body = `<div class="frame"></div><div class="pad" style="padding:60px 64px 90px"><div class="center">${s.company.logo && s.show.logo ? `<div style="display:flex;justify-content:center">${logo(s)}</div>` : ''}<div class="co-name" style="margin-top:8px;font-family:Georgia,serif;font-size:24px">${esc(s.company.name)}</div><div class="sm">${esc([s.company.address, s.company.city, s.company.phone, s.company.email].filter(Boolean).join(' · '))}</div><div class="doc-t" style="margin-top:18px">${esc(title.toLowerCase().replace(/\b\w/g, m => m.toUpperCase()))}</div></div>
    <div class="flex" style="margin-top:22px">${partyBlock(doc, billTitle)}<div>${metaRows(doc)}</div></div>${x.msgTop}${itemsTable(doc, c)}<div class="flex" style="align-items:flex-start"><div style="flex:1;padding-top:14px">${x.bank}<div style="margin-top:10px">${x.qr}</div></div>${totalsBlock(doc, c)}</div>${x.words}${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  else body = `<div class="top"><div class="l">${s.company.logo && s.show.logo ? `<div style="background:#fff;border-radius:10px;padding:6px 10px;display:inline-block;margin-bottom:10px">${logo(s)}</div>` : ''}${coBlock(s)}</div><div class="r"><div class="doc-t">${esc(title)}</div><div style="margin-top:10px">${metaRows(doc)}</div></div></div>
    <div class="pad" style="padding-bottom:90px"><div class="boxes"><div>${partyBlock(doc, billTitle)}</div><div><div class="lbl">${t.pay ? 'Balance Due' : 'Total'}</div><div style="font:700 24px 'Space Grotesk',Arial;color:var(--a)">${esc(fm(t.pay ? c.due : c.total, doc))}</div>${doc.due ? `<div class="sm">By ${esc(IX.fmtD(doc.due))}</div>` : ''}</div><div style="display:flex;justify-content:center;align-items:center">${x.qr || '<span class="sm">—</span>'}</div></div>
    ${x.msgTop}${itemsTable(doc, c)}<div class="flex" style="align-items:flex-start"><div style="flex:1;padding-top:14px">${x.bank}</div>${totalsBlock(doc, c)}</div>${x.words}${x.notes}${x.msgBottom}${x.sig}</div>${footer(doc)}`;
  return `<div class="paper t-${tpl}" style="${style}">${stamp(doc)}${body}</div>`;
};

/* -------- packing slip -------- */
IX.packingHTML = (doc) => {
  IX.injectPaperCSS(); const s = IX.S.settings; const [W, H] = IX.PAPERS[s.paper] || IX.PAPERS.A4; const acc = doc.accent || s.accent;
  const rows = (doc.items || []).map((it, i) => `<tr><td>${i + 1}</td><td><b>${esc(it.name)}</b>${it.sku ? ` <span class="sm">${esc(it.sku)}</span>` : ''}${it.desc ? `<div class="idesc">${esc(it.desc)}</div>` : ''}${IX.lineExtra(doc, it).slice(0, 1).map(x => `<div class="idesc">${esc(x)}</div>`).join('')}</td><td class="r">${IX.fmtN(it.qty, 0)}</td><td>${esc(it.unit || '')}</td><td class="r"><span class="chk"></span></td></tr>`).join('');
  const qty = (doc.items || []).reduce((a, i) => a + IX.num(i.qty), 0);
  return `<div class="paper t-aurora" style="width:${W}px;min-height:${H}px;${IX.accentVars(acc)}"><div class="band"><div class="flex"><div>${coBlock(s)}</div><div style="text-align:right"><div class="doc-t">PACKING SLIP</div><div class="meta"><span>Order</span><b>${esc(doc.number)}</b><span>Date</span><b>${esc(IX.fmtD(doc.date))}</b></div></div></div></div>
  <div class="pad"><div class="flex">${partyBlock(doc, 'Deliver To')}</div><table class="it"><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th>Unit</th><th class="r">Packed</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="totals"><div class="gt"><span>Total Quantity</span><span>${IX.fmtN(qty, 0)}</span></div></div>
  <div class="flex" style="margin-top:60px"><div class="sig" style="text-align:left"><div class="line" style="margin-left:0">Packed By</div></div><div class="sig"><div class="line">Received By (Name & Signature)</div></div></div></div>${footer(doc)}</div>`;
};

/* -------- customer statement -------- */
IX.statementHTML = (party, from, to) => {
  IX.injectPaperCSS(); const s = IX.S.settings; const [W, H] = IX.PAPERS[s.paper] || IX.PAPERS.A4;
  const docs = IX.S.docs.filter(d => d.partyId === party.id && ['invoice', 'receipt', 'credit'].includes(d.type) && !d.void && d.status !== 'draft');
  const ev = [];
  let opening = 0;
  for (const d of docs) {
    const c = IX.calc(d); const sign = d.type === 'credit' ? -1 : 1;
    if (d.date < from) opening += sign * c.total; else if (d.date <= to) ev.push({ date: d.date, ref: d.number, desc: IX.DOC_TYPES[d.type].label, debit: sign > 0 ? c.total : 0, credit: sign < 0 ? c.total : 0 });
    for (const p of d.payments || []) { const a = IX.num(p.amount) * sign; if (p.date < from) opening -= a; else if (p.date <= to) ev.push({ date: p.date, ref: d.number, desc: 'Payment' + (p.method ? ' · ' + p.method : ''), debit: sign < 0 ? IX.num(p.amount) : 0, credit: sign > 0 ? IX.num(p.amount) : 0 }); }
  }
  ev.sort((a, b) => a.date.localeCompare(b.date));
  let bal = opening;
  const rows = ev.map(e => { bal += e.debit - e.credit; return `<tr><td>${esc(IX.fmtD(e.date))}</td><td>${esc(e.ref)}</td><td>${esc(e.desc)}</td><td class="r">${e.debit ? esc(IX.money(e.debit)) : ''}</td><td class="r">${e.credit ? esc(IX.money(e.credit)) : ''}</td><td class="r"><b>${esc(IX.money(bal))}</b></td></tr>`; }).join('');
  return `<div class="paper t-aurora" style="width:${W}px;min-height:${H}px;${IX.accentVars(s.accent)}"><div class="band"><div class="flex"><div>${s.company.logo && s.show.logo ? `<div class="logo-box">${logo(s)}</div>` : ''}${coBlock(s)}</div><div style="text-align:right"><div class="doc-t">STATEMENT</div><div class="meta"><span>From</span><b>${esc(IX.fmtD(from))}</b><span>To</span><b>${esc(IX.fmtD(to))}</b></div></div></div></div>
  <div class="pad"><div class="flex"><div class="billto"><div class="lbl">Statement For</div><b>${esc(party.name)}</b>${party.address ? '<br>' + esc(party.address) : ''}${party.phone ? '<br>' + esc(party.phone) : ''}</div><div style="text-align:right"><div class="lbl">Closing Balance</div><div style="font:700 28px 'Space Grotesk',Arial;color:var(--a)">${esc(IX.money(bal))}</div></div></div>
  <table class="it"><thead><tr><th>Date</th><th>Ref</th><th>Description</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody><tr><td colspan="5"><i>Opening Balance</i></td><td class="r"><b>${esc(IX.money(opening))}</b></td></tr>${rows}</tbody></table>
  <div class="words" style="margin-top:18px">Please review this statement and contact us within 7 days regarding any discrepancy.</div></div>${footer({ number: 'Statement · ' + party.name })}</div>`;
};

/* -------- thermal receipt (58 / 80 / custom mm, auto height) -------- */
IX.thermalWidthMM = () => { const t = IX.S.settings.thermal; return t.width === 'custom' ? IX.num(t.customWidth) || 72 : IX.num(t.width) || 80; };
IX.thermalHTML = (doc) => {
  IX.injectPaperCSS(); const s = IX.S.settings; const th = s.thermal; const c = IX.calc(doc); const t = IX.DOC_TYPES[doc.type];
  const wmm = IX.thermalWidthMM(); const marg = IX.num(th.margin);
  const fs = IX.num(th.font) || (wmm <= 58 ? 10 : 12);
  const wpx = Math.round(wmm * MM);
  const p = IX.party(doc);
  const items = (doc.items || []).map((it, i) => { const l = c.lines[i];
    return `<tr><td colspan="2"><b>${esc(it.name)}</b></td></tr><tr><td>${IX.fmtN(it.qty, Number.isInteger(+it.qty) ? 0 : 2)} ${esc(it.unit || '')} × ${esc(IX.fmtN(it.price))}${IX.num(it.disc) ? ` (-${it.discType === 'flat' ? IX.fmtN(it.disc) : it.disc + '%'})` : ''}</td><td class="r">${esc(IX.fmtN(l.total))}</td></tr>${IX.lineExtra(doc, it).map(x => `<tr><td colspan="2" style="font-size:.9em;word-break:break-word">${esc(x)}</td></tr>`).join('')}`; }).join('');
  const r = (a, b, cls = '') => `<div class="row ${cls}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  let tot = r('Subtotal', IX.fmtN(c.gross));
  if (c.discount) tot += r('Discount', '-' + IX.fmtN(c.discount));
  for (const [k, v] of Object.entries(c.taxBy)) tot += r(k, IX.fmtN(v));
  for (const f of c.feeRows) tot += r(f.name, IX.fmtN(f.amount));
  if (c.ship) tot += r('Delivery', IX.fmtN(c.ship));
  if (c.roundOff) tot += r('Round Off', IX.fmtN(c.roundOff));
  let bc = '';
  if (th.barcode && window.JsBarcode) { try { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); JsBarcode(svg, doc.number, { format: 'CODE128', width: wmm <= 58 ? 1.2 : 1.6, height: 38, displayValue: true, fontSize: 11, margin: 0 }); svg.setAttribute('class', 'bc'); bc = svg.outerHTML; } catch (e) {} }
  const lastPay = (doc.payments || []).slice(-1)[0];
  return `<div class="thermal" style="width:${wpx}px;padding:${Math.round(marg * MM)}px;font-size:${fs}px">
    ${th.logo && s.company.logo ? `<img class="tl" src="${s.company.logo}" alt="">` : ''}
    <div class="c lg">${esc(s.company.name)}</div>
    <div class="c">${esc([s.company.address, s.company.city].filter(Boolean).join(', '))}</div>
    ${s.company.phone ? `<div class="c">Tel: ${esc(s.company.phone)}</div>` : ''}${s.company.taxNo ? `<div class="c">${esc(s.taxLabel)} No: ${esc(s.company.taxNo)}</div>` : ''}
    ${th.header ? `<div class="c" style="white-space:pre-line">${esc(th.header)}</div>` : ''}
    <hr class="s"><div class="c b">${esc(s.docs[doc.type]?.title || t.title)}</div><hr>
    ${r('No', doc.number)}${r('Date', IX.fmtD(doc.date, 'DD/MM/YYYY') + ' ' + new Date(doc.createdAt || Date.now()).toTimeString().slice(0, 5))}
    ${p && p.name ? r(t.sale ? 'Customer' : 'Supplier', p.name) : ''}${doc.salesperson ? r('Cashier', doc.salesperson) : ''}
    <hr><table>${items}</table><hr>${tot}<hr class="s">
    <div class="row lg"><span>TOTAL</span><span>${esc(IX.money(c.total))}</span></div><hr class="s">
    ${t.pay && c.paid && IX.showPayList(doc, c) ? '<div class="b">Payments Received</div>' + IX.payList(doc).map(p => r(IX.fmtD(p.date, 'DD/MM/YYYY') + (p.method ? ' ' + p.method : ''), '-' + IX.fmtN(p.amount))).join('') + '<hr>' + r('Total Paid', IX.fmtN(c.paid)) + r('Balance Due', IX.fmtN(c.due), 'b') : t.pay && c.paid ? r('Paid' + (lastPay?.method ? ' (' + lastPay.method + ')' : ''), IX.fmtN(c.paid)) + (doc.tendered ? r('Tendered', IX.fmtN(doc.tendered)) + r('Change', IX.fmtN(Math.max(0, IX.num(doc.tendered) - c.total))) : '') + (c.due > .004 ? r('Balance', IX.fmtN(c.due), 'b') : '') : ''}
    ${doc.plan && t.pay ? IX.planHTML(doc, true) : ''}${s.show.words ? `<div style="margin-top:4px;font-size:.88em">${esc(IX.words(c.total))}</div>` : ''}
    ${doc.notes ? `<hr><div style="white-space:pre-line">${esc(doc.notes)}</div>` : ''}
    ${bc ? `<div style="margin-top:6px">${bc}</div>` : ''}
    ${IX.fbrQR ? IX.fbrQR(doc) : ''}${IX.verifyLink && IX.verifyLink(doc) && window.QRious ? `<div class="c" style="margin-top:8px"><img alt="" src="${new QRious({ value: IX.verifyLink(doc), size: 200, level: 'M' }).toDataURL()}" style="width:104px;height:104px"><div style="font-size:.85em">Scan To Check This Bill</div></div>` : ''}
    <hr><div class="c" style="white-space:pre-line">${esc(th.footer || '')}</div>
    <div class="c" style="font-size:.8em;margin-top:4px">Powered By INVOXA · NEXORA LLC</div>
    ${'<br>'.repeat(Math.max(0, IX.num(th.cutLines)))}
  </div>`;
};

/* -------- measure + print/pdf plumbing -------- */
IX.renderOff = (html) => { const r = document.getElementById('renderRoot'); r.innerHTML = html; return r.firstElementChild; };
IX.thermalHeightMM = (el) => Math.ceil(el.getBoundingClientRect().height / MM) + 2;

let pageStyle = null;
IX.printHTML = async (html, kind = 'a4') => {
  // build print root with correct @page (thermal: exact width, auto-measured height)
  const pr = document.getElementById('printRoot'); pr.innerHTML = html;
  pageStyle && pageStyle.remove(); pageStyle = document.createElement('style');
  if (kind === 'thermal') {
    const el = IX.renderOff(html); await new Promise(r => setTimeout(r, 60));
    const h = IX.thermalHeightMM(el); const w = IX.thermalWidthMM();
    pageStyle.textContent = `@page{size:${w}mm ${h}mm;margin:0}@media print{html,body{width:${w}mm;margin:0;background:#fff}#printRoot .thermal{width:${w}mm!important;box-shadow:none}}`;
  } else {
    const p = IX.PAPERS[IX.S.settings.paper] || IX.PAPERS.A4;
    pageStyle.textContent = `@page{size:${p[2]};margin:0}@media print{html,body{margin:0;background:#fff}#printRoot .paper{width:100%!important;min-height:auto!important}}`;
  }
  document.head.appendChild(pageStyle);
  // desktop app window → native print dialog
  try {
    const desk = window.claude && window.claude.use ? await window.claude.use('desktop') : null;
    if (desk && desk.window && desk.window.print) { await desk.window.print(); return true; }
  } catch (e) { if (e && String(e.message || '').startsWith('EBUSY')) { IX.toast('Click Inside The App Window, Then Print Again.', 'err'); return false; } }
  // a normal browser tab can print; the sandboxed preview frame cannot
  const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  if (!framed) { window.print(); return true; }
  return null; // caller falls back to PDF
};

IX.pdfBlob = async (html, kind = 'a4') => {
  await IX.need('h2c', 'pdf');
  const el = IX.renderOff(html);
  await Promise.all([...el.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const canvas = await html2canvas(el, { scale: kind === 'thermal' ? 3 : 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const { jsPDF } = window.jspdf;
  let pdf;
  if (kind === 'thermal') {
    const w = IX.thermalWidthMM(); const h = canvas.height / canvas.width * w;
    pdf = new jsPDF({ unit: 'mm', format: [w, Math.max(h, 30)], orientation: 'portrait' });
    pdf.addImage(canvas.toDataURL('image/jpeg', .95), 'JPEG', 0, 0, w, h);
  } else {
    const key = IX.S.settings.paper; const fmt = key === 'Letter' ? 'letter' : key === 'Legal' ? 'legal' : key === 'A5' ? 'a5' : 'a4';
    pdf = new jsPDF({ unit: 'pt', format: fmt }); const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
    const pageH = Math.floor(canvas.width * ph / pw); let y = 0, page = 0;
    while (y < canvas.height - 4) {
      const sh = Math.min(pageH, canvas.height - y); const pc = document.createElement('canvas'); pc.width = canvas.width; pc.height = pageH;
      const cx = pc.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, pc.width, pc.height); cx.drawImage(canvas, 0, y, canvas.width, sh, 0, 0, canvas.width, sh);
      if (page) pdf.addPage(); pdf.addImage(pc.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, pw, ph); y += pageH; page++;
    }
  }
  document.getElementById('renderRoot').innerHTML = '';
  return pdf.output('blob');
};
IX.toPDF = async (html, filename, kind = 'a4') => {
  try { await IX.need('h2c', 'pdf'); } catch (e) { IX.toast('PDF Engine Could Not Load — Check Your Connection.', 'err'); return false; }
  return IX.saveFile(filename, await IX.pdfBlob(html, kind), 'application/pdf');
};
}
