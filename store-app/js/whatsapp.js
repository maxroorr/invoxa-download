/* Send On WhatsApp: thermal slip (picture), A4 invoice and quotation (PDF), one or several at once.
   Windows app: files are copied and the chat opens, the user pastes. Android app: WhatsApp opens with the files attached.
   Phone browser: share sheet. Computer browser: picture is copied, PDFs are downloaded. */
{
const IX = window.IX; const { esc } = IX; const T = IX.DOC_TYPES;
const ico = n => `<svg class="i"><use href="#i-${n}"/></svg>`;

/* 0300 1234567, +92 300 1234567, 0092300… and 3001234567 all become 923001234567 */
IX.waNumber = (raw) => {
  const t = String(raw || '').trim(); let n = t.replace(/\D/g, '');
  if (t.startsWith('+')) return n;
  if (n.startsWith('00')) return n.slice(2);
  if (n.startsWith('0')) return '92' + n.slice(1);
  return n.length === 10 && n[0] === '3' ? '92' + n : n;
};
const goodNumber = raw => { const n = IX.waNumber(raw); return n.length >= 10 && n.length <= 15; };

/* what can be sent for this document */
IX.waKinds = (d) => {
  const t = T[d.type];
  const k = [['slip', 'Thermal Slip', 'Small Receipt Picture'], ['a4', `${t.label} (A4)`, `Full ${t.label} As PDF`]];
  if (['invoice', 'receipt'].includes(d.type)) k.push(['quote', 'Quotation', 'Same Items And Prices As A Quotation PDF']);
  return k;
};
/* a quotation made from the bill, only for sending: nothing is saved, no payments, no due date */
IX.asQuote = (d) => { const q = IX.clone(d); Object.assign(q, { type: 'quote', payments: [], due: '', status: 'sent', void: false, payMethod: '', tendered: 0, recurring: null }); delete q.claims; return q; };
const party = d => { const p = IX.party(d) || {}; return p.name && p.name !== 'Walk-In Customer' ? p.name : ''; };
const file = (d, k) => `${(k === 'quote' ? 'Quotation' : k === 'slip' ? 'Slip' : T[d.type].label).replace(/\s+/g, '-')}-${String(d.number).replace(/[<>:"/\\|?*\s]+/g, '-')}.${k === 'slip' ? 'png' : 'pdf'}`;

IX.waText = (d) => {
  const s = IX.S.settings, c = IX.calc(d), t = T[d.type], b = s.bank || {}, n = party(d);
  const L = [`Assalam-o-Alaikum${n ? ' ' + n : ''},`, '', `${t.label}: ${d.number}`, `Total: ${IX.money(c.total)}`];
  if (t.pay) { if (c.paid) L.push(`Paid: ${IX.money(c.paid)}`); L.push(`Balance Due: ${IX.money(c.due)}`); }
  if (t.pay && c.due > .004 && (b.account || b.iban)) L.push('', ...[b.name && `Bank: ${b.name}`, b.title && `Title: ${b.title}`, b.account && `A/C: ${b.account}`, b.iban && `IBAN: ${b.iban}`].filter(Boolean));
  L.push('', `Thank you${s.company.name ? ', ' + s.company.name : ''}`);
  return L.join('\n');
};

/* the thermal receipt as a sharp PNG */
IX.slipPNG = async (d) => {
  await IX.need('h2c');
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;z-index:-9999;pointer-events:none;background:#fff';
  box.innerHTML = IX.thermalHTML(d); document.body.appendChild(box);
  try {
    const el = box.firstElementChild; el.style.boxShadow = 'none';
    await Promise.all([...box.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const c = await window.html2canvas(el, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false });
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Slip Picture Could Not Be Made')), 'image/png'));
  } finally { box.remove(); }
};
const htmlFor = (d, k) => IX.paperHTML(k === 'quote' ? IX.asQuote(d) : d);
const makeFiles = async (d, kinds) => {
  const out = [];
  for (const k of kinds) { const b = k === 'slip' ? await IX.slipPNG(d) : await IX.pdfBlob(htmlFor(d, k)); out.push(new File([b], file(d, k), { type: k === 'slip' ? 'image/png' : 'application/pdf' })); }
  return out;
};
const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });

const cap = () => window.Capacitor;
const inApk = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
const apkShare = () => inApk() && (cap().PluginHeaders || []).some(h => h.name === 'WaShare');
const phoneShare = () => !inApk() && !IX.native && !!navigator.canShare && matchMedia('(pointer:coarse)').matches && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
const chatURL = (n, text) => `https://wa.me/${n}?text=${encodeURIComponent(text)}`;

/* ---------- step 1: choose ---------- */
IX.sendWhatsApp = (id) => {
  const d = IX.get('docs', id); if (!d) return;
  const s = IX.S.settings, kinds = IX.waKinds(d), p = IX.party(d) || {};
  let sel = (Array.isArray(s.waSend) ? s.waSend : ['slip']).filter(k => kinds.some(x => x[0] === k)); if (!sel.length) sel = ['slip'];
  const onPhone = apkShare() || phoneShare(); const text = IX.waText(d);
  const m = IX.modal({ title: 'Send On WhatsApp', size: 'wide', cls: 'wa', body: `<div class="wa-sub">${esc(d.number)}${p.name ? ', ' + esc(p.name) : ''}</div><div class="wa-grid"><div class="wa-l">
      <div class="f"><label for="waN">Customer WhatsApp Number</label><input class="in" id="waN" type="tel" inputmode="tel" autocomplete="off" placeholder="03XX XXXXXXX" value="${esc(p.phone || '')}"></div>
      <div class="f"><label>What Do You Want To Send?</label><div class="wa-opts">${kinds.map(([k, n, x]) => `<label class="wa-opt"><input type="checkbox" data-k="${k}" ${sel.includes(k) ? 'checked' : ''}><span><b>${esc(n)}</b><small>${esc(x)}</small></span></label>`).join('')}</div></div>
      <div class="wa-err" role="alert" hidden></div>${onPhone ? '<div class="dim" style="font-size:13px">WhatsApp Opens With The Files Attached. Pick The Customer And Press Send.</div>' : ''}</div>
      <div class="wa-r"><div class="f"><label>Customer Will Receive</label><div class="wa-chat"><div class="wa-slip" data-p="slip"><div></div></div>${kinds.filter(k => k[0] !== 'slip').map(([k]) => `<div class="wa-pdf ${k}" data-p="${k}"><i>PDF</i><span>${esc(file(d, k))}</span></div>`).join('')}<div class="wa-msg">${esc(text)}</div></div></div></div></div>`,
    foot: `<button class="btn" data-c>Cancel</button><button class="btn primary" id="waGo">${ico('whatsapp')}<span></span></button>` });
  const $m = q => m.querySelector(q); const go = $m('#waGo'); let busy = false;
  const sl = $m('.wa-slip'), th = sl.firstElementChild; th.innerHTML = IX.thermalHTML(d);
  const fit = () => { const el = th.firstElementChild; const k = Math.min(1, 210 / el.offsetWidth); th.style.transform = `scale(${k})`; sl.style.width = el.offsetWidth * k + 'px'; sl.style.height = Math.min(300, el.offsetHeight * k) + 'px'; };
  const err = t => { const e = $m('.wa-err'); e.textContent = t || ''; e.hidden = !t; };
  const paint = () => { sel = [...m.querySelectorAll('[data-k]')].filter(x => x.checked).map(x => x.dataset.k); m.querySelectorAll('[data-p]').forEach(x => { x.hidden = !sel.includes(x.dataset.p); });
    m.querySelectorAll('.wa-opt').forEach(x => x.classList.toggle('on', x.firstElementChild.checked)); go.lastElementChild.textContent = sel.length > 1 ? `Send ${sel.length} Files` : 'Send'; if (sel.includes('slip')) fit(); err(''); };
  m.addEventListener('change', e => { if (e.target.dataset.k) paint(); }); $m('#waN').oninput = () => err('');
  $m('[data-c]').onclick = () => m.close(); paint();
  go.onclick = async () => {
    if (busy) return; const raw = $m('#waN').value.trim();
    if (!sel.length) return err('Choose At Least One Thing To Send.');
    if (!goodNumber(raw) && !(onPhone && !raw)) { $m('#waN').focus(); return err('Enter The Customer WhatsApp Number.'); }
    busy = true; go.disabled = true; go.lastElementChild.textContent = 'Preparing…';
    try {
      const num = IX.waNumber(raw);
      const kind = T[d.type].sale ? 'customers' : 'suppliers'; const c = raw && d.partyId && IX.get(kind, d.partyId);
      if (c && !String(c.phone || '').trim()) { c.phone = raw; IX.save(kind, c, true); }
      if (JSON.stringify(s.waSend) !== JSON.stringify(sel)) { s.waSend = sel.slice(); IX.save('settings', s, true); }
      const done = await deliver(d, sel, num, text);
      if (done === false) return;
      const dd = IX.get('docs', id); if (dd && s.auto.markSentOnPrint) { dd.sentAt = Date.now(); IX.save('docs', dd, true); }
      m.close(); if (done && done.steps) ready(d, raw, sel, done);
    } catch (e) { err('Could Not Prepare The Files: ' + (e && e.message || e)); }
    finally { busy = false; go.disabled = false; if (m.isConnected) go.lastElementChild.textContent = sel.length > 1 ? `Send ${sel.length} Files` : 'Send'; }
  };
};

/* ---------- step 2: hand over to WhatsApp ---------- */
async function deliver(d, sel, num, text) {
  if (IX.native && IX.waDesktop) return { steps: 'paste', ...(await IX.waDesktop(d, sel.map(k => ({ kind: k, name: file(d, k), html: k === 'slip' ? '' : htmlFor(d, k) })), num, text)) };
  if (apkShare()) {
    const fs = await makeFiles(d, sel); const files = []; for (const f of fs) files.push({ name: f.name, type: f.type, data: await b64(f) });
    await cap().nativePromise('WaShare', 'share', { files, text }); return true;
  }
  if (inApk()) { IX.toast('Update The INVOXA App To Send Files. Opening The Message Only.', 'err'); window.open(chatURL(num, text), '_blank'); return true; }
  if (phoneShare()) {
    const files = await makeFiles(d, sel);
    try { await navigator.share({ files, text }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; return { steps: 'share', files, text }; }
  }
  // computer browser: a page may copy one picture, never PDFs
  const url = chatURL(num, text);
  if (sel.length === 1 && sel[0] === 'slip' && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
    const png = IX.slipPNG(d); const copy = () => navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    try { await copy(); return { steps: 'webpaste', url, again: copy }; } catch (e) { /* copying is blocked: download below */ }
  }
  const files = await makeFiles(d, sel); const save = async () => { for (const f of files) { await IX.saveFile(f.name, f, f.type); await new Promise(r => setTimeout(r, 350)); } };
  await save(); return { steps: 'webfiles', url, again: save };
}

/* ---------- step 3: what to press ---------- */
function ready(d, raw, sel, r) {
  const names = IX.waKinds(d).filter(k => sel.includes(k[0])).map(k => k[1]).join(', '); const n = sel.length; const many = n === 1 ? '1 File Is' : `${n} Files Are`; const p = IX.party(d) || {};
  const step = (i, t, x, on) => `<li><i class="${on ? 'on' : ''}">${i}</i><span><b>${t}</b><small>${x}</small></span></li>`;
  const open = `<a class="btn sm primary" id="waOpen" target="_blank" rel="noopener" href="${esc(r.url || '')}">Open Chat</a>`;
  const paste = [step(2, 'Press <kbd>Ctrl</kbd> + <kbd>V</kbd>', n > 1 ? 'The Files Appear In The Chat.' : 'The File Appears In The Chat.'), step(3, 'Press <kbd>Enter</kbd>', 'The Customer Gets It. If The Message Is Still In The Box, Press Enter Once More.')].join('');
  const list = r.steps === 'paste' ? step(1, r.opened === 'web' ? 'WhatsApp Web Is Opening' : 'WhatsApp Chat Is Opening', `${many} Copied: ${esc(names)}`, 1) + paste
    : r.steps === 'webpaste' ? step(1, 'Open The Chat ' + open, `The Slip Is Copied.`, 1) + paste
    : r.steps === 'share' ? step(1, 'Files Are Ready', esc(names), 1)
    : step(1, 'Open The Chat ' + open, `${many} In Your Downloads: ${esc(names)}`, 1) + step(2, 'Attach The Files', 'Drag Them From Downloads Into The Chat.') + step(3, 'Press <kbd>Enter</kbd>', 'The Customer Gets Them.');
  const m = IX.modal({ title: 'Ready To Send', cls: 'wa', body: `<div class="wa-sub">${esc([raw, p.name].filter(Boolean).join(', '))}</div><ol class="wa-steps">${list}</ol><div class="row" style="margin-top:18px">${r.steps === 'share' ? '' : `<button class="btn" id="waCopy">${r.steps === 'webfiles' ? 'Download Again' : 'Copy Files Again'}</button>`}${r.steps === 'paste' ? '<button class="btn" id="waChat">Open Chat Again</button>' : ''}</div>`,
    foot: `<button class="btn" data-b>Back</button>${r.steps === 'share' ? `<button class="btn primary" id="waShare">${ico('whatsapp')}Open WhatsApp</button>` : '<button class="btn primary" data-ok>Done</button>'}` });
  const on = (q, f) => { const e = m.querySelector(q); if (e) e.onclick = f; };
  on('[data-b]', () => { m.close(); IX.sendWhatsApp(d.id); }); on('[data-ok]', () => m.close());
  on('#waCopy', async () => { try { await r.again(); if (r.steps !== 'webfiles') IX.toast('Copied. Press Ctrl + V In The Chat.'); } catch (e) { IX.toast('Copy Did Not Work: ' + (e && e.message || e), 'err'); } });
  on('#waChat', () => r.chat());
  on('#waShare', async () => { try { await navigator.share({ files: r.files, text: r.text }); m.close(); } catch (e) { if (!e || e.name !== 'AbortError') IX.toast('Sharing Did Not Work On This Phone.', 'err'); } });
}

/* ---------- right after saving a bill ---------- */
IX.savedDialog = (id, { pos = false } = {}) => {
  const d = IX.get('docs', id); if (!d) return; const t = T[d.type], c = IX.calc(d), p = IX.party(d) || {};
  const box = (l, v) => `<div class="wa-kpi"><span>${l}</span><b class="money">${esc(IX.money(v))}</b></div>`;
  const m = IX.modal({ title: `${t.label} Saved`, cls: 'wa', body: `<div class="wa-sub">${esc(d.number)}${p.name ? ', ' + esc(p.name) : ''}</div><div class="wa-kpis">${box('Total', c.total)}${t.pay ? box('Balance Due', c.due) : ''}</div>
      <button class="btn primary wa-big" data-w="wa">${ico('whatsapp')}Send On WhatsApp</button>
      <div class="wa-two"><button class="btn" data-w="thermal">${ico('receipt')}Print Thermal</button><button class="btn" data-w="a4">${ico('print')}Print A4</button></div>`,
    foot: `<button class="btn" data-w="view">View ${esc(t.label)}</button><button class="btn" data-w="new">New ${pos ? 'Sale' : esc(t.label)}</button>` });
  m.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w, x = IX.get('docs', id);
    if (w === 'thermal' || w === 'a4') { IX.printDoc(x, w); return; }
    m.close(); if (w === 'wa') IX.sendWhatsApp(id); else if (w === 'view') IX.viewDoc(id); else if (!pos) IX.newDoc(d.type); });
};
}
