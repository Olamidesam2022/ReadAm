const rawUseMock = import.meta.env.VITE_USE_MOCK;

export const env = {
  useMock: rawUseMock !== 'false',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, ''),
  isDev: import.meta.env.DEV,
} as const;
