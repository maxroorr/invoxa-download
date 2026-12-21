/* INVOXA boot: splash, lock, sync, shortcuts, desktop install, onboarding, automation */
{
const IX = window.IX; const { $, esc } = IX;

IX.setSync = (st) => {
  const el = $('#sync'); if (!el) return;
  const acct = !!(IX.Account && IX.Account.enabled && IX.Account.license);
  const online = acct && st !== 'local' && navigator.onLine;
  const cl = IX.Store.cloud || online;
  el.classList.toggle('cloud', cl); el.classList.toggle('busy', st === 'busy'); el.classList.toggle('offline', acct && !online);
  el.querySelector('b').textContent = cl ? (st === 'busy' ? 'Syncing…' : 'Synced To Cloud') : acct ? 'Offline · Saved On This PC' : (window.native ? 'Saved On This PC' : 'Saved On This Device');
  el.title = acct ? (online ? 'Everything Is Saved On This Device And Backed Up To Your INVOXA Account' : 'Working Offline — Everything Is Saved On This Device And Will Sync When The Internet Is Back') : IX.Store.cloud ? 'Your Data Is Saved Privately To Your Claude Account And This Device' : 'Your Data Is Saved In This Browser';
};
addEventListener('offline', () => IX.setSync && IX.setSync('local'));
IX.paintMe = () => { const s = IX.S.settings; const a = $('#meAvatar'); if (!a) return; const key = (s.company.logo || '').length + '|' + (s.company.logo || '').slice(-40) + '|' + s.company.name; if (a.dataset.k === key) return; a.dataset.k = key;
  a.classList.toggle('has-logo', !!s.company.logo); a.innerHTML = s.company.logo ? `<img src="${s.company.logo}" alt="">` : esc((s.company.name || 'N').trim().slice(0, 1).toUpperCase()); a.title = s.company.name || ''; };
IX.paintSound = () => $('#soundBtn').classList.toggle('off', !IX.S.settings.sound);

/* PIN lock */
IX.lock = () => new Promise(res => {
  const L = $('#lock'); L.hidden = false; let pin = '';
  const dots = () => $('#pinDots').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('');
  $('#pinPad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '✓'].map(k => `<button data-k="${k}">${k}</button>`).join('');
  const tryIt = async () => { if ((await IX.sha(pin)) === IX.S.settings.pinHash) { L.hidden = true; document.removeEventListener('keydown', kd); IX.sfx('ok'); res(true); } else { $('#pinErr').textContent = 'Wrong PIN — Try Again'; $('.lock-card').classList.add('shake'); setTimeout(() => $('.lock-card').classList.remove('shake'), 450); pin = ''; dots(); IX.sfx('err'); } };
  const press = k => { $('#pinErr').textContent = ''; if (k === 'C') pin = ''; else if (k === '✓') { tryIt(); return; } else if (pin.length < 6) pin += k; dots(); IX.sfx('tap'); if (pin.length === 6) tryIt(); };
  $('#pinPad').onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  const kd = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') { pin = pin.slice(0, -1); dots(); } else if (e.key === 'Enter') tryIt(); };
  document.addEventListener('keydown', kd); dots();
});

/* app icon for the desktop app (drawn, 256px) */
function drawIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 256, 256, 0); g.addColorStop(0, '#0b2a1b'); g.addColorStop(1, '#14402b');
  x.fillStyle = g; x.beginPath(); x.roundRect(12, 12, 232, 232, 64); x.fill();
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(70, 56); x.lineTo(158, 56); x.lineTo(192, 90); x.lineTo(192, 200); x.quadraticCurveTo(192, 212, 180, 212); x.lineTo(70, 212); x.quadraticCurveTo(58, 212, 58, 200); x.lineTo(58, 68); x.quadraticCurveTo(58, 56, 70, 56); x.fill();
  x.fillStyle = '#a8eccb'; x.beginPath(); x.moveTo(158, 56); x.lineTo(158, 82); x.quadraticCurveTo(158, 90, 166, 90); x.lineTo(192, 90); x.fill();
  const lg = x.createLinearGradient(80, 100, 160, 180); lg.addColorStop(0, '#3cf0a0'); lg.addColorStop(1, '#00a862');
  x.strokeStyle = lg; x.lineWidth = 24; x.lineCap = 'round'; x.beginPath(); x.moveTo(82, 108); x.lineTo(158, 180); x.moveTo(158, 108); x.lineTo(82, 180); x.stroke();
  return c.toDataURL('image/png');
}
async function desktopSetup() {
  try {
    const d = window.claude && window.claude.use ? await window.claude.use('desktop') : null; if (!d) return;
    if (d.app && d.app.dock) { d.app.dock.setIcon(drawIcon()).catch(() => {}); const od = IX.S.docs.filter(x => IX.status(x) === 'overdue').length; d.app.dock.setBadge(od ? String(od) : '').catch(() => {}); return; }
    const box = $('#installBox'); const st = await d.install?.state();
    const offer = (state) => {
      if (state === 'opened' || state === 'cancelled') return;
      const open = state === 'installed' && d.install.open;
      if (open || state === 'available') { box.innerHTML = `<button class="btn" style="width:100%;justify-content:center"><svg class="i"><use href="#i-pdf"/></svg>${open ? 'Open Desktop App' : 'Install As Windows App'}</button>`;
        box.firstElementChild.onclick = () => d.install[open ? 'open' : 'request']().then(offer, () => {}); }
      else box.innerHTML = '';
    };
    offer(st);
  } catch (e) {}
}

/* first run */
IX.onboard = onboard;
function onboard() {
  const s = IX.S.settings;
  const m = IX.modal({ title: 'Welcome To INVOXA', size: 'wide', body: `<div class="grid" style="grid-template-columns:140px minmax(0,1fr);gap:18px;align-items:center" id="obg">
    <svg viewBox="0 0 120 120" style="width:130px;animation:float 4s ease-in-out infinite;filter:drop-shadow(0 16px 30px rgba(0,168,98,.35))"><use href="#ix-mark"/></svg>
    <div><h2 style="font-size:26px">Free Invoicing, POS & Stock — Set Up In 30 Seconds</h2><p class="muted">Tell Us Your Business Name. You Can Add Your Logo, Bank Details And Thermal Printer Later In Settings.</p></div></div>
    <div class="fg c2" style="margin-top:14px"><div class="f"><label>Business Name</label><input class="in" id="obn" placeholder="E.g. Ray Perfumes"></div><div class="f"><label>Phone / WhatsApp</label><input class="in" id="obp"></div>
    <div class="f"><label>Currency</label><select class="in" id="obc">${IX.CURRENCIES.map(([c, n]) => `<option value="${c}" ${c === s.currency ? 'selected' : ''}>${c} · ${n}</option>`).join('')}</select></div><div class="f"><label>City</label><input class="in" id="obcity"></div></div>
    <label class="switch" style="margin-top:12px"><input type="checkbox" id="obs" checked>Load Sample Data So I Can Explore (Removable Any Time)</label>`,
    foot: `<button class="btn" data-skip>Skip</button><button class="btn primary" data-go><svg class="i"><use href="#i-check"/></svg>Start Using INVOXA</button>` });
  if (innerWidth < 600) m.querySelector('#obg').style.gridTemplateColumns = 'minmax(0,1fr)';
  const finish = (save) => {
    if (save) { const name = m.querySelector('#obn').value.trim(); const cur = IX.CURRENCIES.find(c => c[0] === m.querySelector('#obc').value);
      IX.saveSettings({ company: { name: name || s.company.name, phone: m.querySelector('#obp').value.trim(), city: m.querySelector('#obcity').value.trim() }, currency: cur[0], symbol: cur[2], onboarded: true });
      if (m.querySelector('#obs').checked) IX.loadSample(); }
    else IX.saveSettings({ onboarded: true });
    m.close(); IX.paintMe(); IX.render();
  };
  m.querySelector('[data-go]').onclick = () => finish(true);
  m.querySelector('[data-skip]').onclick = () => finish(false);
}

function automation() {
  const r = IX.runRecurring(); const e = IX.runRepeatExpenses();
  if (r || e) IX.toast([r && `${r} Recurring Invoice${r > 1 ? 's' : ''} Created`, e && `${e} Repeating Expense${e > 1 ? 's' : ''} Added`].filter(Boolean).join(' · '));
  if (r || e) IX.Store.emit('all');
}

/* global events */
function wire() {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const k = a.dataset.act;
    if (k === 'new-invoice') IX.newDoc('invoice'); else if (k === 'new-quote') IX.newDoc('quote'); else if (k === 'new-expense') IX.editExpense(); else if (k === 'new-receipt') IX.newDoc('receipt');
  });
  $('#searchBtn').onclick = () => IX.palette();
  $('#bellBtn').onclick = () => IX.alertsPanel();
  const paintTheme = () => { const p = IXTheme.get(); $('#themeBtn use').setAttribute('href', p === 'auto' ? '#i-auto' : p === 'dark' ? '#i-moon' : '#i-sun'); };
  IX.paintTheme = paintTheme; paintTheme();
  $('#themeBtn').onclick = e => { e.stopPropagation(); const old = document.querySelector('.theme-dd'); if (old) { old.remove(); return; }
    const cur = IXTheme.get(); const dd = document.createElement('div'); dd.className = 'theme-dd';
    dd.innerHTML = [['light', 'sun', 'Light', 'Bright Theme All Day'], ['dark', 'moon', 'Dark', 'Easy On The Eyes At Night'], ['auto', 'auto', 'Auto (Morning & Night)', 'Light 6 AM – 6 PM, Dark After']].map(([k, ic, l, sub]) => `<button data-th="${k}" class="${k === cur ? 'on' : ''}"><svg class="i"><use href="#i-${ic}"/></svg><span>${l}<small>${sub}</small></span></button>`).join('');
    $('#themeBtn').parentElement.appendChild(dd);
    dd.onclick = ev => { const b = ev.target.closest('[data-th]'); if (!b) return; IXTheme.set(b.dataset.th); IX.saveSettings({ theme: b.dataset.th }); paintTheme(); dd.remove(); IX.render(); };
    setTimeout(() => document.addEventListener('click', function off(ev) { if (!dd.contains(ev.target)) { dd.remove(); document.removeEventListener('click', off); } }), 0); };
  $('#soundBtn').onclick = () => { IX.saveSettings({ sound: !IX.S.settings.sound }); IX.paintSound(); IX.sfx('pop'); };
  IX.closeSide = () => { $('#side').classList.remove('open'); $('#sideScrim').classList.remove('on'); };
  const openSide = () => { $('#side').classList.add('open'); $('#sideScrim').classList.add('on'); };
  $('#menuBtn').onclick = () => $('#side').classList.contains('open') ? IX.closeSide() : openSide();
  $('#tabMore').onclick = openSide; $('#sideScrim').onclick = IX.closeSide;
  $('#meBox').onclick = () => { location.hash = 'settings'; IX.openSettingsTab('company'); };
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); IX.palette(); return; }
    if (e.altKey && !e.ctrlKey) { const map = { n: () => IX.newDoc('invoice'), q: () => IX.newDoc('quote'), c: () => IX.editParty('customers'), p: () => IX.editProduct(), e: () => IX.editExpense(), r: () => IX.newDoc('receipt') }; const f = map[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); } }
    if (!typing && e.key === '/' && !document.querySelector('.modal-bg')) { e.preventDefault(); IX.palette(); }
  });
  window.addEventListener('hashchange', IX.render);
  IX.Store.onChange(() => { IX.onData && !document.querySelector('.modal-bg .editor') && IX.onData(); IX.updateBadges(); });
}

/* boot */
(async function boot() {
  const t0 = performance.now();
  IX.Store.loadLocal(); IX.bump();
  if (IX.S.settings.theme && IX.S.settings.theme !== IXTheme.get()) IXTheme.set(IX.S.settings.theme);
  if (!IX.S.settings.ui12) { IX.S.settings.sound = false; IX.S.settings.ui12 = true; }
  try { const b = window.INVOXA_BUILD; $('#verTxt').textContent = 'INVOXA Invoice Studio' + (b && b.version ? ' v' + b.version : ''); } catch (e) {}
  IX.injectPaperCSS(); IX.buildNav(); wire(); IX.paintMe(); IX.paintSound(); IX.setSync('local');
  const hadLocal = IX.hasLocalData() || IX.S.settings.onboarded;
  // first paint quickly from local data
  IX.render();
  const minSplash = new Promise(r => setTimeout(r, 120));
  // cloud sync (private per-user)
  let cloud = false;
  if (IX.Account && IX.Account.enabled) {
    await minSplash;
    const sp = $('#splash'); sp.classList.add('out'); setTimeout(() => sp.remove(), 400);
    const g = await IX.Account.gate();
    // a different business signed in on this system: start from a clean local copy
    let prev = ''; try { prev = localStorage.getItem('invoxa.orgLocal') || ''; } catch (e) {}
    if (prev && prev !== g.org) IX.resetLocalData && IX.resetLocalData();
    try { localStorage.setItem('invoxa.orgLocal', g.org); } catch (e) {}
    IX.Account.Sync.start(); IX.Account.paint(); IX.setSync(navigator.onLine ? 'cloud' : 'local');
    cloud = { hasRemote: true };
  } else {
    cloud = await Promise.race([IX.Store.connect(), new Promise(r => setTimeout(() => r(false), 9000))]);
    IX.setSync('cloud');
    await minSplash;
    const sp = $('#splash'); sp.classList.add('out'); setTimeout(() => sp.remove(), 400);
  }
  if (IX.S.settings.pinHash) await IX.lock();
  IX.paintMe(); IX.paintSound();
  automation();
  IX.render();
  desktopSetup();
  if (IX.Store.pending.size) IX.Store.flush();
  console.info('INVOXA ready in', Math.round(performance.now() - t0), 'ms');
})();
}
