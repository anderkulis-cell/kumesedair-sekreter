// Basit önbellek: uygulama kabuğu çevrimdışı açılır, veri her zaman önce ağdan denenir.
const KABUK = 'sekreter-kabuk-v1';
const DOSYALAR = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(KABUK).then((c) => c.addAll(DOSYALAR))));
self.addEventListener('activate', (e) =>
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== KABUK && x.startsWith('sekreter-kabuk')).map((x) => caches.delete(x))))));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const veri = u.pathname.includes('/data/');
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (!veri) caches.open(KABUK).then((c) => c.put(e.request, r.clone()));
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
