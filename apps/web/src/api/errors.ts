export type ApiFailure =
  /** 413, 415 and 400: the file (or the request around it) was refused. "corrupt": unreadable or unsupported. */
  | { kind: 'file'; reason: 'type' | 'size' | 'pages' | 'corrupt' }
  | { kind: 'compare_limit'; reason: 'too_many_files' | 'total_size' }
  | { kind: 'unreadable' }
  | { kind: 'wrong_doc' }
  /** 429. `limit`: requests allowed per window, when the RateLimit header says. */
  | { kind: 'rate_limited'; retryAfterSec: number | null; limit?: number | null }
  | { kind: 'expired' }
  /** 5xx, or a response that does not match the contract. `requestId` helps trace it. */
  | { kind: 'server'; requestId?: string | null }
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

export interface RateLimitInfo {
  limit: number | null;
  remaining: number | null;
  /** Seconds until the window resets. */
  reset: number | null;
}

/** Reads the IETF draft-7 RateLimit header: "limit=10, remaining=0, reset=3540". */
export function parseRateLimit(header: string | null | undefined): RateLimitInfo {
  const info: RateLimitInfo = { limit: null, remaining: null, reset: null };
  if (!header) return info;
  for (const part of header.split(/[,;]/)) {
    const [key, raw] = part.split('=').map((piece) => piece.trim().toLowerCase());
    const value = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : null;
    if (key === 'limit') info.limit = value;
    else if (key === 'remaining') info.remaining = value;
    else if (key === 'reset') info.reset = value === null ? null : Math.min(value, 24 * 60 * 60);
  }
  return info;
}
