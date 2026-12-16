import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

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
  return ios && /Version\/.*Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA|DuckDuckGo|FBA[NV]|Instagram|Line\//.test(ua);
}

export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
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

export function promptInstall(): void {
  const event = saved;
  saved = null;
  event?.prompt().catch(() => undefined);
  notify();
}
