const BASE = import.meta.env.BASE_URL;
const CHECK_EVERY_MS = 60 * 60 * 1000;
const RELOAD_ANYWAY_MS = 4000;

export function watchServiceWorker(onReady: (apply: () => void) => void): void {
  const container = navigator.serviceWorker;
  let applying = false;
  let hadController = container.controller !== null;

  container.addEventListener('controllerchange', () => {
    if (applying) window.location.reload();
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

      if (registration.waiting && container.controller) offer();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && container.controller) offer();
        });
      });

      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return;
        lastCheck = Date.now();
        registration.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
}
