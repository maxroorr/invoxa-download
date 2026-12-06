/* INVOXA desktop layer: PC file storage, direct (silent) printing, native PDF + save dialogs, printer settings */
{
const IX = window.IX; const N = window.native;
if (N) {
  IX.native = true;
  document.documentElement.classList.add('native');
  /* window controls live inside the app bar (no Windows title-bar buttons over the app) */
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
  const { $, esc } = IX;

  /* ---- storage: one JSON file in the app's data folder (+ daily auto-backups in Documents\INVOXA\Backups) ---- */
  const Store = IX.Store;
  Store.loadLocal = function () {
    try {
      let raw = N.loadData();
      if (!raw) { raw = localStorage.getItem('invoxa.v1') || ''; }
      if (!raw) return false;
      const d = JSON.parse(raw);
      IX.S.settings = IX.deepMerge(IX.defaultSettings(), d.settings || {});
      for (const k of IX.KINDS) IX.S[k] = Array.isArray(d[k]) ? d[k] : [];
      return true;
    } catch (e) { return false; }
  };
  Store.saveLocal = function () {
    clearTimeout(this._lt);
    this._lt = setTimeout(async () => { const ok = await N.saveData(JSON.stringify(IX.S)); if (!ok) IX.toast('Could Not Save To Disk — Check Free Space.', 'err'); }, 250);
  };
  window.addEventListener('beforeunload', () => { try { N.saveData(JSON.stringify(IX.S)); } catch (e) {} });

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

  /* ---- direct printing (silent to the chosen printer, or the Windows dialog) ---- */
  IX.printHTML = async (html, kind = 'a4') => {
    const s = IX.S.settings; const pc = s.printers || {};
    const dims = await stage(html, kind);
    const thermal = kind === 'thermal';
    const silent = thermal ? pc.silentThermal : pc.silentA4;
    const deviceName = thermal ? pc.thermal : pc.a4;
    const r = await N.print({ ...dims, silent: !!(silent && deviceName), deviceName: deviceName || undefined, copies: 1 });
    if (r.ok) { IX.toast(silent && deviceName ? `Printed On ${deviceName}` : 'Sent To Printer'); return true; }
    if (r.reason && !/cancel/i.test(r.reason)) IX.toast('Printing Failed: ' + r.reason, 'err');
    return false;
  };

  /* ---- crisp vector PDFs from Chromium's own engine ---- */
  IX.toPDF = async (html, filename, kind = 'a4') => {
    const dims = await stage(html, kind);
    const r = await N.pdf({ ...dims, name: filename });
    if (r.ok) { savedToast(r.path); return true; }
    if (r.error) IX.toast('PDF Failed: ' + r.error, 'err');
    return false;
  };

  /* ---- Settings → Printers & PC ---- */
  IX.SETTINGS_TABS.splice(4, 0, ['printers', 'Printers & PC']);
  IX.SETTINGS_PANES.printers = async (el) => {
    const s = IX.S.settings; s.printers = s.printers || {}; const pc = s.printers;
    el.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Printers</h3><div class="dim" style="font-size:13px;margin-top:4px">Pick A Printer Once — INVOXA Prints Straight To It Without Asking.</div></div><button class="btn sm" id="pref">Refresh List</button></div>
      <div class="fg c2"><div class="f"><label>Thermal Receipt Printer</label><select class="in" id="pth"></select></div><div class="f"><label>A4 / Document Printer</label><select class="in" id="pa4"></select></div>
      <label class="switch"><input type="checkbox" id="sth">Print Receipts Silently (No Dialog)</label><label class="switch"><input type="checkbox" id="sa4">Print A4 Documents Silently (No Dialog)</label></div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="tth"><svg class="i"><use href="#i-receipt"/></svg>Test Thermal Print</button><button class="btn" id="ta4"><svg class="i"><use href="#i-print"/></svg>Test A4 Print</button></div>
      <p class="dim" style="font-size:13px">Paper Width, Font, Header, Footer And Auto-Print Are In Settings → Thermal Printer. The Receipt Height Is Measured Every Time, So The Roll Is Cut Exactly Where The Receipt Ends.</p></div>
      <div class="card"><div class="card-h"><div><h3>Data On This PC</h3><div class="dim" style="font-size:13px;margin-top:4px">Everything Is Saved On This Computer. A Backup Copy Is Made Automatically Every Day (Last 30 Days Kept).</div></div></div>
      <div class="sum-box" id="pinfo"></div><div class="row" style="margin-top:12px"><button class="btn" id="odata">Open Data Folder</button><button class="btn" id="obak">Open Auto-Backups Folder</button></div></div>`;
    const info = await N.info();
    $('#pinfo', el).innerHTML = `<div><span class="muted">Version</span><b>INVOXA ${esc(info.version)}</b></div><div><span class="muted">Data File</span><span style="font-size:12px;text-align:right;overflow-wrap:anywhere">${esc(info.dataFile)}</span></div><div><span class="muted">Auto-Backups</span><span style="font-size:12px;text-align:right;overflow-wrap:anywhere">${esc(info.backupDir)}</span></div>`;
    const fill = async () => {
      const list = await N.printers(); const def = (list.find(p => p.isDefault) || {}).name || '';
      const opts = sel => `<option value="">Windows Default${def ? ' (' + esc(def) + ')' : ''}</option>` + list.map(p => `<option value="${esc(p.name)}" ${p.name === sel ? 'selected' : ''}>${esc(p.display)}</option>`).join('');
      $('#pth', el).innerHTML = opts(pc.thermal); $('#pa4', el).innerHTML = opts(pc.a4);
      if (!list.length) IX.toast('No Printers Found — Install Your Printer Driver In Windows First.', 'err');
    };
    const save = () => { pc.thermal = $('#pth', el).value; pc.a4 = $('#pa4', el).value; pc.silentThermal = $('#sth', el).checked; pc.silentA4 = $('#sa4', el).checked; IX.save('settings', s, true); IX.flash && IX.flash(); };
    $('#sth', el).checked = pc.silentThermal !== false; $('#sa4', el).checked = !!pc.silentA4;
    ['#pth', '#pa4', '#sth', '#sa4'].forEach(id => $(id, el).onchange = save);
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
