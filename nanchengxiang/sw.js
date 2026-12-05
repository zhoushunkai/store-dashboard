const CACHE_NAME = 'v116';







const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.ico',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './css/app.css',
  './js/app.js',
  './js/pages.js',
  './vendor/supabase.min.js'
];















self.addEventListener('install', e => {







  e.waitUntil(







    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))







  );







  self.skipWaiting();







});















self.addEventListener('activate', e => {







  e.waitUntil(







    caches.keys().then(keys => Promise.all(







      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))







    ))







  );







  self.clients.claim();







});















self.addEventListener('fetch', e => {







  e.respondWith(







    caches.match(e.request).then(cached => cached || fetch(e.request))







  );







});







