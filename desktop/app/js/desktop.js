/* INVOXA desktop layer: PC file storage, direct (silent) printing, native PDF + save dialogs, printer settings */
{
const IX = window.IX; const N = window.native;
if (N) {
  IX.native = true;
  document.documentElement.classList.add('native');
  /* window controls live inside the app bar (no Windows title-bar buttons over the app) */
  if (N.waOpen) document.addEventListener('click', e => { const a = e.target.closest('[data-wanav]'); if (a) { e.preventDefault(); document.body.classList.remove('nav-open'); N.waOpen(null); } });
  if (N.winMin) {
    const box = document.createElement('div'); box.className = 'winctl';
    box.innerHTML = `<button data-w="min" title="Minimise" aria-label="Minimise"><svg viewBox="0 0 24 24"><path d="M6 12h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      <button data-w="full" title="Full Screen (F11)" aria-label="Full Screen"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button data-w="close" class="x" title="Close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;
    const place = () => { const tr = document.querySelector('#top .top-r'); if (tr && !tr.contains(box)) tr.appendChild(box); };
    place(); document.addEventListener('DOMContentLoaded', place);
    box.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w; if (w === 'min') N.winMin(); else if (w === 'full') N.winFull(); else N.winClose(); };
    const mark = v => document.documentElement.classList.toggle('fullscr', !!v);
    N.onFull && N.onFull(mark); N.winIsFull && N.winIsFull().then(mark);
  }
  const { $, $$, esc } = IX;

  /* ---- storage: one JSON file in the app's data folder (+ daily auto-backups in Documents\INVOXA\Backups) ---- */
  const Store = IX.Store;
  Store.loadLocal = function () {
    try {
      let raw = N.loadData(IX.book);
      if (!raw && IX.book === 'main') { raw = localStorage.getItem('invoxa.v1') || ''; }
      if (!raw) return false;
      const d = JSON.parse(raw);
      IX.S.settings = IX.deepMerge(IX.defaultSettings(), d.settings || {});
      const pc = IX.S.settings.printers || (IX.S.settings.printers = {});
      if (!pc.directV134) { pc.silentA4 = true; pc.silentThermal = true; if (pc.autoPdf === undefined) pc.autoPdf = true; pc.directV134 = true; } // 1.3.4: print without dialogs by default
      for (const k of IX.KINDS) IX.S[k] = Array.isArray(d[k]) ? d[k] : [];
      return true;
    } catch (e) { return false; }
  };
  Store.saveLocal = function () {
    clearTimeout(this._lt);
    this._lt = setTimeout(async () => { const ok = await N.saveData(JSON.stringify(IX.S), IX.book); if (!ok) IX.toast('Could Not Save To Disk — Check Free Space.', 'err'); }, 700);
  };
  window.addEventListener('beforeunload', () => { try { N.saveData(JSON.stringify(IX.S), IX.book); } catch (e) {} });

  /* ---- files: real Windows "Save As" dialog ---- */
  const toBytes = async (data) => data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer) : new TextEncoder().encode(String(data));
  IX.saveFile = async (filename, data) => {
    const r = await N.saveFile(filename, await toBytes(data));
    if (r && r.ok) { savedToast(r.path); return true; }
    return false;
  };
  function savedToast(p) {
    IX.toast('Saved: ' + p.split(/[\\/]/).pop());
    const last = document.querySelector('#toasts .toast:last-child');
    if (last) { const b = document.createElement('button'); b.className = 'btn sm'; b.textContent = 'Show In Folder'; b.style.marginLeft = 'auto'; b.onclick = () => N.showFile(p); last.appendChild(b); }
  }

  /* one print/PDF job at a time: they share the hidden print page */
  let jobChain = Promise.resolve();
  const queued = (fn) => (...a) => { const run = jobChain.then(() => fn(...a)); jobChain = run.catch(() => {}); return run; };

  /* ---- page setup shared by print + PDF ---- */
  let pageStyle = null;
  async function stage(html, kind) {
    const pr = document.getElementById('printRoot'); pr.innerHTML = html;
    await Promise.all([...pr.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    pageStyle && pageStyle.remove(); pageStyle = document.createElement('style');
    let dims;
    if (kind === 'thermal') {
      const el = IX.renderOff(html); await new Promise(r => requestAnimationFrame(() => r()));
      const h = IX.thermalHeightMM(el); const w = IX.thermalWidthMM(); document.getElementById('renderRoot').innerHTML = '';
      pageStyle.textContent = `@page{size:${w}mm ${h}mm;margin:0}@media print{html,body{width:${w}mm;margin:0;background:#fff!important}#printRoot .thermal{width:${w}mm!important;box-shadow:none!important}}`;
      dims = { widthMM: w, heightMM: h };
    } else {
      const key = IX.S.settings.paper || 'A4'; const p = IX.PAPERS[key] || IX.PAPERS.A4;
      pageStyle.textContent = `@page{size:${p[2]};margin:0}@media print{html,body{margin:0;background:#fff!important}#printRoot .paper{width:100%!important;min-height:auto!important;box-shadow:none!important}}`;
      dims = { pageSize: key };
    }
    document.head.appendChild(pageStyle);
    await new Promise(r => setTimeout(r, 80));
    return dims;
  }

  /* ---- thermal receipt -> ESC/POS raster (exact length, auto cut, works with every POS-58/80 printer) ---- */
  IX.thermalESCPOS = async (html, copies = 1) => {
    await IX.need('h2c');
    const E = window.ESCPOS; const th = IX.S.settings.thermal;
    const dots = E.printableDots(IX.thermalWidthMM());
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:0;top:0;z-index:-9999;pointer-events:none;background:#fff';
    box.innerHTML = html; document.body.appendChild(box);
    try {
      const el = box.firstElementChild; el.style.boxShadow = 'none'; el.classList.add('raster');
      await Promise.all([...box.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await new Promise(r => requestAnimationFrame(() => r()));
      const shot = await window.html2canvas(el, { scale: dots / el.offsetWidth, backgroundColor: '#ffffff', logging: false, useCORS: true });
      const c = document.createElement('canvas'); c.width = dots; c.height = Math.max(1, Math.round(shot.height * dots / shot.width));
      const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.imageSmoothingQuality = 'high'; x.drawImage(shot, 0, 0, c.width, c.height);
      const img = x.getImageData(0, 0, c.width, c.height);
      const feed = Math.max(3, IX.num(th.cutLines) + 2);
      return E.encode(img.data, c.width, c.height, { feedLines: feed, cut: th.autoCut !== false, copies, drawer: !!th.drawer });
    } finally { box.remove(); }
  };
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

  /* ---- direct printing (silent to the chosen printer, or the Windows dialog) ---- */
  IX.printHTML = queued(async (html, kind = 'a4', copies = 1) => {
    const s = IX.S.settings; const pc = s.printers || {};
    const thermal = kind === 'thermal';
    copies = Math.max(1, Math.round(copies || 1));
    if (thermal && pc.thermalMode !== 'driver' && N.printRaw) {
      try {
        const job = await IX.thermalESCPOS(html, copies);
        const r = await N.printRaw({ deviceName: pc.thermal || undefined, data: b64(job.data) });
        if (r.ok) { IX.toast(`Receipt Printed On ${r.printer}`); return true; }
        IX.toast('Receipt Printing Failed: ' + (r.reason || 'Unknown Error') + '. Check The Printer In Settings → Printers & PC.', 'err');
        return false;
      } catch (x) { IX.toast('Receipt Printing Failed: ' + (x && x.message || x), 'err'); return false; }
    }
    if (copies > 1) html = Array(copies).fill(html).join('<div style="page-break-after:always"></div>');
    const dims = await stage(html, kind);
    const silent = thermal ? pc.silentThermal !== false : pc.silentA4 !== false;
    const deviceName = thermal ? pc.thermal : pc.a4;
    const r = await N.print({ ...dims, silent: !!(silent && deviceName), deviceName: deviceName || undefined, copies: 1 });
    if (r.ok) { IX.toast(silent && deviceName ? `Printed On ${deviceName}` : 'Sent To Printer'); return true; }
    if (r.reason && !/cancel/i.test(r.reason)) IX.toast('Printing Failed: ' + r.reason, 'err');
    return false;
  });

  /* ---- crisp vector PDFs from Chromium's own engine ---- */
  IX.toPDF = queued(async (html, filename, kind = 'a4') => {
    const dims = await stage(html, kind);
    const r = await N.pdf({ ...dims, name: filename });
    if (r.ok) { savedToast(r.path); return true; }
    if (r.error) IX.toast('PDF Failed: ' + r.error, 'err');
    return false;
  });

  /* ---- automatic PDF copies: every saved document goes to one folder, sorted by type and month ---- */
  const docPDFTarget = (d) => {
    const T = IX.DOC_TYPES; const t = T[d.type] || { label: 'Document' };
    const folder = (t.label || 'Document').replace(/(?<!s)$/, 's');
    const month = String(d.date || IX.today()).slice(0, 7);
    const party = (IX.party(d) || {}).name;
    return { subdir: `${folder}/${month}`, name: [d.number, party].filter(Boolean).join(' - ') };
  };
  IX.savePDFCopy = queued(async (d, { quiet = false } = {}) => {
    const pc = IX.S.settings.printers || {};
    const kind = d.type === 'receipt' ? 'thermal' : 'a4';
    const dims = await stage(kind === 'thermal' ? IX.thermalHTML(d) : IX.paperHTML(d), kind);
    const r = await N.pdf({ ...dims, auto: true, baseDir: pc.pdfDir || '', ...docPDFTarget(d) });
    if (!r.ok) { IX.toast('PDF Copy Not Saved: ' + (r.error || 'Unknown Error'), 'err'); return null; }
    if (!quiet) savedToast(r.path);
    return r.path;
  });
  /* ---- Send On WhatsApp: make the files, open WhatsApp inside INVOXA with the customer's chat and add them ---- */
  const waPDF = queued(async (f) => { const dims = await stage(f.html, 'a4'); return N.pdf({ ...dims, auto: true, baseDir: '', subdir: 'WhatsApp', name: f.name }); });
  IX.waDesktop = async (d, files, num, text) => {
    const paths = [];
    for (const f of files) {
      const r = f.kind === 'slip' ? await N.waSave(f.name, new Uint8Array(await (await IX.slipPNG(d)).arrayBuffer())) : await waPDF(f);
      if (!r || !r.ok) throw new Error((r && r.error) || 'File Could Not Be Saved'); paths.push(r.path);
    }
    await N.waOpen({ paths, phone: num, text }); return true;
  };
  IX.autoPDF = async (d) => { const pc = IX.S.settings.printers || {}; if (pc.autoPdf === false || !d || d.status === 'draft') return null; return IX.savePDFCopy(d, { quiet: true }); };
  // "Download PDF" on a document: straight into the PDF folder, no dialog
  IX.pdfDoc = (d, kind = 'a4') => kind === 'thermal' ? IX.toPDF(IX.thermalHTML(d), `${d.number}-Thermal.pdf`, 'thermal') : IX.savePDFCopy(d);

  /* ---- A4 print on a receipt-only setup: print the receipt layout instead of feeding an A4 page into a roll ---- */
  let printerList = null;
  IX.receiptOnlyTarget = async () => {
    const pc = IX.S.settings.printers || {};
    if (!pc.thermal) return false;
    if (pc.a4 && pc.a4 !== pc.thermal) return false;
    if (pc.a4 === pc.thermal) return true;
    try { printerList = printerList || await N.printers(); } catch (e) { printerList = []; }
    const def = (printerList.find(p => p.isDefault) || {}).name;
    return !def || def === pc.thermal;
  };

  /* warm up in the background: printer list and receipt engine are ready before the first Print click */
  setTimeout(() => { try { N.printers().then(l => { printerList = l; }).catch(() => {}); IX.need('h2c').catch(() => {}); } catch (e) {} }, 2500);

  /* ---- Settings → Printers & PC ---- */
  IX.SETTINGS_TABS.splice(4, 0, ['printers', 'Printers & PC']);
  IX.SETTINGS_PANES.printers = async (el) => {
    const s = IX.S.settings; s.printers = s.printers || {}; const pc = s.printers;
    el.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Printers</h3><div class="dim" style="font-size:13px;margin-top:4px">Pick A Printer Once — INVOXA Prints Straight To It Without Asking.</div></div><button class="btn sm" id="pref">Refresh List</button></div>
      <div class="f" style="margin-bottom:14px"><label>Default Print Format <span class="dim" style="font-weight:500">(What The Print Button Uses — No Switching Needed)</span></label><div class="seg" id="pdk"><button data-k="thermal">Thermal Receipt</button><button data-k="a4">A4 Invoice</button></div></div>
      <div class="fg c2"><div class="f"><label>Thermal Receipt Printer</label><select class="in" id="pth"></select></div><div class="f"><label>A4 / Document Printer</label><select class="in" id="pa4"></select></div>
      <div class="f"><label>Receipt Print Method</label><select class="in" id="pmode"><option value="escpos">Direct ESC/POS (Recommended For POS-58 / POS-80)</option><option value="driver">Windows Printer Driver</option></select></div><div class="f"><label>&nbsp;</label><label class="switch"><input type="checkbox" id="pcut">Cut Paper After Each Receipt</label></div>
      <label class="switch"><input type="checkbox" id="pdrw">Open Cash Drawer After Each Receipt</label><span></span>
      <label class="switch"><input type="checkbox" id="sth">Print Receipts Silently (No Dialog)</label><label class="switch"><input type="checkbox" id="sa4">Print A4 Documents Straight To The Printer (No Dialog)</label></div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="tth"><svg class="i"><use href="#i-receipt"/></svg>Test Thermal Print</button><button class="btn" id="ta4"><svg class="i"><use href="#i-print"/></svg>Test A4 Print</button></div>
      <p class="dim" style="font-size:13px">Direct ESC/POS Sends The Receipt Straight To The Printer As An Image, So It Prints Exactly As Shown, Stops Right After The Receipt And Cuts. Use Windows Printer Driver Only If Your Printer Is Not An ESC/POS Receipt Printer. Paper Width, Font, Header, Footer And Auto-Print Are In Settings → Thermal Printer.</p></div>
      <div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Automatic PDF Copies</h3><div class="dim" style="font-size:13px;margin-top:4px">Every Invoice, Receipt And Quotation You Save Is Also Saved As A PDF, Sorted By Type And Month. No Save Window.</div></div></div>
      <label class="switch"><input type="checkbox" id="apdf">Save A PDF Copy Automatically Every Time A Document Is Saved</label>
      <div class="sum-box" style="margin-top:12px"><div><span class="muted">PDF Folder</span><span id="pdir" style="font-size:12px;text-align:right;overflow-wrap:anywhere"></span></div></div>
      <div class="row" style="margin-top:12px"><button class="btn" id="pdch">Change Folder</button><button class="btn" id="pdop">Open PDF Folder</button><button class="btn sm" id="pdrs">Use Default Folder</button></div></div>
      <div class="card"><div class="card-h"><div><h3>Data On This PC</h3><div class="dim" style="font-size:13px;margin-top:4px">Everything Is Saved On This Computer. A Backup Copy Is Made Automatically Every Day (Last 30 Days Kept).</div></div></div>
      <div class="sum-box" id="pinfo"></div><div class="row" style="margin-top:12px"><button class="btn" id="odata">Open Data Folder</button><button class="btn" id="obak">Open Auto-Backups Folder</button></div></div>`;
    const showDir = async () => { $('#pdir', el).textContent = pc.pdfDir || await N.pdfDefaultDir(); };
    $('#apdf', el).checked = pc.autoPdf !== false;
    $('#apdf', el).onchange = () => { pc.autoPdf = $('#apdf', el).checked; IX.save('settings', s, true); IX.flash && IX.flash(); };
    $('#pdch', el).onclick = async () => { const d = await N.pdfPickDir(); if (d) { pc.pdfDir = d; IX.save('settings', s, true); showDir(); IX.toast('PDF Folder Changed'); } };
    $('#pdop', el).onclick = () => N.pdfOpenDir(pc.pdfDir || '');
    $('#pdrs', el).onclick = () => { pc.pdfDir = ''; IX.save('settings', s, true); showDir(); };
    showDir();
    const info = await N.info();
    $('#pinfo', el).innerHTML = `<div><span class="muted">Version</span><b>INVOXA ${esc(info.version)}</b></div><div><span class="muted">Data File</span><span style="font-size:12px;text-align:right;overflow-wrap:anywhere">${esc(info.dataFile)}</span></div><div><span class="muted">Auto-Backups</span><span style="font-size:12px;text-align:right;overflow-wrap:anywhere">${esc(info.backupDir)}</span></div>`;
    const fill = async () => {
      const list = await N.printers(); const def = (list.find(p => p.isDefault) || {}).name || '';
      const opts = sel => `<option value="">Windows Default${def ? ' (' + esc(def) + ')' : ''}</option>` + list.map(p => `<option value="${esc(p.name)}" ${p.name === sel ? 'selected' : ''}>${esc(p.display)}</option>`).join('');
      $('#pth', el).innerHTML = opts(pc.thermal); $('#pa4', el).innerHTML = opts(pc.a4);
      if (!list.length) IX.toast('No Printers Found — Install Your Printer Driver In Windows First.', 'err');
    };
    const save = () => { pc.thermalMode = $('#pmode', el).value; s.thermal.autoCut = $('#pcut', el).checked; s.thermal.drawer = $('#pdrw', el).checked; $('#sth', el).closest('label').hidden = pc.thermalMode !== 'driver'; pc.thermal = $('#pth', el).value; pc.a4 = $('#pa4', el).value; pc.silentThermal = $('#sth', el).checked; pc.silentA4 = $('#sa4', el).checked; IX.save('settings', s, true); IX.flash && IX.flash(); };
    $('#pmode', el).value = pc.thermalMode === 'driver' ? 'driver' : 'escpos'; $('#pcut', el).checked = s.thermal.autoCut !== false; $('#pdrw', el).checked = !!s.thermal.drawer; $('#sth', el).closest('label').hidden = $('#pmode', el).value !== 'driver';
    $('#sth', el).checked = pc.silentThermal !== false; $('#sa4', el).checked = pc.silentA4 !== false;
    ['#pth', '#pa4', '#sth', '#sa4', '#pmode', '#pcut', '#pdrw'].forEach(id => $(id, el).onchange = save);
    { const paintK = () => $$('#pdk button', el).forEach(b => b.classList.toggle('on', b.dataset.k === IX.defaultPrintKind())); paintK();
      $('#pdk', el).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; pc.defaultKind = b.dataset.k; IX.save('settings', s, true); paintK(); IX.toast('Print Button Now Uses ' + (b.dataset.k === 'thermal' ? 'Thermal Receipt' : 'A4 Invoice')); }; }
    $('#pref', el).onclick = fill;
    $('#odata', el).onclick = () => N.openFolder('data'); $('#obak', el).onclick = () => N.openFolder('backups');
    const demo = (type) => { const d = IX.S.docs.slice().reverse().find(x => x.type === type || (type === 'receipt' && x.type === 'invoice')); return d; };
    $('#tth', el).onclick = () => { const d = demo('receipt'); if (!d) { IX.toast('Create A Sale First, Then Test.', 'err'); return; } IX.printHTML(IX.thermalHTML(d), 'thermal'); };
    $('#ta4', el).onclick = () => { const d = demo('invoice'); if (!d) { IX.toast('Create An Invoice First, Then Test.', 'err'); return; } IX.printHTML(IX.paperHTML(d), 'a4'); };
    await fill();
  };
}
}

/* update ready banner */
if (window.native && window.native.onUpdateReady) window.native.onUpdateReady(v => {
  if (document.getElementById('updBar')) return;
  const b = document.createElement('div'); b.id = 'updBar';
  b.innerHTML = `<span>INVOXA ${v ? 'Version ' + v + ' ' : ''}Is Ready — Restart To Update</span><button>Restart Now</button><a href="#" aria-label="Later">Later</a>`;
  b.querySelector('button').onclick = () => window.native.installUpdate();
  b.querySelector('a').onclick = e => { e.preventDefault(); b.remove(); };
  document.body.appendChild(b);
});
