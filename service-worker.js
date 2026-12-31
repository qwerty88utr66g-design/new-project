/* StudyOS PWA service worker — versioned, same-origin application shell cache. */
const CACHE_NAME = 'studyos-shell-v1.2.1-master-20261231';
const CRITICAL_SHELL = [
  './index.html',
  './schedule-source.js',
  './canonical_schedule.json',
  './analytics-error.css',
  './analytics-error.js',
  './reliability.css',
  './reliability.js',
  './stage9.css',
  './stage9.js',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png'
];
const OPTIONAL_SHELL = ['./', './StudyOS_Stage10_Student_Planner_v1.2.1.html'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Core files are required: fail installation rather than claim an offline shell is ready when one is missing.
    await cache.addAll(CRITICAL_SHELL);
    // Optional entrypoints can be absent in custom deployments without breaking the installed app.
    await Promise.all(OPTIONAL_SHELL.map(async path => {
      try { await cache.add(path); } catch (error) { /* Optional alternate entrypoint. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('studyos-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request)) || (await cache.match('./index.html')) || new Response('StudyOS offline. Ilovani internet bilan kamida bir marta oching.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      return new Response('Bu resurs hozir offline mavjud emas.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
