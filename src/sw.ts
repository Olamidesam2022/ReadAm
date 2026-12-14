import { clientsClaim, setCacheNameDetails } from 'workbox-core';
import { createHandlerBoundToURL, matchPrecache, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching';
import { NavigationRoute, registerRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

/**
 * The service worker. Only the production build has it.
 *
 * What it keeps: the app itself (pages, scripts, styles, fonts and icons).
 * What it never touches: /api/*, uploads, results, messages, PDFs and calendar
 * files. Requests that match no route below go straight to the network.
 */
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<PrecacheEntry | string> };

// vite-plugin-pwa replaces this with the list of files in the build. See `injectManifest` in vite.config.ts.
const FILES = self.__WB_MANIFEST;
const BASE = new URL(self.registration.scope).pathname;

// A short name for this exact set of files, so every release has its own caches.
const VERSION = (
  [...JSON.stringify(FILES)].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7) >>> 0
).toString(36);
setCacheNameDetails({ prefix: 'readam', precache: 'shell', suffix: VERSION });
const LAZY_CACHE = `readam-lazy-${VERSION}`;

precacheAndRoute(FILES);

// Every page is the same index.html; the app shows the right screen, or its own 404.
// Addresses under /api/ and addresses of files are left out.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [new RegExp(`^${BASE}api/`), /\/[^/?]+\.[^/]+$/],
  }),
);

// Anything else opened as a page needs the internet. Without it, the catch handler shows offline.html.
registerRoute(({ request }) => request.mode === 'navigate', new NetworkOnly());

// Big optional parts (the PDF maker, read aloud) are kept the first time they are used. Their
// names change when their content does, so a kept copy is never out of date.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith(`${BASE}assets/`),
  new CacheFirst({
    cacheName: LAZY_CACHE,
    plugins: [
      {
        // Some hosts answer a missing file with index.html. Never keep that as a script.
        cacheWillUpdate: async ({ response }) =>
          response.status === 200 && !response.headers.get('content-type')?.includes('text/html') ? response : null,
      },
    ],
  }),
);

setCatchHandler(async ({ request }) =>
  (request.mode === 'navigate' ? await matchPrecache('offline.html') : undefined) ?? Response.error(),
);

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('readam-') && !name.endsWith(VERSION)).map((name) => caches.delete(name)))),
  );
});

// A new version waits until the page asks for it (see src/pwa/serviceWorker.ts).
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// On the very first visit, start keeping files straight away instead of after a reload.
clientsClaim();
