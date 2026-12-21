/* LSK GAMES — service worker (PWA).
   Cache leve, só do próprio site. O SW só atende requisições GET same-origin;
   Firebase, ViaCEP, WhatsApp e Google Analytics passam direto pela rede e
   NUNCA entram no cache. Nada de pré-cache dos 10 MB da página. */
var CACHE_NAME = 'lsk-games-v3';
var STATIC_ASSETS = [
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png',
  'icon-180.png',
  'privacidade.html'
];

// Trava explícita: estes serviços nunca são interceptados nem cacheados.
var EXTERNAL_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'viacep.com.br',
  'wa.me',
  'api.whatsapp.com',
  'www.google-analytics.com',
  'www.googletagmanager.com',
  'analytics.google.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', function (event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return; // só GET
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // só same-origin
  if (EXTERNAL_HOSTS.indexOf(url.hostname) !== -1) return; // trava externa

  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    // Página inicial: cache primeiro (abre rápido / offline) e revalida em
    // segundo plano, para a loja sempre atualizar depois de um novo deploy.
    event.respondWith(
      caches.match(req).then(function (cached) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () { return cached; });
        return cached || network;
      })
    );
    return;
  }

  if (STATIC_ASSETS.some(function (a) { return url.pathname.endsWith('/' + a); })) {
    // Ícones, manifest e privacidade: cache primeiro, rede como reserva.
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
  }
  // Demais requisições same-origin: passam direto, sem interceptar.
});
