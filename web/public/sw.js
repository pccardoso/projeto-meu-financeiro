// Guarda só a "casca" do app. Dados financeiros (/api) nunca vão para o cache.
const CACHE = 'casca-v6';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const chave = e.request.mode === 'navigate' ? '/' : e.request;
    if (url.pathname.startsWith('/assets/')) { const c = await cache.match(chave); if (c) return c; }
    try {
      const r = await fetch(e.request);
      if (r.ok) await cache.put(chave, r.clone());
      return r;
    } catch (erro) {
      const c = await cache.match(chave);
      if (c) return c;
      throw erro;
    }
  })());
});
