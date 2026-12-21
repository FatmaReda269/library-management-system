/* Folio service worker.
   - Caches only static files (icons, css, js) so the app installs and loads fast.
   - Never caches pages or /api, so private data (logins, borrowings) is not stored. */
const VERSION = 'folio-v1';
const OFFLINE_HTML =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Folio</title><body style="font-family:system-ui;background:#0f0f10;color:#eee;display:grid;place-items:center;height:100vh;margin:0;text-align:center">' +
  '<div><h1 style="font-weight:500">You are offline</h1><p>أنت غير متصل بالإنترنت</p><button onclick="location.reload()" style="padding:10px 20px;border-radius:99px;border:1px solid #666;background:none;color:#eee;cursor:pointer">Retry / إعادة المحاولة</button></div></body>';

self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;

  // pages: network only, friendly message if offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () {
      return new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }));
    return;
  }

  // static files: stale-while-revalidate
  if (/^\/(static|icons)\//.test(url.pathname) || /\.(css|js|png|jpg|svg|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.open(VERSION).then(function (cache) {
        return cache.match(req).then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          }).catch(function () { return hit; });
          return hit || net;
        });
      })
    );
  }
});
