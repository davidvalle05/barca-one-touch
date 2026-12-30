// Permite abrir la app sin conexión. Los marcadores nunca se guardan aquí: siempre van a la red.
const CACHE = 'barca-one-touch-1';
const BASE = ['./', 'index.html', 'estilo.css', 'app.js', 'datos.js', 'config.js', 'manifest.webmanifest', 'iconos/icono-192.png'];
const ESTATICOS = ['a.espncdn.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('barca-one-touch-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function guardar(req, res) {
  if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (ESTATICOS.includes(url.hostname)) {
    // Escudos y letras: primero lo guardado.
    e.respondWith(caches.match(req).then((g) => g || fetch(req).then((r) => guardar(req, r))));
  } else if (url.origin === location.origin) {
    // La propia app: primero la red, para que tus cambios lleguen enseguida.
    e.respondWith(
      fetch(req).then((r) => guardar(req, r)).catch(async () =>
        (await caches.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' ? caches.match('./') : Response.error())),
    );
  }
});
