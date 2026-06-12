const CACHE_NAME = 'crop-print-v2'; // Incremented version
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './style.css',
    './main.js',
    './pwa.js',
    './192x192.svg',
    './select_picture.png',
    './favicon.png',
    './vendors/cropper/1.6.0/cropper.min.css',
    './vendors/cropper/1.6.0/cropper.min.js'
];

// Install event: Cache core assets
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('[Service Worker] Caching all: app shell and content');
                return cache.addAll(ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// Activate event: Clean up old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keyList => {
            return Promise.all(keyList.map(key => {
                if (key !== CACHE_NAME) {
                    console.log('[Service Worker] Removing old cache', key);
                    return caches.delete(key);
                }
            }));
        })
    );
    return self.clients.claim();
});

// Fetch event: Cache-first strategy with network fallback
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request).then(response => {
            return response || fetch(event.request).then(fetchResponse => {
                // Optionally cache new resources here
                return fetchResponse;
            });
        }).catch(() => {
            // If both fail (offline and not in cache), return index.html for navigation requests
            if (event.request.mode === 'navigate') {
                return caches.match('./index.html');
            }
        })
    );
});
