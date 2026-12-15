import { env } from '../lib/env';
import { createApi, type Api } from './client';

let apiPromise: Promise<Api> | null = null;

/** The real API at VITE_API_BASE_URL, or the same origin when that is empty. */
export function getApi(): Promise<Api> {
  if (!apiPromise) {
    apiPromise = import('./xhrTransport').then((m) => createApi(m.createXhrTransport(env.apiBaseUrl)));
    apiPromise.catch(() => {
      apiPromise = null;
    });
  }
  return apiPromise;
}

export type { Api } from './client';
export { ApiError, type ApiFailure } from './errors';
export * from './schemas';
