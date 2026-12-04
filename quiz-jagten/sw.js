'use strict';
const CACHE = 'quizjagten-shell-v109';
const SHELL = ['./', './index.html', './builder.html', './builder.css', './tv.html', './style.css', './ui-review-02.css', './config.js', './js/local-transport.js', './js/motion.js', './js/host-state.js', './js/live-presence.js', './js/tv-display.js', './js/answer-options.js', './js/timeline-core.js', './js/timeline-live.js', './js/custom-quiz-builder.js', './js/custom-quiz-play.js', './js/quizmaster.js', './js/game-night-plan.js', './js/analytics.js', './js/demo-mode.js', './app.js', './scoreboard.html', './questions.json', './timeline.json', './bank-stats.json', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './fonts/fonts.css', './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-600-normal.woff2', './fonts/inter-latin-700-normal.woff2', './fonts/syne-latin-700-normal.woff2', './fonts/syne-latin-800-normal.woff2'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('quizjagten-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (/\/questions(?:\.en)?\.json$/.test(url.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || Response.error();
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }

  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});
