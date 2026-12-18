/* ============================================================
   DompetKu – Service Worker
   Cache app shell agar aplikasi bisa dibuka offline.
   Cache name = versi; naikkan versi ini setelah update file
   agar cache lama dibuang otomatis.
   ============================================================ */
const CACHE_NAME = 'dompetku-v2';
const APP_SHELL = [
  './',
  './DompetKu.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

/* Saat install: simpan app shell ke cache (satu aset gagal tidak
   membatalkan seluruh caching) */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(APP_SHELL.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

/* Saat activate: hapus cache versi lama, klaim semua tab */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* Cross-origin (Google Fonts, dll): jaringan dulu, fallback cache */
  if (url.origin !== location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => { });
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  /* Navigasi (buka halaman): network-first, fallback ke shell saat offline */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./DompetKu.html', copy)).catch(() => { });
          }
          return res;
        })
        .catch(() => caches.match('./DompetKu.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  /* Aset lokal (ikon, manifest): cache-first */
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => { });
        }
        return res;
      }).catch(() => caches.match(req));
    })
  );
});
