// Celaya Side Quests: guarda la app para que abra rápido y maneja la notificación silenciosa.
const CACHE = 'csq-v3';
const SHELL = ['./', './index.html', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = u.origin === location.origin;
  const lib = u.hostname === 'unpkg.com' || u.hostname.endsWith('googleapis.com') || u.hostname.endsWith('gstatic.com');
  if (!own && !lib) return; // mapas, rutas, clima y búsquedas: siempre en vivo
  if (own) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })));
  }
});

// Toques en la notificación: Completar, Ver ruta o abrir la app
self.addEventListener('notificationclick', e => {
  const act = e.action || 'open';
  const id = (e.notification.data && e.notification.data.id) || '';
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope)) || cs[0];
    if (c) { c.postMessage({csq: act, id}); return c.focus(); }
    return self.clients.openWindow('./?act=' + encodeURIComponent(act) + (id ? '&id=' + encodeURIComponent(id) : ''));
  }));
});
