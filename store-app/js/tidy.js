/* INVOXA tidy: keeps button rows short, tables readable and the menu easy to walk through on every screen size */
{
const IX = window.IX; const { $, $$, esc } = IX; const phone = matchMedia('(max-width:600px)');
const ico = n => `<svg class="i"><use href="#i-${n}"/></svg>`;

/* ---------- "More": the main button and one or two others stay, the rest wait behind one button ---------- */
const STAY = /^(Back|Cancel|Close|Save$|Not Now|Today|Hold Bill)/i;
const shut = x => { for (const o of $$('.more.open')) if (o !== x) { o.classList.remove('open'); o.firstElementChild.setAttribute('aria-expanded', 'false'); } };
const fold = (row, max) => {
  if (row.dataset.tidy === (phone.matches ? 'p' : 'w') || row.querySelector(':scope>.more')) return; row.dataset.tidy = phone.matches ? 'p' : 'w';
  const b = [...row.children].filter(x => x.matches('.btn:not(.primary):not([hidden]):not(.dash-g)')); const go = b.filter(x => !STAY.test(x.innerText.trim())); if (b.length <= max || go.length < 2) return;
  if (phone.matches && b.length === go.length && !row.querySelector(':scope>.btn.primary')) go.shift(); const mv = phone.matches ? go : go.slice(Math.max(0, max - 1 - (b.length - go.length))); if (mv.length < 2) return;
  const w = document.createElement('div'); w.className = 'more'; w.innerHTML = `<button type="button" class="btn more-b" aria-haspopup="menu" aria-expanded="false">${ico('dots')}<span>More</span></button><div class="more-m" role="menu"></div>`;
  mv[0].before(w); const m = w.lastElementChild; for (const x of mv) m.appendChild(x);
  const p = row.querySelector(':scope>.btn.primary'); if (p && !phone.matches) p.before(w);
};
const LIM = () => (phone.matches ? 1 : 3);
const tidy = root => { for (const r of root.querySelectorAll('.page-h .row')) fold(r, LIM()); if (phone.matches) for (const r of root.querySelectorAll('.modal-f')) fold(r, 1); marks(root); };
document.addEventListener('click', e => { const b = e.target.closest('.more-b'); if (b) { const w = b.parentNode, on = !w.classList.contains('open'); shut(w); w.classList.toggle('open', on); b.setAttribute('aria-expanded', on); if (on) { const r = w.getBoundingClientRect(); w.classList.toggle('left', r.left < 200); } return; } shut(); }, true);
document.addEventListener('keydown', e => { const w = $('.more.open'); if (!w) return; const L = $$('.more-m .btn', w), i = L.indexOf(document.activeElement); if (e.key === 'Escape') { e.stopPropagation(); shut(); w.firstElementChild.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); L[(i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length].focus(); } }, true);

/* ---------- dates and numbers never break in the middle; long tables show that they can be moved ---------- */
const ONE = /^(\d{1,2} \w{3,4} \d{4}|[A-Z]{2,4}-[\d-]+)/;
const wide = root => { for (const s of root.querySelectorAll('.fg>.f>select')) s.parentNode.classList.toggle('w2', (s.selectedOptions[0]?.text || '').length > 13); };
const marks = root => { wide(root); for (const c of root.querySelectorAll('table.tbl td:not(.nw):not(.r)')) if (ONE.test(c.textContent.trim()) && c.textContent.length < 46) c.classList.add('nw'); for (const w of root.querySelectorAll('.tbl-wrap')) edge(w); };
const edge = w => { const more = w.scrollWidth - w.clientWidth - w.scrollLeft > 4; w.classList.toggle('has-more', more); if (!w._e) { w._e = 1; w.addEventListener('scroll', () => edge(w), { passive: true }); } };
addEventListener('resize', () => $$('.tbl-wrap').forEach(edge));
{ let pend = false, roots = new Set(); new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !(n.closest && n.closest('.more-m,.paper,.thermal'))) roots.add(n); if (pend || !roots.size) return; pend = true;
  requestAnimationFrame(() => { pend = false; const r = [...roots]; roots.clear(); for (const n of r) if (n.isConnected) tidy(n.parentNode && n.parentNode.nodeType === 1 ? n.parentNode : n); }); }).observe(document.body, { childList: true, subtree: true }); }
/* turning the phone only re-folds the buttons, a half-filled form stays as it is */
phone.addEventListener('change', () => { for (const w of $$('.more')) w.replaceWith(...w.lastElementChild.children); for (const r of $$('[data-tidy]')) delete r.dataset.tidy; tidy(document.body); });

/* ---------- menu: groups open and close, and the page you are on is always in view ---------- */
const CK = 'invoxa.nav'; const rd = () => { try { return JSON.parse(localStorage.getItem(CK) || '{}'); } catch (e) { return {}; } };
const build = IX.buildNav; IX.buildNav = () => { build(); groups(); };
const groups = () => { const nav = $('#nav'); if (!nav) return; const st = rd(); const long = $$('.nav-a', nav).length > 22;
  for (const h of $$('.nav-h', nav)) { const n = h.textContent.trim(); const b = document.createElement('button'); b.type = 'button'; b.className = 'nav-h'; b.dataset.g = n; b.innerHTML = `<span>${esc(n)}</span><em hidden></em>${ico('chev')}`; h.replaceWith(b); let x = b.nextElementSibling; const w = document.createElement('div'); w.className = 'nav-g'; b.after(w); while (x && x.matches('.nav-a')) { const y = x.nextElementSibling; w.appendChild(x); x = y; }
    const open = n in st ? !!st[n] : !long || n === 'Sales' || n === 'My Trade'; set(b, open); b.onclick = () => { const o = b.getAttribute('aria-expanded') !== 'true'; set(b, o); const s = rd(); s[n] = o ? 1 : 0; try { localStorage.setItem(CK, JSON.stringify(s)); } catch (e) {} count(); }; }
  show(); };
const set = (b, o) => { b.setAttribute('aria-expanded', o); b.nextElementSibling.hidden = !o; };
const show = () => { const a = $('#nav .nav-a.on'); if (!a) return; const g = a.closest('.nav-g'); if (g && g.hidden) set(g.previousElementSibling, true); const n = $('#nav'); const r = a.getBoundingClientRect(), q = n.getBoundingClientRect(); if (r.top < q.top + 30 || r.bottom > q.bottom - 30) n.scrollTop += r.top - q.top - q.height / 2 + 20; };
/* a closed group still tells you that something inside is waiting */
const count = () => { for (const b of $$('#nav .nav-h')) { const g = b.nextElementSibling, e = b.querySelector('em'); if (!g || !e) continue; const n = g.hidden ? $$('.cnt:not([hidden])', g).reduce((s, x) => s + (parseInt(x.textContent) || 0), 0) : 0; e.hidden = !n; e.textContent = n > 99 ? '99+' : n; } };
const tab = () => { const n = $('.set-nav'), a = n && n.querySelector('.on'); if (a && n.scrollWidth > n.clientWidth + 4) n.scrollLeft += a.getBoundingClientRect().left - n.getBoundingClientRect().left - 16; };
document.addEventListener('click', e => { if (e.target.closest('.set-nav button')) setTimeout(tab, 30); });
const rn = IX.render; IX.render = () => { rn(); show(); count(); tab(); }; const ub = IX.updateBadges; IX.updateBadges = () => { ub(); count(); };
}
