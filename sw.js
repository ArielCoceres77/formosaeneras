// Formosa en Eras: guarda el juego para jugar sin internet.
const CACHE = 'formosa-en-eras-v13';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'intro.mp4', 'poster.jpg', 'portada.jpg',
  'fonts/cinzel-latin-700-normal.woff2', 'fonts/alegreya-sans-latin-500-normal.woff2', 'fonts/alegreya-sans-latin-800-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png',
  'voces/neike-jaha.mp3', 'voces/namba-apo.mp3', 'voces/haku.mp3', 'voces/oima.mp3', 'voces/ipora.mp3', 'voces/mbaeichapa.mp3', 'voces/iporante.mp3', 'voces/jaterere.mp3', 'voces/eju.mp3', 'voces/upeicha.mp3', 'voces/kaneo.mp3', 'voces/mandyju.mp3', 'voces/hee.mp3'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const viejos = (await caches.keys()).filter((k) => k.startsWith('formosa-en-eras-') && k !== CACHE);
  await Promise.all(viejos.map((k) => caches.delete(k))); await self.clients.claim();
  // hasta la v9 la página salía siempre de la copia guardada: se vuelve a abrir una vez para mostrar la versión nueva
  if (viejos.some((k) => +k.split('-v')[1] < 10)) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url.split('#')[0]).catch(() => { });
})()); });
// la página se pide primero a internet y, si no hay conexión o tarda, sale de la copia guardada
async function pagina(req) {
  const guardada = await caches.match('index.html', { cacheName: CACHE });
  const red = fetch(req.url, { cache: 'no-cache' }).then(async (r) => { if (!r.ok) throw 0; const c = await caches.open(CACHE); await c.put('index.html', r.clone()); return r; });
  if (!guardada) return red;
  return Promise.race([red.catch(() => guardada), new Promise((ok) => setTimeout(() => ok(guardada), 5000))]);
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') { const p = pagina(e.request); e.waitUntil(p.catch(() => { })); e.respondWith(p); return; }
  const range = e.request.headers.get('range');
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(async (hit) => {
    if (hit && range && hit.headers.get('content-type')?.startsWith('video')) {   // the intro video asks for byte ranges
      const buf = await hit.arrayBuffer(), m = /bytes=(\d+)-(\d*)/.exec(range), start = +m[1], end = m[2] ? +m[2] : buf.byteLength - 1;
      return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': end - start + 1 } });
    }
    return hit || fetch(e.request).then((r) => { if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match('index.html'));
  }));
});
