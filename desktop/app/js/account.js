/* INVOXA accounts: sign in / sign up with email OTP, plans & payments, signed per-system licence, team, cloud sync */
{
const IX = window.IX; const { $, $$, esc } = IX;
const BUILD = window.INVOXA_BUILD || null;          // { api, platform } — absent in the free demo (artifact)
let API = BUILD ? BUILD.api : '';
// pick the first INVOXA Cloud address that answers (custom domain first, then the backup address)
const apiReady = (async () => { const list = (BUILD && BUILD.apis) || [API]; if (list.length < 2) return;
  for (const u of list) { try { const c = new AbortController(); setTimeout(() => c.abort(), 6000); const r = await fetch(u + '/api/health', { signal: c.signal }); const j = r.ok ? await r.json().catch(() => null) : null; if (j && j.app === 'INVOXA Cloud') { API = u; return; } } catch (e) {} } })();
const N = window.native || null;
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && /nexorallc\.co/.test(t.src || '')) t.remove(); }, true);
const A = IX.Account = { enabled: !!BUILD && !IX.demo, token: '', me: null, org: null, license: null, pub: null, plans: null, cfg: null };

/* ---------------- secure local storage ---------------- */
const KS = 'invoxa.acct';
function loadStore() { try { const raw = N && N.secureGet ? N.secureGet(KS) : localStorage.getItem(KS); return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; } }
function saveStore(o) { const t = JSON.stringify(o); try { if (N && N.secureSet) N.secureSet(KS, t); else localStorage.setItem(KS, t); } catch (e) {} }
let ST = loadStore();
const persist = () => saveStore(ST);

/* ---------------- device identity ---------------- */
async function device() {
  if (N && N.deviceInfo) { const d = await N.deviceInfo(); return { hash: d.hash, name: d.name, os: d.os, platform: 'desktop', version: BUILD.version, app: BUILD.store ? 'store' : 'desktop' }; }
  if (!ST.dev) { ST.dev = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''); persist(); }
  const ua = navigator.userAgent; const mob = BUILD.platform === 'mobile' || /Android|iPhone|iPad/i.test(ua);
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : 'Web';
  return { hash: ST.dev, name: (mob ? os + ' Phone' : os + ' Browser'), os, platform: mob ? 'mobile' : 'web', version: BUILD.version, app: BUILD.platform };
}

/* ---------------- API ---------------- */
async function api(path, opt = {}) {
  let r;
  try { r = await fetch(API + path, { method: opt.method || 'GET', headers: { 'Content-Type': 'application/json', ...(ST.token ? { Authorization: 'Bearer ' + ST.token } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined }); }
  catch (e) { const x = new Error('No Internet Connection. Please check your connection and try again.'); x.offline = true; throw x; }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && ST.token && !opt.noAuthReset) { ST.token = ''; persist(); }
  if (!r.ok) { const x = new Error(j.error || 'Something went wrong.'); x.status = r.status; x.data = j; throw x; }
  return j;
}
A.api = api;

/* ---------------- licence verification (ECDSA P-256 signed by INVOXA Cloud) ---------------- */
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function verifyLicense(tok, devHash) {
  try {
    if (!tok || !ST.pub) return null;
    const [body, sig] = tok.split('.');
    const key = await crypto.subtle.importKey('jwk', ST.pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(sig), new TextEncoder().encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(b64u(body)));
    if (p.dev !== devHash) return null;
    return p;
  } catch (e) { return null; }
}
const licValid = p => p && (p.plan === 'lifetime' || !p.exp || p.exp > Date.now());

/* ---------------- gate: runs before the app opens ----------------
   Offline first: a signed licence already on this system opens INVOXA instantly with no internet.
   The internet is only needed to sign in the first time, to pay, and (silently, in the background) to refresh. */
const CLOCK_SLACK = 15 * 60e3;
function stampSeen() { const now = Date.now(); if (now > (ST.seen || 0)) { ST.seen = now; persist(); } }
async function offlineLicence(dev) {
  if (!ST.token || !ST.lic || !ST.pub) return null;
  const p = await verifyLicense(ST.lic, dev.hash);
  if (!p || !licValid(p)) return null;
  if (ST.seen && Date.now() < ST.seen - CLOCK_SLACK) return null; // clock was turned back: confirm online once
  return p;
}
A.gate = async () => {
  if (!A.enabled) return { demo: true };
  const dev = await device(); A.device = dev;
  A.cfg = ST.cfg || null; A.plans = ST.cfg?.plans || null; if (ST.me) A.me = ST.me;
  const fast = await offlineLicence(dev);
  if (fast) {
    A.license = fast; A.offline = true; stampSeen();
    setTimeout(() => backgroundRefresh(), 1200);
  } else {
    shell('<div class="ac-wait"><span class="spin"></span><p class="ac-sub">Connecting To INVOXA Cloud…</p></div>');
    await apiReady;
    try { const pub = await api('/api/public'); A.cfg = pub; A.plans = pub.plans; if (!ST.pub) ST.pub = pub.publicKey; ST.cfg = pub; persist(); } catch (e) {}
    for (;;) {
      if (!ST.token) await authScreen();
      try {
        const r = await api('/api/license/activate', { method: 'POST', body: { device: dev, orgId: ST.org || undefined } });
        if (r.ok) { const p = await verifyLicense(r.license, dev.hash); if (!p) throw new Error('Licence check failed.'); ST.lic = r.license; ST.org = r.org.id; ST.checked = Date.now(); persist(); stampSeen(); A.org = r.org; A.license = p; break; }
        A.org = r.org;
        if (r.reason === 'expired') { await planScreen(true); continue; }
        if (r.reason === 'limit') { await limitScreen(r); continue; }
      } catch (e) {
        if (e.status === 401) { ST.token = ''; persist(); continue; }
        await message('Internet Needed Once', (e.offline ? 'INVOXA needs the internet one time to sign in and activate this system. After that it works fully offline.' : e.message), 'Try Again');
      }
    }
    hideShell();
    setTimeout(() => backgroundRefresh(true), 50);
  }
  if (A.me && A.me.user && A.me.user.role === 'admin') addAdminNav();
  setInterval(() => { stampSeen(); }, 10 * 60e3);
  setInterval(() => backgroundRefresh(), 3 * 3600e3);
  window.addEventListener('online', () => backgroundRefresh());
  return { org: ST.org, license: A.license };
};
/* runs quietly when the internet is there; never blocks the app */
let refreshing = false;
async function backgroundRefresh(skipLicence) {
  if (!A.enabled || !ST.token || refreshing) return; refreshing = true;
  try {
    await apiReady;
    try { const pub = await api('/api/public'); A.cfg = pub; A.plans = pub.plans; ST.cfg = pub; if (!ST.pub) ST.pub = pub.publicKey; persist(); showAnnouncement(pub.maintenance ? { id: 'mt-' + pub.maintenance.length, text: pub.maintenance, tone: 'warn' } : pub.announcement); } catch (e) { if (e.offline) { refreshing = false; IX.setSync && IX.setSync('local'); return; } }
    try { A.me = await api('/api/me'); ST.me = A.me; persist(); if (A.me.user.role === 'admin') addAdminNav(); IX.memberLock && IX.memberLock(); } catch (e) {}
    // Store build: keep Microsoft Store subscriptions in step (renewals / cancellations) — at most every 12 hours
    if (window.INVOXA_BUILD?.store && N && N.storeKeys && (!ST.msSync || Date.now() - ST.msSync > 432e5)) { ST.msSync = Date.now(); persist(); try { const r = await storeSync(true); if (r && r.activated) skipLicence = false; } catch (e) {} }
    if (!skipLicence) await recheck();
    A.offline = false;
  } finally { refreshing = false; }
}
async function recheck() {
  if (!A.enabled || !ST.token) return;
  try { const r = await api('/api/license/activate', { method: 'POST', body: { device: A.device, orgId: ST.org } });
    if (r.ok) { const p = await verifyLicense(r.license, A.device.hash); if (p) { ST.lic = r.license; ST.checked = Date.now(); persist(); stampSeen(); A.license = p; A.org = r.org; paintPlanChip(); } }
    else { ST.lic = ''; persist(); IX.toast(r.reason === 'expired' ? 'Your Plan Has Ended — Renew To Keep Using INVOXA.' : 'This System Is No Longer Active On Your Plan.', 'err'); setTimeout(() => location.reload(), 2500); }
  } catch (e) { if (e.status === 401) { ST.token = ''; ST.lic = ''; persist(); IX.toast('You Were Signed Out — Please Sign In Again.', 'err'); setTimeout(() => location.reload(), 2500); } }
}
/* message from the INVOXA team (set in the admin dashboard) */
function showAnnouncement(an) {
  if (!an || !an.text || !an.id) return;
  if (an.until && Date.now() > an.until) return;
  if ((ST.annSeen || '') === an.id) return;
  if ($('#annBar')) return;
  if (document.getElementById('acct')) { setTimeout(() => showAnnouncement(an), 1500); return; }
  const b = document.createElement('div'); b.id = 'annBar'; b.className = 'ann ann-' + (an.tone || 'info');
  b.innerHTML = `<span class="ann-dot"></span><span class="ann-t">${esc(an.text)}</span>${an.link ? `<a href="${esc(an.link)}" ${an.link.startsWith('#') ? '' : 'target="_blank" rel="noopener"'}>${esc(an.linkText || 'Learn More')}</a>` : ''}<button aria-label="Close">×</button>`;
  b.querySelector('button').onclick = () => { ST.annSeen = an.id; persist(); b.remove(); };
  const top = document.getElementById('top'); if (top && !document.getElementById('acct')) { b.classList.add('inline'); top.after(b); } else document.body.appendChild(b);
}

/* ---------------- full-screen auth UI ---------------- */
function shell(inner) {
  let el = $('#acct'); if (!el) { el = document.createElement('div'); el.id = 'acct'; document.body.appendChild(el); }
  el.hidden = false; el.innerHTML = `<div class="ac-bg"><div class="ac-orb a"></div><div class="ac-orb b"></div></div>
   <div class="ac-wrap"><div class="ac-side"><svg viewBox="0 0 512 512" class="ac-logo"><use href="#ix-mark"/></svg><h1>INVOXA</h1><p>Invoice Studio</p>
     <ul><li>Invoices, Quotes And Receipts In Seconds</li><li>Quick POS With Thermal Printing</li><li>Stock, Reports And Automation</li><li>Your Data On PC, Phone And Web</li></ul>
     <div class="ac-nx"><span class="nx-lock"><img src="brand/nexora-n.png" alt=""><span><b>NEXORA</b><small>LLC</small></span></span><span>Made By NEXORA LLC</span></div></div>
   <div class="ac-card">${inner}</div></div>`;
  return el;
}
const hideShell = () => { const el = $('#acct'); if (el) el.hidden = true; };
function message(title, text, btn) { return new Promise(res => { const el = shell(`<h2>${esc(title)}</h2><p class="ac-sub">${esc(text)}</p><button class="btn primary ac-go" id="acOk">${esc(btn)}</button>`); el.querySelector('#acOk').onclick = () => res(); }); }
function field(id, label, type = 'text', extra = '') { return `<div class="f"><label for="${id}">${label}</label><input class="in" id="${id}" type="${type}" ${extra}></div>`; }

function authScreen(mode = 'signin') {
  return new Promise(resolve => {
    let email = '', otpPurpose = 'verify';
    const views = {
      signin: () => `<h2>Welcome Back</h2><p class="ac-sub">Sign In To Continue To INVOXA.</p>
        ${field('aE', 'Email', 'email', 'autocomplete="username"')}${field('aP', 'Password', 'password', 'autocomplete="current-password"')}
        <p class="ac-err" id="aErr"></p><button class="btn primary ac-go" data-do="signin">Sign In</button>
        <div class="ac-links"><a href="#" data-v="forgot">Forgot Password?</a><a href="#" data-v="signup">Create Free Account</a></div>`,
      signup: () => `<h2>Start Your Free Trial</h2><p class="ac-sub">${A.plans ? A.plans.trial.days : 3} Days Free. No Payment Needed.</p>
        ${field('aN', 'Full Name', 'text', 'autocomplete="name"')}${field('aE', 'Email', 'email', 'autocomplete="email"')}${field('aPh', 'Phone / WhatsApp (Optional)', 'tel')}${field('aP', 'Password (8+ Characters, Letters And Numbers)', 'password', 'autocomplete="new-password"')}
        <p class="ac-err" id="aErr"></p><button class="btn primary ac-go" data-do="signup">Create Account</button>
        <div class="ac-links"><span>Already Have An Account?</span><a href="#" data-v="signin">Sign In</a></div>`,
      otp: () => `<h2>Check Your Email</h2><p class="ac-sub">We Sent A 6-Digit Code To <b>${esc(email)}</b></p>
        <div class="otp" id="otp">${'<input inputmode="numeric" maxlength="1">'.repeat(6)}</div>
        <p class="ac-err" id="aErr"></p><button class="btn primary ac-go" data-do="otp">Verify</button>
        <div class="ac-links"><a href="#" data-do="resend">Send A New Code</a><a href="#" data-v="signin">Use Another Account</a></div><p class="ac-sub" style="margin-top:12px">Not There? Check Your Spam Folder Too.</p>`,
      forgot: () => `<h2>Reset Password</h2><p class="ac-sub">Enter Your Email And We Will Send A Reset Code.</p>${field('aE', 'Email', 'email')}<p class="ac-err" id="aErr"></p><button class="btn primary ac-go" data-do="forgot">Send Code</button><div class="ac-links"><a href="#" data-v="signin">Back To Sign In</a></div>`,
      reset: () => `<h2>Choose A New Password</h2><p class="ac-sub">Code Sent To <b>${esc(email)}</b></p>${field('aC', '6-Digit Code', 'text', 'inputmode="numeric" maxlength="6"')}${field('aP', 'New Password', 'password', 'autocomplete="new-password"')}<p class="ac-err" id="aErr"></p><button class="btn primary ac-go" data-do="reset">Save Password</button>
        <div class="ac-links"><a href="#" data-do="resend">Send A New Code</a><a href="#" data-v="forgot">Use Another Email</a></div><p class="ac-sub" style="margin-top:12px">Not There? Check Your Spam Folder Too.</p>`
    };
    let waitT = 0; // the server allows a new code every 45 seconds
    const cool = () => { clearInterval(waitT); let n = 45; const paint = () => { const a = $('#acct [data-do=resend]'); if (!a) return clearInterval(waitT); a.textContent = n > 0 ? `Send A New Code (${n}s)` : 'Send A New Code'; a.style.opacity = n > 0 ? .55 : ''; a.dataset.wait = n > 0 ? 1 : ''; if (n-- <= 0) clearInterval(waitT); }; paint(); waitT = setInterval(paint, 1000); };
    const draw = v => {
      mode = v; const el = shell(views[v]());
      const card = el.querySelector('.ac-card'); card.classList.remove('ac-enter'); void card.offsetWidth; card.classList.add('ac-enter');
      el.querySelector('input')?.focus(); if (v === 'otp' || v === 'reset') cool();
      const boxes = $$('#otp input', el);
      boxes.forEach((b, i) => { b.addEventListener('input', () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); if (boxes.every(x => x.value)) run('otp'); });
        b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
        b.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length === 6) { e.preventDefault(); boxes.forEach((x, k) => x.value = t[k]); run('otp'); } }); });
      el.onclick = e => { const v2 = e.target.closest('[data-v]'); if (v2) { e.preventDefault(); draw(v2.dataset.v); } const d = e.target.closest('[data-do]'); if (d) { e.preventDefault(); run(d.dataset.do); } };
      el.onkeydown = e => { if (e.key === 'Enter') { const b = el.querySelector('.ac-go'); b && run(b.dataset.do); } };
    };
    const err = m => { const e = $('#aErr'); if (e) { e.textContent = m; e.parentElement.classList.remove('shake'); void e.offsetWidth; e.parentElement.classList.add('shake'); } IX.sfx('err'); };
    const busy = on => { const b = $('#acct .ac-go'); if (b) { b.disabled = on; b.classList.toggle('busy', on); } };
    const finish = r => { ST.token = r.token; persist(); hideShell(); IX.sfx('ok'); resolve(); };
    const run = async what => {
      const v = id => ($('#' + id)?.value || '').trim();
      busy(true);
      try {
        if (what === 'signin') { email = v('aE'); const r = await api('/api/auth/login', { method: 'POST', body: { email, password: $('#aP').value, device: A.device } }); if (r.token) return finish(r); otpPurpose = r.otp === 'login' ? 'login' : 'verify'; draw('otp'); IX.toast(r.message); }
        else if (what === 'signup') { email = v('aE'); const r = await api('/api/auth/register', { method: 'POST', body: { name: v('aN'), email, phone: v('aPh'), password: $('#aP').value } }); otpPurpose = 'verify'; draw('otp'); IX.toast(r.message); }
        else if (what === 'otp') { const code = $$('#otp input').map(x => x.value).join(''); if (code.length < 6) { err('Enter All 6 Digits.'); return; } const r = await api('/api/auth/verify', { method: 'POST', body: { email, code, purpose: otpPurpose, device: A.device } }); return finish(r); }
        else if (what === 'resend') { if ($('#acct [data-do=resend]')?.dataset.wait) return; err(''); await api('/api/auth/resend', { method: 'POST', body: { email, purpose: otpPurpose } }); cool(); IX.toast('A New Code Is On Its Way.'); }
        else if (what === 'forgot') { email = v('aE'); await api('/api/auth/forgot', { method: 'POST', body: { email } }); otpPurpose = 'reset'; draw('reset'); IX.toast('Code Sent To ' + email); }
        else if (what === 'reset') { await api('/api/auth/reset', { method: 'POST', body: { email, code: v('aC'), password: $('#aP').value } }); IX.toast('Password Changed — Please Sign In.'); draw('signin'); $('#aE').value = email; }
      } catch (e) { err(e.message); if (what === 'otp') $$('#otp input').forEach(x => x.value = ''); }
      finally { busy(false); }
    };
    draw(mode);
  });
}

/* ---------------- plans & checkout ---------------- */
const rs = n => 'Rs ' + Number(n || 0).toLocaleString('en-US');
function planCards(current) {
  const P = A.plans || {}; const rate = A.cfg?.usdt?.rate || 280; const STORE = !!window.INVOXA_BUILD?.store;
  const card = (k, tag, feats, hot) => { const p = P[k]; if (!p) return ''; const usd = Math.ceil(p.pkr / rate * 100) / 100;
    return `<div class="pl ${hot ? 'hot' : ''} ${current === k ? 'cur' : ''}">${tag ? `<span class="pl-tag">${tag}</span>` : ''}<h3>${esc(p.name)}</h3>
      <div class="pl-price">${p.official ? `<s>${rs(p.official)}</s>` : ''}<b>${rs(p.pkr)}</b><span>${k === 'monthly' ? '/ Month' : k === 'yearly' ? '/ Year' : 'One Time'}</span></div>
      ${STORE ? '' : `<div class="pl-usd">≈ ${usd} USDT</div>`}<ul>${feats.map(f => `<li>${f}</li>`).join('')}</ul>
      <button class="btn ${hot ? 'primary' : ''} pl-buy" data-plan="${k}">${current === k ? 'Renew' : 'Choose ' + esc(p.name)}</button></div>`; };
  return `<div class="plans">
    ${card('monthly', P.monthly?.official ? 'Launch Price' : '', [`${P.monthly?.systems || 1} System (PC)`, 'All Features Unlocked', 'Phone & Web Access', 'Cloud Sync & Backup', 'Email Support'])}
    ${card('yearly', 'Best Value', [`${P.yearly?.systems || 2} Systems (PCs)`, `Extra System ${rs(P.yearly?.extraSystemPkr)} / Year`, 'Team Members Access', 'Phone & Web Access', 'Priority Support'], true)}
    ${card('lifetime', 'Pay Once', [`${P.lifetime?.systems || 5} Systems (PCs)`, 'All Future Updates', 'Team Members Access', 'Phone & Web Access', 'Priority Support'])}</div>`;
}
function planScreen(expired) {
  return new Promise(resolve => {
    const el = shell(`<h2>${expired ? 'Your Plan Has Ended' : 'Choose Your Plan'}</h2><p class="ac-sub">${expired ? 'Your free trial or plan is over. Pick a plan to continue — your data is safe.' : 'Unlock INVOXA on your systems.'}</p>${expired && (!ST.why || ST.why !== ((A.org && A.org.expires) || 1)) ? `<div class="why" id="whyB"><b>Before You Go, What Went Wrong?</b><div class="row">${[['price', 'Too Expensive'], ['hard', 'Hard To Use'], ['missing', 'A Feature Is Missing'], ['closed', 'My Shop Is Closed'], ['other', 'Another Reason']].map(([k, l]) => `<button type="button" class="btn sm" data-why="${k}">${l}</button>`).join('')}</div></div>` : ''}${planCards(A.org?.plan)}
      <div class="ac-links"><a href="#" id="acOut">Sign Out</a><a href="#" id="acRe">I Already Paid — Check Again</a></div>`);
    el.querySelector('.ac-wrap').classList.add('wide');
    el.onclick = async e => {
      const w = e.target.closest('[data-why]'); if (w) { const send = async note => { try { await api('/api/leave-reason', { method: 'POST', body: { org: ST.org, reason: w.dataset.why, note } }); ST.why = (A.org && A.org.expires) || 1; persist(); } catch (x) {} }; await send(''); el.querySelector('#whyB').innerHTML = '<b>Thank You. Tell Us A Little More?</b><div class="row" style="flex-wrap:nowrap"><input class="in" id="whyN" maxlength="400" aria-label="Your Message" placeholder="What Should We Fix? (Optional)"><button type="button" class="btn" id="whyS">Send</button></div>'; el.querySelector('#whyS').onclick = async () => { await send(el.querySelector('#whyN').value); el.querySelector('#whyB').innerHTML = '<b>Thank You. Our Team Reads Every Message.</b>'; }; return; }
      const b = e.target.closest('.pl-buy'); if (b) { await checkout(b.dataset.plan); }
      if (e.target.id === 'acOut') { e.preventDefault(); await signOut(true); resolve(); }
      if (e.target.id === 'acRe') { e.preventDefault(); try { await storeSync(true); } catch (x) {} resolve(); }
    };
    A._planResolve = resolve;
  });
}
function limitScreen(r) {
  return new Promise(resolve => {
    const o = r.org; const owner = o.role === 'owner';
    const el = shell(`<h2>System Limit Reached</h2><p class="ac-sub">Your ${esc(o.planName)} plan allows ${r.allowed} system${r.allowed > 1 ? 's' : ''}. ${owner ? 'Remove an old system or add more.' : 'Ask the business owner to free a system.'}</p>
      <div class="ac-list">${o.devices.filter(d => d.platform === 'desktop').map(d => `<div class="ac-row"><div><b>${esc(d.name)}</b><small>${esc(d.os)} · Last Used ${new Date(d.last_seen).toLocaleDateString()}</small></div>${owner ? `<button class="btn sm danger" data-rm="${esc(d.id)}">Remove</button>` : ''}</div>`).join('')}</div>
      ${owner && o.plan === 'yearly' ? '<button class="btn primary ac-go" id="acExtra">Add Another System</button>' : owner && o.plan !== 'lifetime' ? '<button class="btn primary ac-go" id="acUp">Upgrade Plan</button>' : ''}
      <div class="ac-links"><a href="#" id="acOut">Sign Out</a><a href="#" id="acRe">Check Again</a></div>`);
    el.onclick = async e => {
      const rm = e.target.closest('[data-rm]'); if (rm) { try { await api('/api/devices/' + rm.dataset.rm, { method: 'DELETE' }); IX.toast('System Removed'); resolve(); } catch (x) { IX.toast(x.message, 'err'); } }
      if (e.target.id === 'acExtra') await checkout('extra');
      if (e.target.id === 'acUp') { await planScreen(false); resolve(); }
      if (e.target.id === 'acOut') { e.preventDefault(); await signOut(true); resolve(); }
      if (e.target.id === 'acRe') { e.preventDefault(); resolve(); }
    };
    A._planResolve = resolve;
  });
}

/* checkout modal: USDT (automatic) or Pakistan manual */
async function checkout(plan) {
  const P = A.plans; const STORE = !!window.INVOXA_BUILD?.store; const usdtOn = !STORE && A.cfg?.usdt?.enabled; let extra = 0;
  let coupon = null;
  const base = () => plan === 'extra' ? extra * P.yearly.extraSystemPkr : P[plan].pkr + (plan === 'yearly' ? extra * P.yearly.extraSystemPkr : 0);
  const price = () => coupon ? coupon.price : base();
  const m = IX.modal({ title: plan === 'extra' ? 'Add Extra Systems' : `Buy ${P[plan].name} Plan`, size: 'wide', body: `
    ${plan === 'yearly' || plan === 'extra' ? `<div class="f" style="margin-bottom:14px"><label>Extra Systems (${rs(P.yearly.extraSystemPkr)} Each Per Year)</label><input class="in" id="cx" type="number" min="${plan === 'extra' ? 1 : 0}" max="20" value="${plan === 'extra' ? 1 : 0}"></div>` : ''}
    <div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><input class="in grow" id="cpC" placeholder="Have A Coupon Code?" style="text-transform:uppercase"><button class="btn" id="cpA"><span>Apply</span></button></div><p class="dim" id="cpM" style="margin:0 0 6px;font-size:13px"></p>
    <div class="co-total"><span>Total</span><b id="cTot"></b></div>
    <div class="co-methods">
      ${STORE ? '' : `<button class="co-m" data-m="usdt" ${usdtOn ? '' : 'disabled'}><b>USDT (BEP20)</b><small>${usdtOn ? 'International · Activates Automatically' : 'Not Available Right Now'}</small></button>`}
      ${STORE && STORE_IDS[plan] ? `<button class="co-m" data-m="store"><b>Microsoft Store</b><small>Pay With Your Microsoft Account · Activates Automatically</small></button>` : ''}
      <button class="co-m" data-m="manual"><b>Pakistan Payment</b><small>JazzCash · Easypaisa · Bank · Approved By Our Team</small></button></div>
    <div id="cBody"></div>` });
  const upd = () => { const e2 = Math.max(plan === 'extra' ? 1 : 0, parseInt(m.querySelector('#cx')?.value || 0) || 0); if (e2 !== extra && coupon) { coupon = null; m.querySelector('#cpM').textContent = 'Extra Systems Changed — Apply The Coupon Again.'; } extra = e2;
    m.querySelector('#cTot').innerHTML = coupon ? `<s class="dim" style="font-size:15px;font-weight:500;margin-right:8px">${rs(coupon.before)}</s>${rs(coupon.price)}` : rs(price()); };
  m.querySelector('#cx')?.addEventListener('input', upd); upd();
  m.querySelector('#cpA').onclick = async () => { const code = m.querySelector('#cpC').value.trim(); const msg = m.querySelector('#cpM'); if (!code) { coupon = null; msg.textContent = ''; upd(); return; }
    try { const r = await api('/api/coupons/check', { method: 'POST', body: { code, plan, extraSystems: extra } }); coupon = r; msg.style.color = 'var(--g2)'; msg.textContent = `Coupon ${r.code} Applied — You Save ${rs(r.off)}.${r.price <= 0 ? ' Your Plan Is Free — Choose Any Method Below To Activate.' : ''}`; }
    catch (x) { coupon = null; msg.style.color = 'var(--coral)'; msg.textContent = x.message; } upd(); };
  m.querySelector('.co-methods').onclick = async e => {
    const b = e.target.closest('.co-m'); if (!b || b.disabled) return;
    $$('.co-m', m).forEach(x => x.classList.toggle('on', x === b));
    const body = m.querySelector('#cBody');
    if (b.dataset.m === 'store') return storeBuy(plan, body, m);
    body.innerHTML = '<p class="dim">Creating Your Order…</p>';
    try {
      const r = await api('/api/orders', { method: 'POST', body: { plan, method: b.dataset.m, extraSystems: extra, coupon: coupon ? coupon.code : '' } });
      if (r.paid) return paid(m);
      if (b.dataset.m === 'usdt') usdtView(body, r.order, m); else manualView(body, r, m);
    } catch (x) { body.innerHTML = `<p class="ac-err">${esc(x.message)}</p>`; }
  };
}
/* ---------------- Microsoft Store purchases (Store build) ---------------- */
const STORE_IDS = { monthly: '9P80NCKCZ0W4', yearly: '9MT1KXPC6V6Z', lifetime: '9PK9ZW6ZPPFH' };
async function storeSync(quiet) {
  if (!(N && N.storeKeys) || !window.INVOXA_BUILD?.store) return null;
  const t = await api('/api/store/tickets', { method: 'POST', body: {} });
  const k = await N.storeKeys(t);
  if (!k || !k.ok) { if (!quiet) throw new Error(k?.message || 'The Microsoft Store Did Not Answer — Please Try Again'); return null; }
  return api('/api/store/verify', { method: 'POST', body: { collections_key: k.collections_key, purchase_key: k.purchase_key } });
}
A.storeSync = storeSync;
async function storeBuy(plan, el, m) {
  el.innerHTML = `<div class="co-wait"><span class="spin"></span><span>Opening The Microsoft Store…</span></div><p class="dim" style="margin-top:10px">Complete the payment in the Microsoft Store window. Coupons apply to Pakistan Payment only. Store prices are shown in your local currency and may differ slightly.</p>`;
  try {
    const r = await N.storeBuy(STORE_IDS[plan]);
    if (!r || !r.ok) throw new Error(r?.message || 'The Purchase Did Not Complete');
    if (r.status === 'NotPurchased') { el.innerHTML = '<p class="dim">The Purchase Was Cancelled. You Can Try Again Anytime.</p>'; return; }
    el.innerHTML = `<div class="co-wait"><span class="spin"></span><span>Activating Your Plan…</span></div>`;
    let v = null;
    for (let i = 0; i < 6; i++) { v = await storeSync(false); if (v && (v.activated || v.plan === 'lifetime')) break; await new Promise(res => setTimeout(res, 5000)); }
    if (v && (v.activated || v.plan)) return paid(m);
    el.innerHTML = `<p class="ac-err">Payment received by Microsoft, but it is still processing. INVOXA will activate your plan automatically within a few minutes — or tap “Restore Microsoft Store Purchase” on the Plan &amp; Account page.</p>`;
  } catch (x) { el.innerHTML = `<p class="ac-err">${esc(x.message)}</p>`; }
}
function usdtView(el, o, m) {
  const qr = window.QRious ? new QRious({ value: o.wallet, size: 220, level: 'M' }).toDataURL() : '';
  el.innerHTML = `<div class="co-usdt"><div>${qr ? `<img src="${qr}" alt="Wallet QR" class="co-qr">` : ''}</div><div class="grow">
    <div class="f"><label>Send Exactly</label><div class="co-copy"><b>${esc(o.amount_usdt)} USDT</b><button class="btn sm" data-c="${esc(o.amount_usdt)}">Copy</button></div></div>
    <div class="f"><label>Network</label><b>BNB Smart Chain (BEP20) Only</b></div>
    <div class="f"><label>To Wallet</label><div class="co-copy"><code>${esc(o.wallet)}</code><button class="btn sm" data-c="${esc(o.wallet)}">Copy</button></div></div>
    <p class="dim">Send the exact amount (including the last digits) so we can match it to you. Your plan activates automatically within about a minute. Order ${esc(o.ref)}.</p>
    <div class="co-wait"><span class="spin"></span><span id="cSt">Waiting For Your Payment…</span> <span id="cT" class="dim"></span></div></div></div>`;
  copyBtns(el);
  const end = o.expires; const tick = setInterval(() => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); const t = el.querySelector('#cT'); if (t) t.textContent = `(${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Left)`; }, 1000);
  const poll = setInterval(async () => {
    if (!el.isConnected) { clearInterval(poll); clearInterval(tick); return; }
    try { const r = await api('/api/orders/' + o.id); if (r.order.status === 'paid') { clearInterval(poll); clearInterval(tick); paid(m); } else if (r.order.status === 'expired') { el.querySelector('#cSt').textContent = 'This Payment Window Has Ended. Start A New Order.'; clearInterval(poll); } } catch (e) {}
  }, 12000);
}
function manualView(el, r, m) {
  const o = r.order; const acc = r.manual?.accounts || [];
  el.innerHTML = `<div class="co-man"><p class="dim">${esc(r.manual?.instructions || '')}</p>
    <div class="co-accs">${acc.length ? acc.map(a => `<div class="co-acc"><b>${esc(a.method)}</b><span>${esc(a.title)}</span><div class="co-copy"><code>${esc(a.number)}</code><button class="btn sm" data-c="${esc(a.number)}">Copy</button></div>${a.note ? `<small>${esc(a.note)}</small>` : ''}</div>`).join('') : '<p class="dim">Payment accounts will be emailed to you shortly.</p>'}</div>
    <div class="co-total"><span>Amount To Send</span><b>${rs(o.amount_pkr)}</b></div><p class="dim">We also emailed these details to you. Order <b>${esc(o.ref)}</b>.</p>
    <h4 style="margin:16px 0 8px">After Paying, Submit Your Proof</h4>
    <div class="fg c2"><div class="f"><label>Paid Using</label><select class="in" id="pM">${acc.map(a => `<option>${esc(a.method)}</option>`).join('') || '<option>JazzCash</option><option>Easypaisa</option><option>Bank Transfer</option>'}</select></div>
    <div class="f"><label>Transaction ID / Reference</label><input class="in" id="pT"></div><div class="f"><label>Sender Name / Number</label><input class="in" id="pS"></div>
    <div class="f"><label>Screenshot (Optional)</label><input class="in" id="pF" type="file" accept="image/*"></div></div>
    <button class="btn primary" id="pGo" style="margin-top:12px">Submit For Approval</button></div>`;
  copyBtns(el);
  el.querySelector('#pGo').onclick = async () => {
    const f = el.querySelector('#pF').files[0]; let proof = '';
    if (f) proof = await IX.imgToData(f, 1100, 'image/jpeg', .72);
    try { await api(`/api/orders/${o.id}/proof`, { method: 'POST', body: { txid: el.querySelector('#pT').value, sender: el.querySelector('#pS').value, payMethod: el.querySelector('#pM').value, proof } });
      el.innerHTML = `<div class="co-done"><svg class="i" style="width:46px;height:46px;color:var(--g2)"><use href="#i-check"/></svg><h3>Submitted For Approval</h3><p class="dim">Our team will confirm your payment shortly. You will get an email, and INVOXA unlocks by itself — keep this window open or check back later.</p></div>`;
      const poll = setInterval(async () => { if (!el.isConnected) { clearInterval(poll); return; } try { const x = await api('/api/orders/' + o.id); if (x.order.status === 'paid') { clearInterval(poll); paid(m); } if (x.order.status === 'rejected') { clearInterval(poll); el.innerHTML = `<p class="ac-err">Payment Not Confirmed: ${esc(x.order.admin_note)}</p>`; } } catch (e) {} }, 20000);
    } catch (x) { IX.toast(x.message, 'err'); }
  };
}
function copyBtns(el) { el.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.c); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1500); } catch (e) {} }); }
function paid(m) { m.close && m.close(); IX.toast('Payment Received — Your Plan Is Active!'); if (A._planResolve) { const r = A._planResolve; A._planResolve = null; hideShell(); r(); } else setTimeout(() => location.reload(), 1800); }

async function signOut(silent) {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) {}
  ST.token = ''; ST.lic = ''; persist();
  if (!silent) location.reload();
}
A.signOut = signOut;

/* ---------------- admin dashboard inside the app (admins only) ---------------- */
function adminUrl() { const base = API || location.origin; return base + '/admin/#t=' + encodeURIComponent(ST.token || ''); }
A.openAdmin = () => {
  if (!(A.me && A.me.user && A.me.user.role === 'admin')) { IX.toast('Admin Access Only', 'err'); return; }
  if (N && N.openAdmin) N.openAdmin(adminUrl()); else window.open(adminUrl(), '_blank', 'noopener');
};
function addAdminNav() {
  const nav = $('#nav'); if (!nav || nav.querySelector('[data-admin]') || IX.me) return;
  const a = document.createElement('a'); a.className = 'nav-a'; a.href = '#'; a.dataset.admin = '1';
  a.innerHTML = '<svg class="i"><use href="#i-gear"/></svg><span>Admin Dashboard</span>';
  a.onclick = e => { e.preventDefault(); A.openAdmin(); };
  const acc = nav.querySelector('[data-r="account"]'); (acc ? acc.parentNode.insertBefore(a, acc.nextSibling) : nav.appendChild(a));
}
A.addAdminNav = addAdminNav;

/* ---------------- in-app: Plan & Account page ---------------- */
function paintPlanChip() {
  const el = $('#planChip'); if (!el || !A.enabled) return;
  const p = A.license; const days = p && p.exp ? Math.ceil((p.exp - Date.now()) / 864e5) : null;
  el.hidden = false;
  el.innerHTML = p ? `<b>${esc(A.plans?.[p.plan]?.name || p.plan)}</b><span>${p.plan === 'lifetime' ? 'Forever' : days + ' Day' + (days === 1 ? '' : 's') + ' Left'}</span>` : '';
  el.classList.toggle('warn', days !== null && days <= 3);
}
A.paint = paintPlanChip;
document.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-rcp]'); if (!b) return; b.disabled = true; try { const r = await api(`/api/orders/${encodeURIComponent(b.dataset.rcp)}/receipt`); await IX.saveFile(r.name, new Blob([Uint8Array.from(atob(r.data), c => c.charCodeAt(0))], { type: 'application/pdf' }), 'application/pdf'); } catch (x) { IX.toast(x.message, 'err'); } b.disabled = false; });
IX.route && IX.route('account', async v => {
  const me0 = A.me;
  if (!A.enabled) { v.innerHTML = IX.empty('Free Demo', 'Accounts, plans and cloud sync are available in the INVOXA app.'); return; }
  v.innerHTML = `<div class="page-h"><div><h1>Plan & Account</h1><p>Your Plan, Systems, Team And Billing.</p></div><div class="row">${me0 && me0.user.role === 'admin' ? '<button class="btn primary" id="acAD">Admin Dashboard</button>' : ''}<button class="btn" id="acSO">Sign Out</button></div></div><div id="acB"><p class="dim">Loading…</p></div>`;
  $('#acSO', v).onclick = () => signOut();
  const ad = $('#acAD', v); if (ad) ad.onclick = () => A.openAdmin();
  let me; try { me = A.me = await api('/api/me'); ST.me = me; persist(); } catch (e) {
    if (ST.me && ST.me.orgs) { me = ST.me; const n = document.createElement('div'); n.className = 'card'; n.style.cssText = 'margin-bottom:14px;background:var(--amber-s);border-color:#f3dca5'; n.innerHTML = '<b>You Are Offline</b> <span class="muted">— Showing Your Last Saved Plan Details. Everything Else Keeps Working.</span>'; v.querySelector('.page-h').after(n); }
    else { $('#acB', v).innerHTML = `<div class="card"><b>You Are Offline</b><p class="muted" style="margin:6px 0 0">Plan Details Need Internet. Invoices, POS, Stock And Reports Keep Working Offline.</p></div>`; return; } }
  if (me.user.role === 'admin') { addAdminNav(); if (!$('#acAD', v)) { const b = document.createElement('button'); b.className = 'btn primary'; b.id = 'acAD'; b.textContent = 'Admin Dashboard'; b.onclick = () => A.openAdmin(); $('#acSO', v).before(b); } }
  const o = me.orgs.find(x => x.id === ST.org) || me.orgs[0]; A.org = o; const owner = o.role === 'owner';
  const days = o.expires ? Math.ceil((o.expires - Date.now()) / 864e5) : null;
  $('#acB', v).innerHTML = `
   <div class="grid g3" style="margin-bottom:16px">
    <div class="card kpi"><div class="lbl">Current Plan</div><div class="val">${esc(o.planName)}</div><div class="chg">${o.plan === 'lifetime' ? 'Never Expires' : o.active ? (days + ' Days Left · Ends ' + IX.fmtD(new Date(o.expires).toISOString().slice(0, 10))) : 'Ended'}</div></div>
    <div class="card kpi"><div class="lbl">Systems (PCs)</div><div class="val">${o.systems.used} / ${o.systems.allowed}</div><div class="chg">Phones & Browsers Are Free</div></div>
    <div class="card kpi"><div class="lbl">Business</div><div class="val" style="font-size:22px">${esc(o.name)}</div><div class="chg">${owner ? 'You Are The Owner' : 'Shared By ' + esc(o.owner?.email || '')}</div></div></div>
   ${owner && !(o.plan === 'lifetime' && o.active) ? `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>${o.active && o.plan !== 'trial' ? 'Renew Or Upgrade' : 'Choose A Plan'}</h3><div class="row" style="gap:8px">${window.INVOXA_BUILD?.store ? '<button class="btn sm" id="acMS">Restore Microsoft Store Purchase</button>' : ''}${o.plan === 'yearly' && o.active ? '<button class="btn sm" id="acX">Add Extra System</button>' : ''}</div></div>${planCards(o.plan)}</div>` : ''}
   <div class="grid g2">
    <div class="card"><div class="card-h"><h3>Systems & Devices</h3></div>${o.devices.map(d => `<div class="ac-row"><div><b>${esc(d.name)}</b> <span class="tag">${esc(d.platform === 'desktop' ? 'PC' : d.platform === 'mobile' ? 'Phone' : 'Web')}</span><small>${esc(d.os)} · Last Used ${new Date(d.last_seen).toLocaleString()}</small></div>${owner || d.user_id === me.user.id ? `<button class="btn sm danger" data-rm="${esc(d.id)}">Remove</button>` : ''}</div>`).join('') || '<p class="dim">No Systems Yet.</p>'}</div>
    <div class="card"><div class="card-h"><h3>Team Members</h3></div>${owner ? `<div class="row" style="flex-wrap:nowrap;margin-bottom:10px"><input class="in sm" id="tmE" type="email" placeholder="Member Email"><button class="btn sm primary" id="tmA">Give Access</button></div><p class="dim" style="font-size:13px;margin-top:0">Members sign in with their own email and work on this business. Their PCs count towards your systems.</p>` : ''}
      ${o.team.map(t => `<div class="ac-row"><div><b>${esc(t.email)}</b><small>${t.status === 'active' ? 'Active' : 'Invited — Waiting To Sign Up'}</small></div>${owner ? `<button class="btn sm danger" data-tm="${esc(t.id)}">Remove</button>` : ''}</div>`).join('') || '<p class="dim">No Team Members Yet.</p>'}</div></div>
   <div class="grid g2" style="margin-top:16px">
    <div class="card"><div class="card-h"><h3>My Orders</h3></div>${me.orders.map(x => `<div class="ac-row"><div><b>${esc(x.ref)} · ${esc(x.plan)}</b><small>${new Date(x.created).toLocaleString()} · ${x.method === 'usdt' ? esc(x.amount_usdt) + ' USDT' : rs(x.amount_pkr)}${x.admin_note ? ' · ' + esc(x.admin_note) : ''}</small></div><span class="pill ${x.status === 'paid' ? 'paid' : x.status === 'rejected' || x.status === 'expired' ? 'overdue' : 'partial'}">${esc(x.status === 'review' ? 'Under Review' : x.status[0].toUpperCase() + x.status.slice(1))}</span>${x.status === 'paid' ? `<button class="btn sm" data-rcp="${esc(x.id)}">Receipt</button>` : ''}</div>`).join('') || '<p class="dim">No Orders Yet.</p>'}</div>
    <div class="card"><div class="card-h"><h3>Profile</h3></div><div class="fg"><div class="f"><label>Name</label><input class="in" id="pfN" value="${esc(me.user.name)}"></div><div class="f"><label>Email</label><input class="in" value="${esc(me.user.email)}" disabled></div>${owner ? `<div class="f"><label>Business Name</label><input class="in" id="pfB" value="${esc(o.name)}"></div>` : ''}
      <div class="fg c2"><div class="f"><label>Current Password</label><input class="in" id="pfP" type="password"></div><div class="f"><label>New Password</label><input class="in" id="pfNP" type="password"></div></div><button class="btn primary" id="pfS">Save Profile</button></div>
      <p class="dim" style="font-size:13px">Support: <a href="mailto:${esc(A.cfg?.support || 'support@nexorallc.co')}">${esc(A.cfg?.support || 'support@nexorallc.co')}</a></p></div></div>`;
  v.onclick = async e => {
    const b = e.target.closest('.pl-buy'); if (b) await checkout(b.dataset.plan);
    if (e.target.id === 'acX') await checkout('extra');
    if (e.target.id === 'acMS') { e.target.disabled = true; try { const r = await storeSync(false); IX.toast(r && r.activated ? 'Microsoft Store Purchase Restored — Plan Active' : (r?.message || 'No INVOXA Purchase Found On This Microsoft Account'), r && r.activated ? 'ok' : 'err'); if (r && r.activated) setTimeout(() => location.reload(), 1500); } catch (x) { IX.toast(x.message, 'err'); } e.target.disabled = false; }
    const rm = e.target.closest('[data-rm]'); if (rm && await IX.confirm('Remove This System?', 'It Will Need To Sign In Again To Use INVOXA.', 'Remove')) { try { await api('/api/devices/' + rm.dataset.rm, { method: 'DELETE' }); IX.toast('System Removed'); IX.render(); } catch (x) { IX.toast(x.message, 'err'); } }
    const tm = e.target.closest('[data-tm]'); if (tm && await IX.confirm('Remove Team Member?', 'They Lose Access To This Business And Their Systems Are Signed Out.', 'Remove')) { try { await api('/api/team/' + tm.dataset.tm, { method: 'DELETE' }); IX.toast('Member Removed'); IX.render(); } catch (x) { IX.toast(x.message, 'err'); } }
    if (e.target.id === 'tmA') { try { await api('/api/team', { method: 'POST', body: { email: $('#tmE').value } }); IX.toast('Access Given — We Emailed Them'); IX.render(); } catch (x) { IX.toast(x.message, 'err'); } }
    if (e.target.id === 'pfS') { try { await api('/api/me', { method: 'PATCH', body: { name: $('#pfN').value, orgName: $('#pfB')?.value, password: $('#pfP').value || undefined, newPassword: $('#pfNP').value || undefined } }); IX.toast('Profile Saved'); } catch (x) { IX.toast(x.message, 'err'); } }
  };
});

/* ---------------- cloud sync: owner, team, phone and web share one business ---------------- */
const Sync = A.Sync = { dirty: new Map(), timer: 0, pulling: false };
const KINDS = IX.KINDS;
/* every business of the account has its own records: 'docs' for the first one, 'docs~b1x' for another. The list of businesses is shared */
const SFX = () => (IX.book === 'main' ? '' : '~' + IX.book); const wire = k => (k === 'books' ? k : k + SFX()); const unwire = k => { const [b, x] = String(k).split('~'); return b === 'books' && !x ? b : (x ? '~' + x : '') === SFX() ? b : ''; };
/* the list of changes waiting to sync is kept on disk, so work done offline is sent the next time the internet is there */
const QKEY = () => 'invoxa.syncq.' + (ST.org || '') + SFX();
const saveQ = () => { try { localStorage.setItem(QKEY(), JSON.stringify([...Sync.dirty.values()].map(c => ({ kind: c.kind, id: c.id, deleted: c.deleted })))); } catch (e) {} };
const loadQ = () => { try { for (const c of JSON.parse(localStorage.getItem(QKEY()) || '[]')) Sync.dirty.set(c.kind + ':' + c.id, c); } catch (e) {} };
const bodyOf = c => { if (c.deleted) return null; if (c.kind === 'settings') { const b = { ...IX.S.settings }; delete b.pinHash; return b; } return (IX.S[c.kind] || []).find(x => x.id === c.id) || null; };
Sync.mark = (kind, obj, del) => { if (!A.enabled || !ST.token) return; const id = kind === 'settings' ? 'main' : obj.id; Sync.dirty.set(kind + ':' + id, { kind, id, deleted: !!del }); saveQ(); clearTimeout(Sync.timer); Sync.timer = setTimeout(Sync.push, 2500); };
Sync.push = async () => {
  clearTimeout(Sync.timer); if (!Sync.dirty.size || !navigator.onLine || IX.Store.frozen) return;
  const batch = [...Sync.dirty.values()].slice(0, 400);
  const changes = batch.map(c => { const body = bodyOf(c); if (!c.deleted && !body) return null; return { kind: wire(c.kind), id: c.id, body, updated: (body && body.updatedAt) || Date.now(), deleted: c.deleted }; }).filter(Boolean);
  try {
    if (changes.length) await api('/api/sync', { method: 'POST', body: { org: ST.org, changes } });
    batch.forEach(c => Sync.dirty.delete(c.kind + ':' + c.id)); saveQ(); IX.setSync && IX.setSync('cloud');
  } catch (e) { IX.setSync && IX.setSync('local'); }
  if (Sync.dirty.size) Sync.timer = setTimeout(Sync.push, 15000);
};
Sync.pull = async (first) => {
  if (Sync.pulling || !ST.token || !navigator.onLine) return; Sync.pulling = true; let changed = 0;
  try {
    const key = 'since_' + ST.org + SFX(); let since = ST[key] || 0;
    /* this version keeps more kinds of records: read everything once, so nothing saved by a newer app is missed */
    const kk = 'kinds_' + ST.org + SFX(); const again = since && ST[kk] !== KINDS.length; if (again) since = 0;
    for (let i = 0; i < 20; i++) {
      const r = await api(`/api/sync?org=${encodeURIComponent(ST.org)}&since=${since}`);
      for (const rec of r.records) {
        since = Math.max(since, rec.updated); rec.kind = unwire(rec.kind); if (!rec.kind) continue;
        if (rec.kind === 'settings') { if (!rec.deleted && !Sync.dirty.has('settings:main') && (!IX.S.settings.updatedAt || rec.updated >= IX.S.settings.updatedAt)) { const pin = IX.S.settings.pinHash; IX.S.settings = IX.deepMerge(IX.defaultSettings(), rec.body); IX.S.settings.pinHash = pin; changed++; } }
        else if (KINDS.includes(rec.kind) && !Sync.dirty.has(rec.kind + ':' + rec.id)) { const arr = IX.S[rec.kind]; const i2 = arr.findIndex(x => x.id === rec.id);
          if (rec.deleted) { if (i2 >= 0) { arr.splice(i2, 1); changed++; } }
          else if (i2 < 0 || (arr[i2].updatedAt || 0) <= rec.updated) { if (i2 >= 0) arr[i2] = rec.body; else arr.push(rec.body); changed++; } }
      }
      if (!r.more) break;
    }
    if (first && !ST[key] && IX.hasLocalData()) { // first link of this PC: upload what is already here
      for (const k of KINDS) for (const x of IX.S[k]) Sync.mark(k, x); Sync.mark('settings', IX.S.settings);
    }
    ST[key] = Math.max(since, ST[key] || 0); ST[kk] = KINDS.length; persist();
    if (changed) { IX.bump(); IX.Store.saveLocal(); IX.Store.emit('sync'); try { IX.paintMe(); } catch (e) {} }
    IX.setSync && IX.setSync('cloud');
  } catch (e) { if (e.status === 402) IX.toast('Your Plan Has Ended — Cloud Sync Is Paused.', 'err'); IX.setSync && IX.setSync('local'); }
  Sync.pulling = false;
};
Sync.start = () => {
  if (!A.enabled || !ST.token) return;
  // hook every save/delete in the app
  const q = IX.Store.queue.bind(IX.Store);
  IX.Store.queue = (kind, obj, del) => { q(kind, obj, del); Sync.mark(kind, obj, del); };
  loadQ();
  if (navigator.onLine) { Sync.first = Sync.pull(true); Sync.first.then(() => Sync.push()); } else IX.setSync && IX.setSync('local');
  setInterval(() => Sync.pull(), 30000);
  window.addEventListener('focus', () => Sync.pull());
  window.addEventListener('online', () => { Sync.push(); Sync.pull(); });
};
A.orgKey = () => ST.org || '';
A.isMember = () => { const o = ((A.me && A.me.orgs) || []).find(x => x.id === ST.org) || (A.org && A.org.id === ST.org ? A.org : null); return !!o && o.role !== 'owner'; };
}
