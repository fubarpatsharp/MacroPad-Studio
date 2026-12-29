/**
 * Service Worker for MacroPad Studio:
 * Enables offline layout editing, preview, and simulation on mobile and desktop.
 */

// v5: phone header layout.
// v4: agent tools, about and legal pages.
// v3: refreshed the page shell (credits footer, repo link).
// v2: dropped cached copies of the code that still sent the unsafe `03 ef 03` command.
const CACHE_NAME = 'macropad-studio-v5';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './favicon.svg',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './src/config/actions.js',
  './src/config/constants.js',
  './src/config/controls.js',
  './src/config/key-catalog.js',
  './src/config/led.js',
  './src/config/modifiers.js',
  './src/core/bindings.js',
  './src/core/combo.js',
  './src/core/config-model.js',
  './src/core/input-events.js',
  './src/core/studio.js',
  './src/core/text-macro.js',
  './src/protocol/command-queue.js',
  './src/protocol/commands.js',
  './src/protocol/constants.js',
  './src/protocol/hid-device.js',
  './src/protocol/operations.js',
  './src/protocol/packets.js',
  './src/protocol/usb-codes.js',
  './src/ui/app-controller.js',
  './src/ui/chassis.js',
  './src/ui/flash-overlay.js',
  './src/ui/floating-bar.js',
  './src/ui/header.js',
  './src/ui/hud.js',
  './src/ui/icons.js',
  './src/ui/inspector.js',
  './src/ui/sheet.js',
  '../shared/keymap.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('Service worker pre-caching partial failure:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        return cached;
      });

      return cached || fetchPromise;
    })
  );
});
