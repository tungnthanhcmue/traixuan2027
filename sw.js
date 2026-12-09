/**
 * Service Worker V7.8.1 – Hội trại Xuân Đinh Mùi 2027 (KTX ĐHSP TP.HCM)
 */
const SW_CACHE_NAME = 'hcmue-traixuan2027-pwa-v840';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './tailwind-compiled.css',
  './style.css',
  './vendor/lucide.min.js',
  './manifest.webmanifest',
  './favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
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
    var isIcon = url.pathname.indexOf('/icons/') !== -1 || url.pathname.endsWith('.ico');
    if (isIcon) {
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

    event.respondWith(
      fetch(req).then(function (netResp) {
        if (netResp && netResp.status === 200) {
          var clone = netResp.clone();
          caches.open(SW_CACHE_NAME).then(function (c) { c.put(req, clone); });
        }
        return netResp;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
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
