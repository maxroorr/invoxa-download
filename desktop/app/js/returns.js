/* INVOXA returns & warranty: money back, replacement, exchange and repair — bill, stock and investor earnings stay correct together */
{
const IX = window.IX; const { $, esc, num } = IX;
const saleDoc = d => d && (d.type === 'invoice' || d.type === 'receipt') && !d.void && d.status !== 'draft';
const EX = 'Exchange Credit', ADJ = 'Return Adjusted';
const KINDS = {
  refund: ['Money Back', 'Customer Returns The Item And Takes The Money.', 'Save Return'],
  replace: ['Replace With Same Product', 'Faulty Piece Comes Back, Same Model Goes Out.', 'Save Replacement'],
  exchange: ['Exchange With Another Product', 'Old Sale Is Cancelled, New Product Gets Its Own Bill.', 'Save And Open New Bill'],
  repair: ['Repair And Give Back', 'Customer Keeps The Same Item After Repair.', 'Save Repair']
};

/* payments a return wrote on other bills are taken off again when that return is voided or deleted */
IX.undoReturn = cn => { if (!cn || cn.type !== 'credit') return; const hit = IX.S.docs.filter(d => d.id !== cn.id && (d.payments || []).some(p => p.cn === cn.id));
  for (const d of hit) { d.payments = d.payments.filter(p => p.cn !== cn.id); IX.save('docs', d, true); } if (hit.length) cn.payments = (cn.payments || []).filter(p => p.method !== EX && p.method !== ADJ); };
/* the new bill of an exchange uses the credit of the returned item */
IX.applyExchange = doc => { const cn = doc.exchangeOf && IX.get('docs', doc.exchangeOf); if (!cn || cn.void || (doc.payments || []).some(p => p.cn === cn.id)) return; const amount = IX.round(Math.min(IX.calc(cn).due, IX.calc(doc).due), 2); if (!(amount > 0)) return;
  doc.payments = (doc.payments || []).concat({ id: IX.uid('p'), date: doc.date, amount, method: EX, ref: cn.number, cn: cn.id }); };
IX.settleExchange = doc => { const cn = doc.exchangeOf && IX.get('docs', doc.exchangeOf); const p = cn && (doc.payments || []).find(x => x.cn === cn.id); if (!p || (cn.payments || []).some(x => x.for === doc.id)) return;
  cn.payments = (cn.payments || []).concat({ id: IX.uid('p'), date: p.date, amount: p.amount, method: EX, ref: doc.number, for: doc.id }); IX.save('docs', cn, true); };

/* a credit note for some pieces of one bill line, worth exactly what the customer was charged for them */
const creditFor = (d, line, qty, damaged) => { const c = IX.calc(d), it = d.items[line]; const after = c.gross - c.lineDisc; const x = IX.clone(it); delete x.pcs; x.qty = qty; if (x.discType === 'flat') x.disc = num(it.disc) * qty / num(it.qty); if (damaged) x.damaged = true;
  return { type: 'credit', date: IX.today(), due: '', termsDays: 0, partyId: d.partyId || '', partySnap: d.partySnap, items: [x], discount: after ? c.docDisc / after * 100 : 0, discType: 'pct', taxInclusive: d.taxInclusive ?? IX.S.settings.taxInclusive, roundTotal: false, shipping: 0, fees: [], notes: '', terms: '', payments: [], po: d.number, salesperson: d.salesperson || '', payMethod: '', template: d.template || IX.S.settings.template, accent: d.accent || IX.S.settings.accent, custom: [], shipTo: '', status: 'sent', sourceId: d.id }; };
IX.repairsOf = (d, lineId) => (d.claims || []).filter(c => c.kind === 'repair' && c.line === lineId).reduce((a, c) => a + num(c.cost), 0);

IX.removeClaim = async (docId, claimId) => { const d = IX.get('docs', docId); const c = d && (d.claims || []).find(x => x.id === claimId); if (!c) return;
  if (!await IX.confirm(c.kind === 'repair' ? 'Remove Repair?' : 'Remove Replacement?', 'Stock, Repair Cost And Investor Earnings Go Back To How They Were.', 'Remove')) return;
  if (c.exp && IX.get('expenses', c.exp)) IX.remove('expenses', c.exp); d.claims = d.claims.filter(x => x.id !== claimId); IX.save('docs', d); };

IX.route('returns', v => {
  const s = IX.S.settings; const st = { doc: location.hash.slice(1).split('-').slice(1).join('-'), line: -1, kind: 'refund', qty: 1, damaged: false, cost: 0, im: [], nw: [], method: s.payMethods[0] || 'Cash', q: '' };
  const left = (d, i) => num(d.items[i].qty) - IX.returnedQty(d, i);
  const pick = (id, i) => { st.doc = id; const d = IX.get('docs', id); if (i === undefined) i = d && saleDoc(d) ? d.items.findIndex((x, k) => left(d, k) > 0) : -1; st.line = i; st.qty = d && i >= 0 ? Math.min(1, left(d, i)) : 1; st.kind = 'refund'; st.damaged = false; st.cost = 0; st.nw = []; autoIm(); };
  /* which numbers of this line are still with the customer */
  const withCust = (d, i) => { const it = d.items[i]; if (!it) return []; const back = new Set((IX.returnsMap().get(d.id) || []).flatMap(r => (r.doc.items[r.i] || {}).imeis || [])); const cl = (d.claims || []).filter(c => c.kind === 'replace' && c.line === it.id); for (const c of cl) if (c.imeiBack) back.add(c.imeiBack); return (it.imeis || []).concat(cl.map(c => c.imeiNew).filter(Boolean)).filter(k => !back.has(k)); };
  function autoIm() { const d = IX.get('docs', st.doc); const l = d && st.line >= 0 ? withCust(d, st.line) : []; st.im = l.length && l.length <= Math.round(st.qty) ? l.slice() : l.filter(k => st.im.includes(k)).slice(0, Math.round(st.qty)); }
  if (st.doc) pick(st.doc);
  const found = () => { const k = st.q.trim().toLowerCase(); const out = []; for (const d of IX.S.docs.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))) { if (!saleDoc(d)) continue; const p = IX.party(d); if (k && !(d.number + ' ' + (p.name || '') + ' ' + (p.phone || '') + ' ' + d.items.map(i => i.name).join(' ')).toLowerCase().includes(k)) continue; out.push(d); if (out.length >= 25) break; } return out; };
  const listHTML = () => { const l = found(); return l.length ? l.map(d => `<button class="li ret-li" data-pick="${d.id}"><span class="li-t"><b>${esc(d.number)} · ${esc(IX.party(d).name || 'Walk-In Customer')}</b><small>${esc(d.items.map(i => i.name).join(', '))}</small></span><span class="li-r"><b>${esc(IX.money(IX.calc(d).total))}</b><small class="dim">${esc(IX.fmtD(d.date, 'DD MMM YYYY'))}</small></span></button>`).join('') : '<p class="dim" style="margin:0;padding:14px 0">No Bill Found.</p>'; };

  /* everything the chosen action will do, worked out before saving */
  const effect = d => { const it = d.items[st.line], back = st.kind === 'refund' || st.kind === 'exchange'; const q = st.qty; const o = { back };
    if (back) { const cn = creditFor(d, st.line, q, st.damaged); if (st.im.length) cn.items[0].imeis = st.im.slice(); else delete cn.items[0].imeis; o.cn = cn; o.total = IX.calc(cn).total; o.adj = IX.round(Math.max(0, Math.min(o.total, IX.calc(d).due)), 2); o.cash = IX.round(o.total - o.adj, 2); }
    /* investors: what this line gives them now, and after */
    o.inv = []; for (const v of IX.S.investors) { const rows = (IX.invLedger().get(v.id) || []); const r = rows.find(x => x.kind === 'sale' && x.doc.id === d.id && x.pid === it.pid && d.items.indexOf(it) === st.line && Math.abs(x.qty - num(it.qty)) < 1e-9); if (!r) continue;
      const cut = back ? r.earn * q / num(it.qty) : st.kind === 'repair' ? st.cost * r.pct / 100 : 0; o.inv.push({ name: v.name, pct: r.pct, before: r.net, now: Math.max(0, r.net - Math.min(r.net, cut)) }); }
    return o; };
  const effHTML = d => { const it = d.items[st.line], o = effect(d), q = IX.fmtN(st.qty, Number.isInteger(st.qty) ? 0 : 2); const row = (l, t) => `<div class="ret-eff"><span>${l}</span><b>${t}</b></div>`; const $m = n => esc(IX.money(n));
    const cust = st.kind === 'refund' ? [o.cash > 0 && `Gets ${$m(o.cash)} Back`, o.adj > 0 && `${$m(o.adj)} Taken Off This Unpaid Bill`].filter(Boolean).join(', ') || 'Nothing To Pay Back' : st.kind === 'exchange' ? [o.cash > 0 && `${$m(o.cash)} Credit For The New Bill`, o.adj > 0 && `${$m(o.adj)} Taken Off This Unpaid Bill`].filter(Boolean).join(', ') : st.kind === 'replace' ? `Gets ${q} New ${esc(it.name)}` : 'Gets The Same Item Back';
    const stock = !it.pid ? 'Not A Stock Item' : st.kind === 'repair' ? 'No Change' : `${q} Back ${st.damaged ? 'As Damaged, Not For Sale' : 'In Stock For Sale'}${st.kind === 'replace' ? `, ${q} New Goes Out` : ''}`;
    return `<h3>What Will Change</h3>${!IX.can('investors') ? '' : o.inv.map(x => `<div class="ret-inv"><span>${esc(x.name)} Earned On This Sale (${esc(x.pct)}%)</span><div><s>Before ${$m(x.before)}</s><b>Now ${$m(x.now)}</b></div><em class="${x.before - x.now > .005 ? 'inv-neg' : 'inv-pos'}">${x.before - x.now > .005 ? $m(x.before - x.now) + ' Less' : 'No Change'}</em></div>`).join('') || '<p class="dim" style="margin:10px 0">No Investor Shares In This Item.</p>'}
      ${row('Customer', cust)}${row('Stock', stock)}${row('Bill', st.kind === 'replace' ? `${esc(d.number)} Stays, Replacement Noted` : st.kind === 'repair' ? `${esc(d.number)} Stays, Repair Cost Added To Expenses` : `${esc(d.number)} Gets A Credit Note`)}
      <button class="btn primary" id="rGo" style="width:100%;min-height:48px;margin-top:14px">${KINDS[st.kind][2]}</button>`; };
  const seg = (name, cur, opts) => `<div class="row">${opts.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" type="button" style="height:38px" data-${name}="${k}">${l}</button>`).join('')}</div>`;

  const draw = () => {
    const d = st.doc && IX.get('docs', st.doc); const head = `<div class="page-h"><div><h1>Return Or Warranty</h1><p>Find The Bill, Choose What Happened. Investor And Stock Update Automatically.</p></div>${d ? '<div class="row"><button class="btn" id="rOther">Choose Another Bill</button></div>' : ''}</div>`;
    if (!d || !saleDoc(d)) { v.innerHTML = head + `<div class="card"><div class="search-in"><svg class="i"><use href="#i-search"/></svg><input class="in" id="rQ" placeholder="Search Bill Number, Customer, Mobile Or Product…" value="${esc(st.q)}"></div><div class="list" id="rL" style="margin-top:8px">${listHTML()}</div></div>`;
      const i = $('#rQ', v); i.oninput = () => { st.q = i.value; $('#rL', v).innerHTML = listHTML(); }; i.focus(); return; }
    const p = IX.party(d); const facts = `<div class="card ret-facts">${[['Bill', d.number], ['Customer', p.name || 'Walk-In Customer'], ['Sold', IX.fmtD(d.date, 'DD MMM YYYY')], ['Bill Total', IX.money(IX.calc(d).total)]].map(([l, t]) => `<div><span>${l}</span><b>${esc(t)}</b></div>`).join('')}</div>`;
    const lines = `<div class="ret-lines">${d.items.map((it, i) => { const n = left(d, i); const days = IX.checkLeft(d, it.pid); return `<button type="button" class="ret-line ${i === st.line ? 'on' : ''}" data-line="${i}" ${n > 0 ? '' : 'disabled'}><span><b>${esc(it.name)}</b><small>${esc(IX.fmtN(it.qty, 0))} Sold${num(it.qty) - n > 0 ? `, ${esc(IX.fmtN(num(it.qty) - n, 0))} Already Returned` : ''}</small></span><i class="pill ${days ? 'partial' : 'draft'}">${days ? `Check Warranty: ${days} Day${days === 1 ? '' : 's'} Left` : IX.checkDays(it.pid) ? 'Check Warranty Ended' : 'No Check Warranty'}</i></button>`; }).join('')}</div>`;
    if (st.line < 0) { v.innerHTML = head + facts + lines + '<div class="card" style="margin-top:16px"><p class="muted" style="margin:0">Every Item On This Bill Is Already Returned.</p></div>'; return; }
    const it = d.items[st.line], max = left(d, st.line), back = st.kind !== 'repair';
    v.innerHTML = head + facts + lines + `<div class="ret-main"><div><h3 class="inv-h" style="margin-top:0">What Happened?</h3><div class="ret-kinds">${Object.entries(KINDS).map(([k, [l, t]]) => `<button type="button" class="ret-kind ${k === st.kind ? 'on' : ''}" data-kind="${k}" aria-pressed="${k === st.kind}"><b>${l}</b><span>${t}</span></button>`).join('')}</div>
      <div class="fg c2" style="margin-top:14px">${back && max > 1 ? `<div class="f"><label for="rN">How Many Pieces (Up To ${esc(IX.fmtN(max, 0))})</label><input class="in" id="rN" type="number" min="1" max="${max}" step="any" value="${st.qty}"></div>` : ''}
      ${st.kind === 'repair' ? `<div class="f"><label for="rC">Repair Cost Paid By Shop (${esc(s.symbol)})</label><input class="in" id="rC" type="number" min="0" step="any" value="${st.cost || ''}" placeholder="0"></div>` : ''}
      ${st.kind === 'refund' ? `<div class="f"><label for="rM">Money Returned By</label><select class="in" id="rM">${s.payMethods.map(x => `<option ${x === st.method ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>` : ''}
      ${back && it.pid ? `<div class="f"><label>Condition Of Returned Item</label>${seg('cond', st.damaged ? 'bad' : 'good', [['good', 'Good, Sell Again'], ['bad', 'Damaged']])}</div>` : ''}
      ${back && withCust(d, st.line).length ? `<div class="f span2"><label>Which Number Came Back? (${st.im.length} Of ${esc(IX.fmtN(st.qty, 0))})</label><div class="chips wrap">${withCust(d, st.line).map(k => `<button class="chip ${st.im.includes(k) ? 'on' : ''}" type="button" data-im="${esc(k)}">${esc(k)}</button>`).join('')}</div></div>` : ''}
      ${st.kind === 'replace' && IX.needsImei(it) ? `<div class="f span2"><label for="rNw">New Number Given To The Customer</label><input class="in" id="rNw" list="rNwL" value="${esc(st.nw.join(', '))}" placeholder="Scan Or Type IMEI" autocomplete="off"><datalist id="rNwL">${IX.freeSerials(it.pid).slice(0, 200).map(k => `<option value="${esc(k)}">`).join('')}</datalist></div>` : ''}</div></div>
      <div class="card" id="rEff">${effHTML(d)}</div></div>`;
    const re = () => { $('#rEff', v).innerHTML = effHTML(d); };
    const n = $('#rN', v); if (n) { n.oninput = () => { st.qty = Math.max(0, Math.min(max, num(n.value))); re(); }; n.onblur = () => { if (!(st.qty > 0)) { st.qty = Math.min(1, max); re(); } n.value = st.qty; };
      if (n) n.onchange = () => { if (withCust(d, st.line).length) { autoIm(); setTimeout(draw, 0); } }; /* redraw only when needed: a redraw here would swallow the click on Save */ }
    const nw = $('#rNw', v); if (nw) nw.oninput = () => { st.nw = nw.value.split(/[\s,;]+/).map(IX.imeiKey).filter(Boolean); };
    const c = $('#rC', v); if (c) c.oninput = () => { st.cost = Math.max(0, num(c.value)); re(); }; const m = $('#rM', v); if (m) m.onchange = () => { st.method = m.value; };
  };

  let busy = false;
  const save = () => { const d = IX.get('docs', st.doc); const it = d.items[st.line]; if (busy) return; if (st.kind !== 'repair' && !(st.qty > 0 && st.qty <= left(d, st.line))) { IX.toast('Enter How Many Pieces Came Back.', 'err'); return; }
    if (st.kind !== 'repair') { const wc = withCust(d, st.line); if (st.im.length > st.qty) { IX.toast('You Chose More Numbers Than Pieces.', 'err'); return; } if (wc.length && st.im.length < Math.min(wc.length, Math.round(st.qty))) { IX.toast('Choose Which Number Came Back.', 'err'); return; } }
    if (st.kind === 'replace') { for (const k of st.nw) { const x = IX.serials().get(k); if (x && x.known && !x.in) { IX.toast(`${k} Is Not In Stock.`, 'err'); return; } if (x && x.pid !== it.pid && x.known) { IX.toast(`${k} Belongs To Another Product.`, 'err'); return; } } if (st.nw.length > st.qty) { IX.toast('You Wrote More Numbers Than Pieces.', 'err'); return; } if (st.im.length > 1 || st.nw.length > 1) { IX.toast('Replace One Numbered Piece At A Time.', 'err'); return; } }
    busy = true;
    if (st.kind === 'replace' || st.kind === 'repair') {
      const cl = { id: IX.uid('w'), kind: st.kind, line: it.id, pid: it.pid || '', date: IX.today(), at: Date.now(), qty: st.kind === 'repair' ? 1 : st.qty };
      if (st.kind === 'replace') { cl.damaged = st.damaged; if (st.im[0]) cl.imeiBack = st.im[0]; if (st.nw[0]) cl.imeiNew = st.nw[0]; } else { cl.cost = st.cost; if (st.cost > 0) cl.exp = IX.save('expenses', { date: IX.today(), category: 'Maintenance', amount: st.cost, method: s.payMethods[0] || 'Cash', payee: '', note: `Repair: ${it.name} (${d.number})` }, true).id; }
      const o = IX.clone(d); o.claims = (o.claims || []).concat(cl); IX.save('docs', o); IX.toast(st.kind === 'replace' ? 'Replacement Saved' : 'Repair Saved'); IX.viewDoc(d.id); location.hash = 'returns'; pick(''); draw(); busy = false; return; }
    const e = effect(d); const cn = e.cn; cn.number = IX.nextNumber('credit', false); cn.id = IX.uid('d');
    if (e.adj > 0) { const o = IX.clone(d); o.payments = (o.payments || []).concat({ id: IX.uid('p'), date: cn.date, amount: e.adj, method: ADJ, ref: cn.number, cn: cn.id }); IX.save('docs', o, true); cn.payments.push({ id: IX.uid('p'), date: cn.date, amount: e.adj, method: ADJ, ref: d.number }); }
    if (st.kind === 'refund' && e.cash > 0) { cn.payments.push({ id: IX.uid('p'), date: cn.date, amount: e.cash, method: st.method, ref: 'Money Back' }); cn.payMethod = st.method; }
    const kind = st.kind; const saved = IX.save('docs', cn); IX.toast(`Return ${saved.number} Saved`); location.hash = 'returns'; pick(''); draw(); busy = false;
    if (kind === 'refund') IX.viewDoc(saved.id); else IX.newDoc('invoice', { partyId: d.partyId || '', ...(d.partySnap ? { partySnap: d.partySnap } : {}), ...(e.cash > 0 ? { exchangeOf: saved.id } : {}) }); };
  v.onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
    if (b.id === 'rOther') { pick(''); return draw(); } if (b.id === 'rGo') return save(); if (x.pick) { pick(x.pick); return draw(); } if (x.line !== undefined) { pick(st.doc, +x.line); return draw(); }
    if (x.kind) { st.kind = x.kind; st.damaged = x.kind === 'replace'; return draw(); } if (x.im) { st.im = st.im.includes(x.im) ? st.im.filter(k => k !== x.im) : st.im.concat(x.im).slice(-Math.max(1, Math.round(st.qty))); return draw(); } if (x.cond) { st.damaged = x.cond === 'bad'; draw(); } };
  IX.onData = () => { if (!busy && !v.contains(document.activeElement)) draw(); }; draw();
});
}
