// Audit Engine Inspections: works offline. Bump the version to update phones.
const V = 'aeinspect-1.16';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './logo.png', './guide.html', './guide.pdf', '../app/swipe.js', './wo.js', './guide/s1.jpg', './guide/s2.jpg', './guide/s3.jpg', './guide/s4.jpg', './guide/s5.jpg', './guide/s6.jpg', './guide/s7.jpg', './guide/s8.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('aeinspect-') && k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // network first (so updates arrive), the saved copy when there's no signal
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});
