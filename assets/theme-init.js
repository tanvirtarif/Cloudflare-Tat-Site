/* Sets language and theme before the page paints, so nothing flashes. */
(function () {
  var r = document.documentElement;
  function s(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  if (r.hasAttribute('data-bn-only')) { r.lang = 'bn'; }
  else {
    var q = new URLSearchParams(location.search).get('lang');
    var l = q || s('lang');
    if (l === 'en' || l === 'bn') r.lang = l;
  }
  var t = s('theme');
  if (t === 'dark' || t === 'light') r.dataset.theme = t;
  r.classList.add('js');
})();
