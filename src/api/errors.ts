export type ApiFailure =
  | { kind: 'file'; reason: 'type' | 'size' | 'pages' }
  | { kind: 'compare_limit'; reason: 'too_many_files' | 'total_size' }
  | { kind: 'unreadable' }
  | { kind: 'wrong_doc' }
  | { kind: 'rate_limited'; retryAfterSec: number | null }
  | { kind: 'expired' }
  | { kind: 'server' }
  | { kind: 'network' }
  | { kind: 'timeout' }
  | { kind: 'aborted' };

export type ApiFailureKind = ApiFailure['kind'];

export class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure, message?: string) {
    super(message ?? `API failure: ${failure.kind}`);
    this.name = 'ApiError';
    this.failure = failure;
  }
}

export class NetworkError extends Error {
  constructor(message = 'Network request failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class AbortedError extends Error {
  constructor() {
    super('Request aborted');
    this.name = 'AbortedError';
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof AbortedError) return new ApiError({ kind: 'aborted' });
  if (err instanceof NetworkError) return new ApiError({ kind: 'network' }, err.message);
  return new ApiError({ kind: 'server' }, err instanceof Error ? err.message : 'Unknown error');
}

export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) return Math.min(Number(trimmed), 24 * 60 * 60);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.ceil((date - now) / 1000));
}
