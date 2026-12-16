import { env } from '../lib/env';
import { createApi, type Api } from './client';

let apiPromise: Promise<Api> | null = null;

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
