/**
 * Service Worker for MacroPad Studio:
 * Enables offline layout editing, preview, and simulation on mobile and desktop.
 */

// Bump this on every release so returning visitors get a fresh, consistent copy.
const CACHE_NAME = 'macropad-studio-v6';

// Everything the app needs to start offline. A unit test checks this list
// against the files in web/, because one missing file fails the whole install.
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './about.html',
  './legal.html',
  './style.css',
  './app.js',
  './favicon.svg',
  './fub-logo.png',
  './icon-192.png',
  './icon-512.png',
  './manifest.webmanifest',
  './src/config/actions.js',
  './src/config/constants.js',
  './src/config/controls.js',
  './src/config/default-config.js',
  './src/config/key-catalog.js',
  './src/config/led.js',
  './src/config/modifiers.js',
  './src/core/agent-tools.js',
  './src/core/bindings.js',
  './src/core/combo.js',
  './src/core/config-model.js',
  './src/core/control-matcher.js',
  './src/core/input-events.js',
  './src/core/store.js',
  './src/core/studio.js',
  './src/core/text-macro.js',
  './src/main.js',
  './src/protocol/codec.js',
  './src/protocol/hid-device.js',
  './src/protocol/index.js',
  './src/protocol/operations.js',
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
];

// Page styling from other sites. Saved when possible, but never blocks the install.
const EXTERNAL_ASSETS = [
  'https://cdn.tailwindcss.com/',
  'https://fonts.googleapis.com/css2?family=Finlandica+Text:ital,wght@0,400..700;1,400..700&family=Finlandica:ital,wght@0,400..700;1,400..700&display=swap',
  'https://fonts.googleapis.com/css2?family=Finlandica+Text:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=Finlandica:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&display=swap',
];

const CACHED_HOSTS = new Set([
  self.location.host,
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

// Opaque responses are cross-origin files whose status the browser hides.
const isCacheable = (response) => response.status === 200 || response.type === 'opaque';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // 'reload' skips the browser's HTTP cache, which may hold files from an older release.
    await cache.addAll(PRECACHE_ASSETS.map((url) => new Request(url, { cache: 'reload' })));
    await Promise.allSettled(EXTERNAL_ASSETS.map(async (url) => {
      await cache.put(url, await fetch(url, { mode: 'no-cors' }));
    }));
    await self.skipWaiting();
  })());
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

/** Answer from the cache when possible, and refresh the saved copy in the background. */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || !CACHED_HOSTS.has(url.host)) return;
  // The server answers these with Markdown instead of the page, so leave them alone.
  if (request.headers.get('accept')?.includes('text/markdown')) return;

  const isPage = request.mode === 'navigate';
  // Pages are the same whatever the query string, e.g. "?utm_source=...".
  const key = isPage ? url.origin + url.pathname : request.url;

  const refresh = (async () => {
    const sameOrigin = url.origin === self.location.origin;
    const response = await fetch(request, sameOrigin ? { cache: 'no-cache' } : undefined);
    if (isCacheable(response)) {
      const copy = response.clone();
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, copy);
    }
    return response;
  })();

  event.waitUntil(refresh.catch(() => {}));
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // The server sends "Vary: Accept", which would otherwise hide the saved page.
    return (await cache.match(key, { ignoreVary: true })) ?? refresh;
  })());
});
