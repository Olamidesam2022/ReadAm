import { useSyncExternalStore } from 'react';
import { env } from './env';

/**
 * Render's free tier sleeps and takes up to a minute to wake. Pinging /health on load gives it a
 * head start, and lets the upload screens say "Waking up the server" instead of looking stuck.
 */
export type ServerState = 'unknown' | 'waking' | 'awake';

const RETRY_MS = 5_000;
const GIVE_UP_MS = 3 * 60_000;

let state: ServerState = 'unknown';
const listeners = new Set<() => void>();

function set(next: ServerState): void {
  if (state === next) return;
  state = next;
  listeners.forEach((listener) => listener());
}

export function getServerState(): ServerState {
  return state;
}

export function markServerAwake(): void {
  set('awake');
}

/** Starts waking the server. Safe to call more than once. */
export function wakeServer(): void {
  if (state !== 'unknown' || typeof fetch === 'undefined') return;
  set('waking');
  const started = Date.now();
  const ping = () => {
    // no-cors: any answer counts, even one the browser may not let the page read.
    fetch(`${env.apiBaseUrl}/health`, { mode: 'no-cors', cache: 'no-store', credentials: 'omit' })
      .then(() => set('awake'))
      .catch(() => {
        if (state === 'awake') return;
        if (Date.now() - started > GIVE_UP_MS) set('unknown');
        else window.setTimeout(ping, RETRY_MS);
      });
  };
  ping();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useServerState(): ServerState {
  return useSyncExternalStore(subscribe, getServerState, getServerState);
}
