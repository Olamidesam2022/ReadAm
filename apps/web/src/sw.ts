import { clientsClaim, setCacheNameDetails } from 'workbox-core';
import { createHandlerBoundToURL, matchPrecache, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching';
import { NavigationRoute, registerRoute, setCatchHandler } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<PrecacheEntry | string> };

const FILES = self.__WB_MANIFEST;
const BASE = new URL(self.registration.scope).pathname;

const VERSION = (
  [...JSON.stringify(FILES)].reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) | 0, 7) >>> 0
).toString(36);
setCacheNameDetails({ prefix: 'readam', precache: 'shell', suffix: VERSION });
const LAZY_CACHE = `readam-lazy-${VERSION}`;

precacheAndRoute(FILES);

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [new RegExp(`^${BASE}api/`), /\/[^/?]+\.[^/]+$/],
  }),
);

registerRoute(({ request }) => request.mode === 'navigate', new NetworkOnly());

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

self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

clientsClaim();
