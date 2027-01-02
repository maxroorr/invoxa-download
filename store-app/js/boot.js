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
let wrong = 0, wait = 0, locking = null;
IX.lock = () => locking || (locking = new Promise(res => {
  const L = $('#lock'); L.hidden = false; $('#app').inert = true; document.activeElement && document.activeElement.blur && document.activeElement.blur(); let pin = '';
  const dots = () => $('#pinDots').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('');
  $('#pinPad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '✓'].map(k => `<button data-k="${k}">${k}</button>`).join('');
  const open = () => { L.hidden = true; $('#app').inert = false; locking = null; wrong = 0; document.removeEventListener('keydown', kd); IX.sfx('ok'); res(true); };
  $('.lock-card p.muted').textContent = IX.S.staff.some(s => s.pin) && IX.feat('staff') ? 'Enter Your PIN. It Opens Your Own Menu.' : 'Enter Your PIN To Unlock INVOXA';
  { let f = $('#pinForgot'); if (!f) { f = document.createElement('button'); f.id = 'pinForgot'; f.className = 'btn sm ghost'; f.textContent = 'Forgot The Owner PIN?'; $('#pinErr').after(f); } f.hidden = !(IX.Account && IX.Account.enabled); f.onclick = () => forgot(open); }
  const tryIt = async () => { if (!pin) return; if (Date.now() < wait) { $('#pinErr').textContent = `Too Many Wrong PINs. Try Again In ${Math.ceil((wait - Date.now()) / 1000)} Seconds.`; pin = ''; dots(); return; } if (await IX.signInPin(pin)) open(); else { if (++wrong % 5 === 0) wait = Date.now() + 30000; $('#pinErr').textContent = 'Wrong PIN, Try Again'; $('.lock-card').classList.add('shake'); setTimeout(() => $('.lock-card').classList.remove('shake'), 450); pin = ''; dots(); IX.sfx('err'); } };
  const press = k => { if (L.hidden || document.querySelector('#modalRoot .modal-bg')) return; $('#pinErr').textContent = ''; if (k === 'C') pin = ''; else if (k === '✓') { tryIt(); return; } else if (pin.length < 6) pin += k; dots(); IX.sfx('tap'); if (pin.length === 6) tryIt(); };
  $('#pinPad').onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  const kd = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') { pin = pin.slice(0, -1); dots(); } else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('#pinForgot,.modal-bg'))) { e.preventDefault(); tryIt(); } };
  document.addEventListener('keydown', kd); dots();
}));
IX.memberLock = () => { if (IX.unlocked || !$('#lock').hidden || !IX.lockNeeded() || !(IX.Account && IX.Account.isMember && IX.Account.isMember())) return false; document.querySelectorAll('.modal-bg').forEach(x => x.remove()); IX.lock().then(() => IX.render()); return true; };
/* the owner proves himself with the INVOXA password, then the PIN is taken off so a new one can be set */
function forgot(open) { const m = IX.modal({ cls: 'on-lock', title: 'Forgot The Owner PIN', body: '<p class="muted" style="margin-top:0">Type The Password Of The INVOXA Account That Owns This Business. The Internet Is Needed.</p><div class="f"><label for="fgP">Password</label><input class="in" id="fgP" type="password" autocomplete="current-password"></div><p class="err" id="fgE" role="alert"></p>', foot: '<button class="btn" data-c>Cancel</button><button class="btn primary" data-ok>Open INVOXA</button>' }); m.querySelector('[data-c]').onclick = () => m.close();
  m.querySelector('[data-ok]').onclick = async e => { const b = e.target; b.disabled = true; try { await IX.Account.api('/api/auth/check', { method: 'POST', body: { org: IX.Account.orgKey(), password: m.querySelector('#fgP').value }, noAuthReset: true }); const s = IX.S.settings; s.pinHash = ''; s.ownerPin = ''; IX.save('settings', s, true); m.close(); IX.signInOwner(); open(); IX.toast('The Old PIN Is Removed. Set A New One In Settings, Security.'); } catch (x) { m.querySelector('#fgE').textContent = x.message; } b.disabled = false; }; }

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
  const s = IX.S.settings; const sel = IX.bizOf().slice();
  const m = IX.modal({ title: 'Welcome To INVOXA', size: 'wide', body: `<div class="grid" style="grid-template-columns:140px minmax(0,1fr);gap:18px;align-items:center" id="obg">
    <svg viewBox="0 0 120 120" style="width:130px;animation:float 4s ease-in-out infinite;filter:drop-shadow(0 16px 30px rgba(0,168,98,.35))"><use href="#ix-mark"/></svg>
    <div><h2 style="font-size:26px">Free Invoicing, POS & Stock — Set Up In 30 Seconds</h2><p class="muted">Tell Us Your Business Name. You Can Add Your Logo, Bank Details And Thermal Printer Later In Settings.</p></div></div>
    <div class="fg c2" style="margin-top:14px"><div class="f"><label>Business Name</label><input class="in" id="obn" placeholder="E.g. Ray Perfumes"></div><div class="f"><label>Phone / WhatsApp</label><input class="in" id="obp"></div>
    <div class="f"><label for="obc">Country</label><select class="in" id="obc">${IX.COUNTRIES.map(c => c.name).sort().map(c => `<option ${c === (s.country || s.company.country || 'Pakistan') ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="f"><label>City</label><input class="in" id="obcity"></div></div>
    <h3 class="ch" style="margin-top:18px">What Is Your Business? <span class="dim" style="font-weight:500;font-size:13px">Choose One Or More</span></h3>${IX.bizGrid(sel)}
    <label class="switch" style="margin-top:12px"><input type="checkbox" id="obs">Load Sample Data So I Can Explore (Removable Any Time)</label>`,
    foot: `<button class="btn" data-skip>Skip</button><button class="btn primary" data-go><svg class="i"><use href="#i-check"/></svg>Start Using INVOXA</button>` });
  if (innerWidth < 600) m.querySelector('#obg').style.gridTemplateColumns = 'minmax(0,1fr)';
  IX.bizClicks(m, sel);
  const finish = (save) => {
    IX.newsMute(IX.RELEASE.id); s.bizAsked = 1;
    if (save) { const name = m.querySelector('#obn').value.trim(); IX.setCountry(m.querySelector('#obc').value); if (sel.length) IX.applyBiz(sel, true);
      IX.saveSettings({ company: { name: name || s.company.name, phone: m.querySelector('#obp').value.trim(), city: m.querySelector('#obcity').value.trim() }, onboarded: true });
      if (m.querySelector('#obs').checked) IX.loadSample(); }
    else IX.saveSettings({ onboarded: true });
    m.close(); IX.paintMe(); IX.render();
  };
  m.querySelector('[data-go]').onclick = () => finish(true);
  m.querySelector('[data-skip]').onclick = () => finish(false);
}

/* a new account is welcomed; everyone else sees what is new, or is asked once for the kind of business */
function welcome(x) { const s = IX.S.settings; if (document.querySelector('.modal-bg') || !$('#lock').hidden) return; if (!s.onboarded && !IX.hasLocalData()) { if (x !== 'late' && !IX.me && IX.book === 'main') IX.demo ? IX.demoStart() : onboard(); return; } if (!IX.maybeNews()) askBiz(); }
function askBiz() { const s = IX.S.settings; if (s.biz || s.bizAsked || IX.me || IX.demo) return; s.bizAsked = 1; IX.save('settings', s, true); IX.chooseBiz(); }
function automation() {
  const r = IX.runRecurring(); const e = IX.runRepeatExpenses();
  if (r || e) IX.toast([r && `${r} Recurring Invoice${r > 1 ? 's' : ''} Created`, e && `${e} Repeating Expense${e > 1 ? 's' : ''} Added`].filter(Boolean).join(' · '));
  if (r || e) IX.Store.emit('all');
}

const $$nav = () => document.querySelectorAll('.nav-a').forEach(a => a.classList.toggle('on', a.dataset.r === IX.current()));
/* global events */
function wire() {
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const k = a.dataset.act;
    if (k === 'new-product') return IX.editProduct(); if (k === 'new-expense' && IX.canGo('expenses')) return IX.editExpense(); if (!IX.can('bills')) return IX.toast('You Can Not Make Bills.', 'err'); if (k === 'new-invoice') IX.newDoc('invoice'); else if (k === 'new-quote') IX.newDoc('quote'); else if (k === 'new-expense') IX.editExpense(); else if (k === 'new-receipt') IX.newDoc('receipt');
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
  $('#meBox').onclick = () => { if (!IX.canGo('settings')) return; location.hash = 'settings'; IX.openSettingsTab('company'); };
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if (!$('#lock').hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); IX.palette(); return; }
    if (e.altKey && !e.ctrlKey) { if (!$('#lock').hidden) return; const ok = IX.can('bills'); const map = { n: () => ok && IX.newDoc('invoice'), q: () => ok && IX.newDoc('quote'), c: () => ok && IX.editParty('customers'), p: () => IX.editProduct(), e: () => IX.canGo('expenses') && IX.editExpense(), r: () => ok && IX.newDoc('receipt') }; const f = map[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); } }
    if (!typing && e.key === '/' && !document.querySelector('.modal-bg')) { e.preventDefault(); IX.palette(); }
  });
  window.addEventListener('hashchange', IX.render);
  IX.Store.onChange(k => { if (['staff', 'sync', 'all', 'branches'].includes(k)) { if (IX.me === null && document.documentElement.classList.contains('is-staff')) { IX.lock().then(() => IX.render()); return; } /* a team member's computer never stays open for everything: the PIN is asked as soon as it is known */ if (IX.memberLock()) return; IX.paintLock(); IX.paintBranch(); if (k === 'sync') { IX.buildNav(); $$nav(); } } IX.onData && !document.querySelector('.modal-bg .editor') && IX.onData(); IX.updateBadges(); });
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
  // first paint quickly from local data (never behind a PIN)
  const locked = IX.lockNeeded(); if (!locked) IX.render(); else $('#app').style.visibility = 'hidden';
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
  if (IX.lockNeeded()) { $('#app').style.visibility = 'hidden'; await IX.lock(); } $('#app').style.visibility = '';
  IX.paintLock(); IX.paintBranch(); IX.Photos.push(); IX.paintMe(); IX.paintSound();
  automation(); IX.startDaily();
  IX.render(); Promise.race([(IX.Account && IX.Account.Sync && IX.Account.Sync.first) || Promise.resolve(), new Promise(r => setTimeout(() => r('late'), 15000))]).then(x => setTimeout(() => welcome(x), 700));
  desktopSetup();
  if (IX.Store.pending.size) IX.Store.flush();
  console.info('INVOXA ready in', Math.round(performance.now() - t0), 'ms');
})();
}
