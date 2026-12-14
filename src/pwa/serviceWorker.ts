const BASE = import.meta.env.BASE_URL;
const CHECK_EVERY_MS = 60 * 60 * 1000;
const RELOAD_ANYWAY_MS = 4000;

/**
 * Registers the service worker and calls `onReady` when a new version has been
 * downloaded and is waiting. Nothing changes until `apply` is called: it switches
 * to the new version and reloads the page. Loaded only in production builds.
 */
export function watchServiceWorker(onReady: (apply: () => void) => void): void {
  const container = navigator.serviceWorker;
  let applying = false;
  let hadController = container.controller !== null;

  container.addEventListener('controllerchange', () => {
    if (applying) window.location.reload();
    // Another tab switched to the new version. This tab still runs the old one, so offer a reload.
    else if (hadController) onReady(() => window.location.reload());
    hadController = true;
  });

  container
    // updateViaCache: always ask the server for sw.js, even if the host lets browsers cache it.
    .register(`${BASE}sw.js`, { scope: BASE, updateViaCache: 'none' })
    .then((registration) => {
      const offer = () =>
        onReady(() => {
          applying = true;
          if (!registration.waiting) {
            window.location.reload();
            return;
          }
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => window.location.reload(), RELOAD_ANYWAY_MS);
        });

      // Without a controller this is the first visit: there is no older version to replace.
      if (registration.waiting && container.controller) offer();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && container.controller) offer();
        });
      });

      // An installed app can stay open for days, so also look when the reader comes back to it.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return;
        lastCheck = Date.now();
        registration.update().catch(() => undefined);
      });
    })
    .catch(() => undefined); // The app works without it, just not offline.
}
