/* Theme before first paint: light, dark, or auto (light 6 AM – 6 PM, dark at night) */
(function () {
  var pref = 'light'; try { pref = localStorage.getItem('invoxa.theme') || 'light'; } catch (e) {}
  function resolve(p) { if (p === 'auto') { var h = new Date().getHours(); return h >= 6 && h < 18 ? 'light' : 'dark'; } return p === 'dark' ? 'dark' : 'light'; }
  function apply(p) { document.documentElement.dataset.theme = resolve(p); var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = resolve(p) === 'dark' ? '#0d1411' : '#f4f6f5'; }
  apply(pref);
  window.IXTheme = { get: function () { try { return localStorage.getItem('invoxa.theme') || 'light'; } catch (e) { return 'light'; } }, set: function (p) { try { localStorage.setItem('invoxa.theme', p); } catch (e) {} apply(p); }, resolve: resolve };
  setInterval(function () { if (window.IXTheme.get() === 'auto') apply('auto'); }, 5 * 60e3);
})();
