/* Service worker — Tables de multiplication
   Stratégie : 1er chargement en ligne -> tout est mis en cache -> fonctionne ensuite hors-ligne.
   Pour forcer une mise à jour de l'appli, incrémente le numéro de version ci-dessous. */
const CACHE = 'tables-mult-v1';
const SHELL = ['./', './index.html'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);

  // Polices Google : on sert depuis le cache, sinon on télécharge et on met en cache
  if (isFont) {
    e.respondWith(
      caches.open(CACHE).then(c =>
        c.match(req).then(hit =>
          hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit)
        )
      )
    );
    return;
  }

  // Navigation (ouverture de l'appli) : réseau d'abord pour avoir les mises à jour,
  // sinon on retombe sur la version en cache (mode hors-ligne)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy).catch(() => {}));
          return res;
        })
        .catch(() =>
          caches.match(req)
            .then(r => r || caches.match('./index.html'))
            .then(r => r || caches.match('./'))
        )
    );
    return;
  }

  // Autres requêtes : cache d'abord, puis réseau
  e.respondWith(
    caches.match(req).then(hit =>
      hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy).catch(() => {}));
        return res;
      }).catch(() => hit)
    )
  );
});
