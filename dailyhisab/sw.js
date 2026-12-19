/* DailyHisab service worker: keeps the app shell available offline.
   API calls (script.google.com) are never cached. */
var CACHE = 'dailyhisab-v1';
var SHELL = [
  './', './index.html', './css/style.css', './js/config.js', './js/api.js', './js/app.js',
  './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './fonts/noto-serif-bengali-bn.woff2', './fonts/noto-serif-bengali-latin.woff2', './fonts/noto-serif-bengali-latin-ext.woff2'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;           // never touch API or other sites
  if (/\/admin(\.html)?$|\/js\/admin\.js$/.test(url.pathname)) return;
  // network first (so updates show at once), cache as fallback when offline
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('./index.html'); });
  }));
});
