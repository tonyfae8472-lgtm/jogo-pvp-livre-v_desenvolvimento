/* =====================================================================
   PvP Livre — Service Worker (PWA instalável + cache offline do shell)
   ===================================================================== */
const CACHE_NAME = 'pvp-livre-pwa-v24';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './css/style.css',
  './css/base.css',
  './css/botoes.css',
  './css/caixa-de-texto.css',
  './css/hud.css',
  './css/controles-mobile.css',
  './css/configuracoes.css',
  './css/personagem.css',
  './css/espada.css',
  './css/escudo.css',
  './css/emotes.css',
  './css/reliquias.css',
  './css/moeda.css',
  './css/missoes.css',
  './css/patentes.css',
  './css/diversos.css',
  './css/nuvem.css',
  './css/efeitos.css',
  './css/responsivo-mobile.css',
  './pages/jogo.html',
  './pages/hud.html',
  './pages/controles-mobile.html',
  './pages/caixa-de-texto.html',
  './pages/botoes.html',
  './pages/personagem.html',
  './pages/espada.html',
  './pages/escudo.html',
  './pages/emote.html',
  './pages/reliquias.html',
  './pages/configuracoes.html',
  './pages/telas-info.html',
  './pages/moeda.html',
  './pages/missoes.html',
  './pages/patentes.html',
  './pages/nuvem.html',
  './scripts/config-nuvem.js',
  './scripts/firebase-auth.js',
  './scripts/supabase-client.js',
  './scripts/moeda.js',
  './scripts/progressao-economia.js',
  './scripts/missoes-dinamicas.js',
  './scripts/missoes.js',
  './scripts/patentes.js',
  './scripts/privacidade.js',
  './scripts/espada.js',
  './scripts/escudo.js',
  './scripts/emotes.js',
  './scripts/reliquias.js',
  './scripts/controles.js',
  './scripts/efeitos.js',
  './scripts/vfx-arena.js',
  './scripts/bloodSystem.js',
  './scripts/fighterRigV2.js',
  './scripts/camera-dinamica.js',
  './scripts/replays-locais.js',
  './scripts/bot-humano.js',
  './scripts/denuncia.js',
  './scripts/ia-acoes-ui.js',
  './scripts/creator-badge.js',
  './scripts/script.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Não intercepta chamadas externas (Supabase, PieSocket, CDN) nem API local / /env.js
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname === '/env.js') {
    return;
  }

  // Estratégia Network-First com fallback para o cache offline
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200) {
          const copia = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copia));
        }
        return resp;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
