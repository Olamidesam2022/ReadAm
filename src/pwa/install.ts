import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

/** "prompt": the browser can install the app. "ios": only by hand, from the Share menu. null: nothing to offer. */
export type InstallOption = 'prompt' | 'ios' | null;

let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const standalone = window.matchMedia('(display-mode: standalone)');

export function isStandalone(): boolean {
  return standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIosSafari(): boolean {
  const { userAgent: ua, maxTouchPoints } = navigator;
  // An iPad says it is a Mac, but no Mac has a touch screen.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  // Other iOS browsers and in-app browsers have their own names. They may not have "Add to Home Screen".
  return ios && /Version\/.*Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA|DuckDuckGo|FBA[NV]|Instagram|Line\//.test(ua);
}

/** Called once, before the app is drawn: the browser sends this event early and only once. */
export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // No automatic pop-up. The button is the only way to install.
    saved = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    notify();
  });
  standalone.addEventListener?.('change', notify);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getInstallOption(): InstallOption {
  if (isStandalone()) return null;
  if (saved) return 'prompt';
  return isIosSafari() ? 'ios' : null;
}

export function useInstallOption(): InstallOption {
  return useSyncExternalStore(subscribe, getInstallOption, () => null);
}

/** Opens the browser's own install window. Saying no there is fine, so nothing is shown or remembered. */
export function promptInstall(): void {
  const event = saved;
  saved = null; // An event can be used once. Chrome sends a new one if the app can still be installed.
  event?.prompt().catch(() => undefined);
  notify();
}
