import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../components/Toast';
import type { Strings } from '../lib/i18n';

const IDLE_MS = 30_000;
const WORK_LOCK = 'readam-work';

interface AppUpdateOptions {
  t: Strings;
  /** On the landing page there is nothing to lose, so an update may apply itself once the reader is idle. */
  onLanding: boolean;
  /** A request is in flight: say nothing until it is done. */
  busy: boolean;
  /** There is a file or a result on the page, which a reload would clear. */
  hasWork: boolean;
}

/** Offers a new version of the app. It never reloads the page while something is being read. */
export function useAppUpdate({ t, onLanding, busy, hasWork }: AppUpdateOptions): void {
  const toast = useToast();
  const [apply, setApply] = useState<(() => void) | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const refreshing = useRef(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const start = () => {
      import('./serviceWorker')
        .then((module) =>
          module.watchServiceWorker((next) => {
            setApply(() => next);
            setDismissed(false);
          }),
        )
        .catch(() => undefined);
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  }, []);

  const refresh = useCallback(() => {
    if (!apply || refreshing.current) return;
    refreshing.current = true;
    toast.show('info', t.pwa.refreshing, { sticky: true });
    apply();
  }, [apply, toast, t]);

  const message = hasWork ? t.pwa.updateReadyWithWork : t.pwa.updateReady;
  const offer = apply !== null && !busy && !dismissed;
  useEffect(() => {
    if (!offer) return undefined;
    return toast.show('info', message, {
      sticky: true,
      action: { label: t.pwa.refresh, onClick: refresh },
      onDismiss: () => setDismissed(true),
    });
  }, [offer, message, refresh, toast, t]);

  // Tells other tabs of ReadAm that this one has something to lose. Nothing is stored.
  useEffect(() => {
    if (!hasWork || !navigator.locks) return undefined;
    let release: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      release = resolve;
    });
    navigator.locks.request(WORK_LOCK, { mode: 'shared' }, () => done).catch(() => undefined);
    return () => release();
  }, [hasWork]);

  useEffect(() => {
    if (!apply || !onLanding || !navigator.locks) return undefined;
    const applyIfFree = async () => {
      const { held = [], pending = [] } = await navigator.locks.query();
      if (![...held, ...pending].some((lock) => lock.name === WORK_LOCK)) refresh();
    };
    let timer = 0;
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void applyIfFree(), IDLE_MS);
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void applyIfFree();
    };
    const activity = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;
    restart();
    activity.forEach((type) => window.addEventListener(type, restart, { passive: true }));
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.clearTimeout(timer);
      activity.forEach((type) => window.removeEventListener(type, restart));
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [apply, onLanding, refresh]);
}
