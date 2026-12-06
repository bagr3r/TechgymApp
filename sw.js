/* ==========================================================================
   BLOCO: VERSÃO DO CACHE E LISTA DE ARQUIVOS DO APLICATIVO (PWA)
   ========================================================================== */
const CACHE_NAME = 'techgym-network-first-v31';
const APP_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './aluno.html',
  './manifest.json',
  './css/global.css',
  './css/login.css',
  './css/login/layout.css',
  './css/login/form.css',
  './css/login/mobile.css',
  './css/aluno.css',
  './css/admin.css',
  './css/admin/layout.css',
  './css/admin/components.css',
  './css/admin/dashboard.css',
  './css/admin/workouts.css',
  './css/admin/modals-feedback.css',
  './css/admin/mobile.css',
  './js/config.js',
  './js/auth.js',
  './js/login/validation.js',
  './js/login/ui.js',
  './js/login/session.js',
  './js/admin.js',
  './js/admin/ui.js',
  './js/admin/dashboard.js',
  './js/admin/students.js',
  './js/admin/exercises.js',
  './js/admin/workoutBuilder.js',
  './js/student.js'
];

/* ==========================================================================
   BLOCO: INSTALAÇÃO E PRÉ-CACHE DOS ARQUIVOS ESTÁTICOS
   ========================================================================== */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

/* ==========================================================================
   BLOCO: ATIVAÇÃO E LIMPEZA DE CACHES ANTIGOS
   ========================================================================== */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

/* ==========================================================================
   BLOCO: INTERCEPTAÇÃO DE REQUISIÇÕES (ESTRATÉGIA NETWORK-FIRST)
   ========================================================================== */
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.hostname.includes('supabase.co')) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});