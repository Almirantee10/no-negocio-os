// Service worker (Fase 0 do modo off-line): só abre o app sem rede. NÃO guarda dados do usuário nem respostas da API.
const V = 'nn-os-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/favicon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== self.location.origin) return; // Supabase e demais APIs passam direto
  if (r.mode === 'navigate') { // telas: rede primeiro; sem rede, abre o app salvo
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((x) => x.put('/index.html', c)); } return res; }).catch(() => caches.match('/index.html').then((m) => m || new Response('Sem conexão', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
    return;
  }
  if (u.pathname.startsWith('/_expo/static/') || u.pathname.startsWith('/assets/') || /\.(png|ico|webmanifest)$/.test(u.pathname)) { // arquivos versionados: cache primeiro
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(V).then((x) => x.put(r, c)); } return res; })));
  }
});
