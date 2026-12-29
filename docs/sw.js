const VERSION = "c315225321";
const ASSETS = ["./","./apple-touch-icon.png","./assets/index-Ca3IM-HH.css","./assets/index-GSMnLeS4.js","./assets/kor-Ce_M2XKN.mp3","./assets/lottie_light-5AdOAo-N.js","./assets/vila-ImkHEyo0.mp3","./genvag-lista.png","./genvag-pass.png","./genvag-steg.png","./icon-192.png","./icon-512.png","./icon-rund-512.png","./icon-rund.svg","./icon.svg","./index.html","./manifest-platta.webmanifest","./manifest.webmanifest"];
const CACHE = `form30-${VERSION}`;

// En ny version hämtas i bakgrunden och väntar tills appen ber om den.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('message', (event) => {
  if (event.data === 'uppdatera') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('form30-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Databasanrop och strömmad media går alltid direkt till nätet.
  if (request.method !== 'GET' || request.headers.has('range') || new URL(request.url).origin !== location.origin) return;
  // Genvägarna på ikonen har ett tillägg i adressen, men är samma sida.
  event.respondWith(
    caches.match(request, { ignoreSearch: request.mode === 'navigate' }).then((hit) => hit || fetch(request).catch(() => (request.mode === 'navigate' ? caches.match('./') : Response.error()))),
  );
});

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch { /* Tom notis: visa standardtexten. */ }
  event.waitUntil(self.registration.showNotification(message.title || 'Fysstark', {
    body: message.body || '', tag: message.tag, lang: 'sv', icon: './icon-192.png',
  }));
});

// En notis om ny feedback öppnar inkorgen. Se src/utils/notice.ts.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const inbox = event.notification.tag.startsWith('feedback') ? '#feedback' : '';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    if (!windows[0]) return self.clients.openWindow('./' + inbox);
    if (inbox) windows[0].postMessage(inbox);
    return windows[0].focus();
  }));
});
