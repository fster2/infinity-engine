/**
 * Infinity Engine - Service Worker
 * PWA offline support and caching
 */

const CACHE_NAME = 'infinity-engine-v1';

// Static assets to cache
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/app.js',
  './js/api/client.js',
  './js/storage/database.js',
  './js/storage/backup.js',
  './js/ui/streaming.js',
  './js/ui/sessions.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// External resources to cache
const EXTERNAL_ASSETS = [
  'https://unpkg.com/dexie@3.2.4/dist/dexie.min.js'
];

/**
 * Install event - cache static assets
 */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        // Cache static assets first
        return cache.addAll(STATIC_ASSETS)
          .then(() => {
            // Then try external assets (don't fail if unavailable)
            return Promise.allSettled(
              EXTERNAL_ASSETS.map(url => 
                cache.add(url).catch(err => {
                  console.warn(`[SW] Failed to cache: ${url}`, err);
                })
              )
            );
          });
      })
      .then(() => {
        console.log('[SW] Installation complete');
        // Skip waiting to activate immediately
        return self.skipWaiting();
      })
  );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => {
              console.log(`[SW] Deleting old cache: ${name}`);
              return caches.delete(name);
            })
        );
      })
      .then(() => {
        console.log('[SW] Activation complete');
        // Take control of all pages immediately
        return self.clients.claim();
      })
  );
});

/**
 * Fetch event - handle network requests
 */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // API calls: Network only (no caching)
  if (url.hostname === 'api.openai.com') {
    event.respondWith(fetch(event.request));
    return;
  }

  // HTML pages: Network first, fall back to cache
  if (event.request.mode === 'navigate' || 
      event.request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Update cache with fresh version
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone);
            });
          }
          return response;
        })
        .catch(() => {
          // Fall back to cached version
          return caches.match(event.request)
            .then((cached) => cached || caches.match('./index.html'));
        })
    );
    return;
  }

  // Static assets: Cache first, fall back to network
  event.respondWith(
    caches.match(event.request)
      .then((cached) => {
        if (cached) {
          // Return cached version
          // Also fetch fresh version in background (stale-while-revalidate)
          fetch(event.request)
            .then((response) => {
              if (response.ok) {
                caches.open(CACHE_NAME).then((cache) => {
                  cache.put(event.request, response);
                });
              }
            })
            .catch(() => {}); // Ignore network errors
          
          return cached;
        }

        // Not in cache, fetch from network
        return fetch(event.request)
          .then((response) => {
            // Cache successful responses
            if (response.ok) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, clone);
              });
            }
            return response;
          });
      })
  );
});

/**
 * Message event - handle messages from the main app
 */
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  
  if (event.data === 'clearCache') {
    caches.delete(CACHE_NAME).then(() => {
      console.log('[SW] Cache cleared');
    });
  }
});

/**
 * Background sync - for future offline message queue
 */
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-messages') {
    console.log('[SW] Background sync triggered');
    // Future: sync offline messages when back online
  }
});

console.log('[SW] Service Worker loaded');
