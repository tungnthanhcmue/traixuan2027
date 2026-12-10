/**
 * Service Worker V8.6.0 – Hội trại Xuân Đinh Mùi 2027 (KTX ĐHSP TP.HCM)
 * Luôn ưu tiên tải trực tiếp HTML/CSS/JS mới nhất từ máy chủ (cache: 'no-store'), chỉ dùng bản lưu khi mất mạng.
 */
const SW_CACHE_NAME = 'hcmue-traixuan2027-pwa-v880';
const PRECACHE_ASSETS = [
  './favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './vendor/lucide.min.js'
];

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SW_CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_ASSETS).catch(function () {});
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          if (k !== SW_CACHE_NAME) return caches.delete(k);
          return Promise.resolve();
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }

  if (url.hostname.indexOf('google.com') !== -1 || url.hostname.indexOf('googleusercontent.com') !== -1) {
    return;
  }

  if (url.origin === self.location.origin) {
    var p = url.pathname || '';
    var isStaticIconOrVendor = p.indexOf('/icons/') !== -1 || p.indexOf('/vendor/') !== -1 || p.endsWith('.ico');
    if (isStaticIconOrVendor) {
      event.respondWith(
        caches.match(req).then(function (cached) {
          var fetchPromise = fetch(req).then(function (netResp) {
            if (netResp && netResp.status === 200) {
              var clone = netResp.clone();
              caches.open(SW_CACHE_NAME).then(function (c) { c.put(req, clone); });
            }
            return netResp;
          }).catch(function () { return cached; });
          return cached || fetchPromise;
        })
      );
      return;
    }

    // Đối với index.html, app.js, style.css, tailwind-compiled.css -> ép buộc tải mới 100% không qua HTTP disk cache
    var freshReq = new Request(req.url, {
      method: 'GET',
      headers: req.headers,
      mode: req.mode === 'navigate' ? 'same-origin' : req.mode,
      credentials: req.credentials,
      cache: 'no-store'
    });

    event.respondWith(
      fetch(freshReq).then(function (netResp) {
        if (netResp && netResp.status === 200) {
          var clone = netResp.clone();
          caches.open(SW_CACHE_NAME).then(function (c) { c.put(req, clone); });
        }
        return netResp;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html', { ignoreSearch: true });
          return new Response('Mất kết nối mạng tạm thời.', { status: 503 });
        });
      })
    );
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetTab = (event.notification && event.notification.data && event.notification.data.targetTab) || 'notifications';
  var targetUrl = './?desktop_app=1&tab=' + encodeURIComponent(targetTab);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if ('focus' in client) {
          client.postMessage({ type: 'TX2027_OPEN_TAB', tab: targetTab });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('message', function (event) {
  if (!event || !event.data) return;
  if (event.data.type === 'TX2027_FORCE_OTA_PURGE') {
    self.skipWaiting();
    event.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      })
    );
  }
});
