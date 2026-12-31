/* the customer's screen: shows only what the counter sends (items, total, change) */
(function () {
  var g = function (i) { return document.getElementById(i); }, st = { items: [] }, back = 0;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { var t = Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: st.dec == null ? 2 : st.dec }); return st.after ? t + ' ' + st.symbol : (st.symbol || '') + ' ' + t; };
  function idle() { g('m').innerHTML = '<div class="w">' + (st.logo ? '<img src="' + esc(st.logo) + '" alt="">' : '') + '<h1>' + esc(st.shop || 'Welcome') + '</h1><p>Welcome</p></div>'; g('f').hidden = true; }
  function draw() { clearTimeout(back); g('sh').textContent = st.shop || ''; g('lg').hidden = !st.logo; if (st.logo) g('lg').src = st.logo; if (/^#[0-9a-f]{6}$/i.test(st.accent || '')) document.documentElement.style.setProperty('--a', st.accent);
    if (st.thanks) { g('m').innerHTML = '<div class="w"><h1>Thank You!</h1><p>Paid ' + esc(money(st.total)) + '</p></div>'; g('f').hidden = !(st.change > 0); g('f').innerHTML = '<span>Your Change</span><strong>' + esc(money(st.change)) + '</strong>'; back = setTimeout(function () { st = { shop: st.shop, logo: st.logo, items: [], symbol: st.symbol, after: st.after, accent: st.accent, dec: st.dec }; draw(); }, 9000); return; }
    var L = st.items || []; if (!L.length) return idle(); var max = Math.max(3, Math.floor((innerHeight * .62) / (innerHeight * .026 + 44))); var S = L.slice(-max);
    g('m').innerHTML = S.map(function (i, k) { return '<div class="r' + (k ? '' : ' top') + '"><b>' + esc(i.n) + '</b><i>' + esc(+(+i.q).toFixed(3)) + ' ' + esc(i.u) + '</i><em>' + esc(money(i.t)) + '</em></div>'; }).join('');
    g('f').hidden = false; g('f').innerHTML = '<span>' + L.length + (L.length > 1 ? ' Items' : ' Item') + (st.change > 0 ? '<small>Change ' + esc(money(st.change)) + '</small>' : '') + '</span><strong>' + esc(money(st.total)) + '</strong>'; }
  var take = function (d) { if (!d || d.ask) return; st = d; draw(); }; var N = window.native;
  if (N && N.onScreen) { N.onScreen(take); N.screenSend({ ask: true }); } else if ('BroadcastChannel' in window) { var c = new BroadcastChannel('invoxa-screen'); c.onmessage = function (e) { take(e.data); }; c.postMessage({ ask: true }); }
  var tick = function () { g('tm').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }; tick(); setInterval(tick, 10000); addEventListener('resize', draw); addEventListener('dblclick', function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); }); draw();
})();
