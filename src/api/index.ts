import { env } from '../lib/env';
import { createApi, type Api } from './client';

let apiPromise: Promise<Api> | null = null;

export function getApi(): Promise<Api> {
  if (!apiPromise) {
    apiPromise = (
      // Compared literally so the bundler can drop the unused branch at build time.
      import.meta.env.VITE_USE_MOCK !== 'false'
        ? import('./mock/mockTransport').then((m) => m.createMockTransport())
        : import('./xhrTransport').then((m) => m.createXhrTransport(env.apiBaseUrl))
    ).then(createApi);
    apiPromise.catch(() => {
      apiPromise = null;
    });
  }
  return apiPromise;
}

export type { Api } from './client';
export { ApiError, type ApiFailure } from './errors';
export * from './schemas';
