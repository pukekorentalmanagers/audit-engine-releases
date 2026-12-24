// Audit Engine phone app (the home page and Follow-ups): works offline. Bump the version to update phones.
// Inspections (../inspect/) and Scan Man (../scan/) keep their own offline copies, as before.
const V = 'aeapp-1.7';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './logo.png', './swipe.js', './followups/', './followups/index.html', './followups/logo.png', './workorders/', './workorders/index.html', './workorders/logo.png', '../inspect/wo.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('aeapp-') && k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // network first (so updates arrive), the saved copy when there's no signal
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match(e.request.url.includes('/followups/') ? './followups/index.html' : e.request.url.includes('/workorders/') ? './workorders/index.html' : './index.html'))));
});
