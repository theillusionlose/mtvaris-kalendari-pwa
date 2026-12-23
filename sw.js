const CACHE_NAME = 'mtvaris-kalendari-v3-1';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/storage.js',
  './js/engines.js',
  './js/classical_engine.js',
  './js/classical_ui.js',
  './js/medical_engine.js',
  './js/pdf.js',
  './js/giorgi_kb.js',
  './js/giorgi_prompt.js',
  './js/giorgi_tools.js',
  './js/giorgi_llm.js',
  './js/giorgi_chat.js',
  './js/app.js',
  './assets/lunar_days_ka.json',
  './assets/planetary_hours_ka.json',
  './assets/astro_events_ka.json',
  './assets/numerology_core_ka.json',
  './assets/pythagoras_ka.json',
  './assets/destiny_matrix_ka.json',
  './assets/horo_eastern_ka.json',
  './assets/horo_druid_ka.json',
  './assets/horo_mayan_ka.json',
  './assets/horo_runes_ka.json',
  './assets/horo_taro_ka.json',
  './assets/astro_seek_natal_ka.json',
  './assets/astro_seek_forecasts_ka.json',
  './assets/astro_seek_advanced_ka.json',
  './assets/lovecards_ka.json',
  './assets/iching_ka.json',
  './assets/oracle_lenormand_ka.json',
  './assets/oracle_angels_ka.json',
  './assets/oracle_osho_ka.json',
  './assets/dreams_lunar_ka.json',
  './assets/dreams_dictionary_ka.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  try {
    const u = new URL(event.request.url);
    if (u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  } catch {
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
