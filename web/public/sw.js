// Guarda só a "casca" do app. Dados financeiros (/api) nunca vão para o cache.
const CACHE = 'casca-v9';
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

// ---------- Avisos (Web Push) ----------
// O servidor manda { titulo, corpo, tag, url }. A tag faz o aviso novo substituir o anterior do mesmo tipo.
self.addEventListener('push', (e) => {
  let a = { titulo: 'Meu controle', corpo: '', tag: 'aviso', url: '/' };
  try { a = { ...a, ...e.data.json() }; } catch { /* aviso sem dados: mostra o padrão */ }
  e.waitUntil(self.registration.showNotification(a.titulo, {
    body: a.corpo, tag: a.tag, renotify: true, icon: '/icone-192.png', badge: '/icone-192.png', lang: 'pt-BR', data: { url: a.url },
  }));
});
// Tocar no aviso: traz o app para frente (se já estiver aberto) na tela certa, ou abre.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin);
  const tela = url.searchParams.get('tela');
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = abertas.find((c) => new URL(c.url).origin === self.location.origin);
    if (app) { await app.focus(); if (tela) app.postMessage({ tipo: 'abrir', tela }); return; }
    await self.clients.openWindow(url.href);
  })());
});
