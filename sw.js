// Keeps a copy of the whole library on the phone so it opens without a connection.
const V = 'library-1';
const CODE = [
  './',
  'index.html',
  'style.css',
  'words.js',
  'app.js',
  'hall.js',
  'three.min.js',
  'app.webmanifest',
];
const ART = [
  'alegreya-400.woff2',
  'alegreya-700.woff2',
  'aurore.woff2',
  'candle.webp',
  'cormorant-600.woff2',
  'd20_00.webp',
  'd20_01.webp',
  'd20_02.webp',
  'd20_03.webp',
  'd20_04.webp',
  'd20_05.webp',
  'd20_06.webp',
  'd20_07.webp',
  'd20_08.webp',
  'd20_09.webp',
  'd20_10.webp',
  'd20_11.webp',
  'd20_12.webp',
  'd20_13.webp',
  'd20_14.webp',
  'd20_15.webp',
  'd20_16.webp',
  'd20_17.webp',
  'd20_18.webp',
  'd20_19.webp',
  'd20_20.webp',
  'd20_21.webp',
  'd20_22.webp',
  'd20_23.webp',
  'depth_desk.json',
  'depth_entry.json',
  'depth_gallery.json',
  'depth_hearth.json',
  'depth_letters.json',
  'depth_scope.json',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'letters.jpg',
  'orb.webp',
  'pano_desk.jpg',
  'pano_entry.jpg',
  'pano_gallery.jpg',
  'pano_hearth.jpg',
  'pano_letters.jpg',
  'pano_scope.jpg',
  'paper.jpg',
  'plan.json',
  'potion.webp',
  'shelf_tall.jpg',
  'shelf_wide.jpg',
  'spirits.json',
  'yarn.webp',
];
self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(V);
      await c.addAll(CODE);
      for (const a of ART) await c.add('a/' + a).catch(() => {});
      self.skipWaiting();
    })(),
  );
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== V && k.startsWith('library-')) await caches.delete(k);
      await clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(V),
        hit = await c.match(e.request, { ignoreSearch: true });
      if (hit && u.pathname.includes('/a/')) return hit; // pictures never change
      try {
        const r = await fetch(e.request);
        if (r.ok) c.put(e.request, r.clone());
        return r;
      } catch (x) {
        // code: newest first
        return hit || (e.request.mode === 'navigate' && (await c.match('index.html'))) || Response.error();
      }
    })(),
  );
});
