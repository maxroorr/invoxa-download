/* INVOXA Help & Support: customer tickets with replies, screenshots, offline drafts that send themselves when back online */
{
const IX = window.IX; const { $, $$, esc } = IX; const A = IX.Account;
const CK = 'invoxa.tk.cache', OB = 'invoxa.tk.outbox';
const rd = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch (e) { return null; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const CATS = ['General', 'Billing & Plans', 'Technical Problem', 'Printing', 'Sync & Devices', 'Feature Request', 'Account'];
const ST = { open: ['Open', 'sent'], answered: ['Answered', 'paid'], closed: ['Closed', 'draft'], queued: ['Waiting To Send', 'partial'] };
const PRI = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' };
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'Just Now' : s < 3600 ? Math.floor(s / 60) + ' Min Ago' : s < 86400 ? Math.floor(s / 3600) + ' Hr Ago' : IX.fmtD(new Date(t).toISOString().slice(0, 10)); };
const pic = f => new Promise((ok, no) => { if (!f) return ok(null); if (!/^image\//.test(f.type)) return no(new Error('Attach A Picture (PNG Or JPG).'));
  const img = new Image(); img.onload = () => { const s = Math.min(1, 1400 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', .8)); }; img.onerror = () => no(new Error('That Picture Could Not Be Read.')); img.src = URL.createObjectURL(f); });

const S = IX.Support = { unread: 0 };
let flushing = false;
async function flush() {
  if (!A.enabled || !navigator.onLine || flushing) return; const box = rd(OB) || []; if (!box.length) return; flushing = true; wr(OB, []); const left = [];
  try {
  for (const it of box) { try { if (it.kind === 'new') await A.api('/api/tickets', { method: 'POST', body: it.body }); else await A.api(`/api/tickets/${it.id}/reply`, { method: 'POST', body: it.body }); } catch (e) { if (e.offline || !e.status || e.status >= 500) left.push(it); } }
  } finally { flushing = false; wr(OB, [...left, ...(rd(OB) || [])]); }
  if (left.length < box.length) { IX.toast('Support Messages Sent'); refresh(); }
}
async function refresh() {
  if (!A.enabled) return null;
  try { const r = await A.api('/api/tickets'); wr(CK, r.tickets); S.unread = r.tickets.filter(t => t.unread_user > 0).length; badge(); if (location.hash === '#support' && !document.querySelector('.modal-bg')) draw(); return r.tickets; } catch (e) { return rd(CK); }
}
function badge() { const a = document.querySelector('.nav-a[data-r="support"]'); if (!a) return; let c = a.querySelector('.cnt'); if (!S.unread) { c && c.remove(); return; } if (!c) { c = document.createElement('span'); c.className = 'cnt hot'; a.appendChild(c); } c.textContent = S.unread; }
S.refresh = refresh; S.flush = flush;
addEventListener('online', () => { flush(); refresh(); });
setTimeout(() => { flush(); refresh(); }, 4000); setInterval(() => { flush(); refresh(); }, 120000);

let V = null;
function draw() {
  const v = V; if (!v || !v.isConnected) return;
  const list = rd(CK) || []; const box = (rd(OB) || []).filter(x => x.kind === 'new');
  const rows = [...box.map(x => ({ id: 'q' + x.at, ref: 'Not Sent Yet', subject: x.body.subject, category: x.body.category, priority: x.body.priority, status: 'queued', updated: x.at, queued: true })), ...list];
  const open = list.filter(t => t.status !== 'closed').length;
  v.innerHTML = `<div class="page-h"><div><h1>Help & Support</h1><p>Ask Us Anything — Our Team Replies Here And By Email.</p></div><div class="row"><button class="btn primary" id="tkNew"><svg class="i"><use href="#i-plus"/></svg><span>New Ticket</span></button></div></div>
    ${!navigator.onLine ? '<div class="card" style="margin-bottom:14px;background:var(--amber-s);border-color:#f3dca5"><b>You Are Offline</b> <span class="muted">— You Can Still Write A Ticket. It Will Be Sent Automatically When You Are Back Online.</span></div>' : ''}
    <div class="grid g3" style="margin-bottom:16px">
      <div class="card kpi"><div class="lbl"><span class="dot"><svg class="i"><use href="#i-mail"/></svg></span>Open Tickets</div><div class="val">${open}</div></div>
      <div class="card kpi blue"><div class="lbl"><span class="dot"><svg class="i"><use href="#i-check"/></svg></span>New Replies</div><div class="val">${S.unread}</div></div>
      <div class="card kpi violet"><div class="lbl"><span class="dot"><svg class="i"><use href="#i-clock"/></svg></span>Usual Reply Time</div><div class="val" style="font-size:20px">Within 24 Hours</div></div></div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Ticket</th><th>Subject</th><th>Category</th><th>Status</th><th class="r">Updated</th></tr></thead><tbody>${rows.map(t => `<tr class="click" data-tk="${esc(t.id)}" ${t.queued ? 'data-q="1"' : ''}><td data-l="Ticket"><b>${esc(t.ref)}</b>${t.unread_user ? ' <span class="pill overdue">New Reply</span>' : ''}</td><td data-l="Subject">${esc(t.subject)}</td><td data-l="Category">${esc(t.category)}${t.priority && t.priority !== 'normal' ? ` · <span class="tag">${PRI[t.priority]}</span>` : ''}</td><td data-l="Status"><span class="pill ${(ST[t.status] || ST.open)[1]}">${(ST[t.status] || ST.open)[0]}</span></td><td class="r" data-l="Updated">${ago(t.updated)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card">${IX.empty('No Tickets Yet', 'Facing A Problem Or Have A Question? Open A Ticket And We Will Help.')}</div>`}
    <div class="card" style="margin-top:16px"><div class="card-h"><div><h3>Other Ways To Reach Us</h3><p>For Quick Questions</p></div></div><div class="row"><a class="btn" href="mailto:support@nexorallc.co"><svg class="i"><use href="#i-mail"/></svg><span>support@nexorallc.co</span></a></div></div>`;
  $('#tkNew', v).onclick = () => newTicket();
  v.onclick = e => { const r = e.target.closest('[data-tk]'); if (!r) return; if (r.dataset.q) return IX.toast('This Ticket Will Be Sent When You Are Back Online'); openTicket(r.dataset.tk); };
}
IX.route('support', v => { V = v; draw(); if (A.enabled) refresh(); else v.innerHTML = IX.empty('Help & Support', 'Sign In To INVOXA To Contact Support.'); });

function newTicket() {
  const m = IX.modal({ title: 'New Support Ticket', size: 'wide', body: `<div class="fg c2"><div class="f spanall"><label>Subject</label><input class="in" id="tS" maxlength="140" placeholder="E.g. Thermal Printer Cuts The Bill Short"></div>
    <div class="f"><label>Category</label><select class="in" id="tC">${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
    <div class="f"><label>Priority</label><select class="in" id="tP">${Object.entries(PRI).map(([k, l]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="f spanall"><label>Describe The Problem</label><textarea class="in" id="tM" rows="6" placeholder="What Happened, What You Expected, And Any Steps To Repeat It."></textarea></div>
    <div class="f spanall"><label>Screenshot (Optional)</label><label class="btn" style="width:max-content"><svg class="i"><use href="#i-plus"/></svg><span id="tFn">Attach A Picture</span><input type="file" accept="image/*" id="tF" hidden></label></div></div>
    <p class="dim" style="font-size:12.5px;margin:10px 0 0">Your App Version And Device Are Added Automatically To Help Us Fix It Faster.</p>`,
    foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok><span>Send Ticket</span></button>' });
  let img = null;
  m.querySelector('#tF').onchange = async e => { try { img = await pic(e.target.files[0]); m.querySelector('#tFn').textContent = 'Picture Attached ✓'; } catch (x) { IX.toast(x.message, 'err'); } };
  m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-ok]').onclick = async () => {
    const b = { subject: m.querySelector('#tS').value.trim(), category: m.querySelector('#tC').value, priority: m.querySelector('#tP').value, message: m.querySelector('#tM').value.trim(), image: img };
    if (b.subject.length < 3) return IX.toast('Write A Short Subject', 'err'); if (b.message.length < 5) return IX.toast('Describe The Problem In A Few Words', 'err');
    const bd = window.INVOXA_BUILD || {}; b.message += `\n\n— INVOXA ${bd.version || ''} · ${bd.platform || 'web'} · ${navigator.userAgent.match(/Windows NT [\d.]+|Android [\d.]+|iPhone OS [\d_]+|Mac OS X [\d_]+/)?.[0] || ''}`;
    const btn = m.querySelector('[data-ok]'); btn.disabled = true;
    try { const r = await A.api('/api/tickets', { method: 'POST', body: b }); m.close(); IX.toast(`Ticket ${r.ref} Sent — We Will Reply Soon`); await refresh(); draw(); }
    catch (x) { if (x.offline) { const box = rd(OB) || []; box.push({ kind: 'new', body: b, at: Date.now() }); wr(OB, box); m.close(); IX.toast('Saved — It Will Be Sent When You Are Online'); draw(); } else { IX.toast(x.message, 'err'); btn.disabled = false; } }
  };
}
async function openTicket(id) {
  let r; try { r = await A.api('/api/tickets/' + id); } catch (x) { return IX.toast(x.offline ? 'Connect To The Internet To Open This Ticket' : x.message, 'err'); }
  const t = r.ticket;
  const bg = document.createElement('div'); bg.className = 'drawer-bg'; const d = document.createElement('div'); d.className = 'drawer'; document.body.append(bg, d);
  const close = () => { bg.remove(); d.remove(); refresh(); };
  bg.onclick = close;
  d.innerHTML = `<div class="drawer-h"><div class="grow"><h3 style="font-size:18px">${esc(t.subject)}</h3><div class="dim" style="font-size:12.5px">${esc(t.ref)} · ${esc(t.category)} · <span class="pill ${(ST[t.status] || ST.open)[1]}">${(ST[t.status] || ST.open)[0]}</span></div></div>
    ${t.status !== 'closed' ? '<button class="btn sm" id="tkClose">Mark As Solved</button>' : ''}<button class="btn sm ghost" id="tkX" aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button></div>
    <div style="flex:1;overflow:auto;padding:18px" id="tkMsgs">${r.messages.map(msg => `<div class="tk-msg ${msg.by}"><div class="tk-b"><div class="tk-who">${msg.by === 'admin' ? 'INVOXA Support' : 'You'} · ${ago(msg.created)}</div>${msg.body ? `<div>${esc(msg.body).replace(/\n/g, '<br>')}</div>` : ''}${msg.image ? `<img src="${msg.image}" alt="Screenshot" class="tk-img">` : ''}</div></div>`).join('')}</div>
    <div class="tk-reply">${t.status === 'closed' ? '<p class="dim" style="margin:0 0 8px;font-size:13px">This Ticket Is Solved. Write Below To Open It Again.</p>' : ''}
      <textarea class="in" id="tkR" rows="3" placeholder="Write A Reply…"></textarea>
      <div class="row" style="margin-top:8px"><label class="btn sm"><svg class="i"><use href="#i-plus"/></svg><span id="tkFn">Picture</span><input type="file" accept="image/*" id="tkF" hidden></label><span class="grow"></span><button class="btn primary" id="tkSend"><span>Send Reply</span></button></div></div>`;
  d.style.display = 'flex'; d.style.flexDirection = 'column';
  const ms = d.querySelector('#tkMsgs'); ms.scrollTop = ms.scrollHeight;
  let img = null;
  d.querySelector('#tkX').onclick = close;
  d.querySelector('#tkF').onchange = async e => { try { img = await pic(e.target.files[0]); d.querySelector('#tkFn').textContent = 'Attached ✓'; } catch (x) { IX.toast(x.message, 'err'); } };
  d.querySelector('#tkClose')?.addEventListener('click', async () => { try { await A.api(`/api/tickets/${t.id}/close`, { method: 'POST', body: {} }); IX.toast('Marked As Solved — Thank You'); close(); } catch (x) { IX.toast(x.message, 'err'); } });
  d.querySelector('#tkSend').onclick = async () => { const message = d.querySelector('#tkR').value.trim(); if (!message && !img) return;
    const btn = d.querySelector('#tkSend'); btn.disabled = true;
    try { await A.api(`/api/tickets/${t.id}/reply`, { method: 'POST', body: { message, image: img } }); bg.remove(); d.remove(); openTicket(t.id); }
    catch (x) { if (x.offline) { const box = rd(OB) || []; box.push({ kind: 'reply', id: t.id, body: { message, image: img }, at: Date.now() }); wr(OB, box); IX.toast('Saved — It Will Be Sent When You Are Online'); close(); } else { IX.toast(x.message, 'err'); btn.disabled = false; } } };
}
}
