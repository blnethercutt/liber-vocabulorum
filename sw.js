/* Keeps Liber Vocabulorum working offline. Bump VERSION when files change. */
var VERSION = 'lv-2';
var FILES = ['./', 'index.html', 'words.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'data/DICTLINE.GEN', 'data/DICTLINE.SUP', 'data/INFLECTS.LAT', 'data/UNIQUES.LAT'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION && k !== 'lv-fonts'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('lv-fonts').then(function (c) {
      return c.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (r) { c.put(e.request, r.clone()); return r; });
      });
    }).catch(function () { return new Response('', { status: 504 }); }));
    return;
  }
  if (u.origin !== location.origin) return;
  /* app files: answer from the cache, refresh it in the background */
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
