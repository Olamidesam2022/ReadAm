import type { output, ZodTypeAny } from 'zod';
import { ApiError, parseRateLimit, parseRetryAfter, toApiError, type ApiFailure } from './errors';
import {
  AnalyzeResponseSchema,
  CompareResponseSchema,
  ErrorBodySchema,
  ExplainResponseSchema,
  MessageResponseSchema,
  type AnalyzeResponse,
  type CompareResponse,
  type ExplainResponse,
  type MessageResponse,
} from './schemas';
import type {
  AnalyzeRequest,
  CompareRequest,
  ExplainRequest,
  MessageRequest,
  RawResponse,
  Transport,
  UploadCallbacks,
} from './transport';

export interface Api {
  analyze(req: AnalyzeRequest, signal: AbortSignal, callbacks?: UploadCallbacks): Promise<AnalyzeResponse>;
  explain(req: ExplainRequest, signal: AbortSignal): Promise<ExplainResponse>;
  message(req: MessageRequest, signal: AbortSignal): Promise<MessageResponse>;
  compare(req: CompareRequest, signal: AbortSignal, callbacks?: UploadCallbacks): Promise<CompareResponse>;
}

export function mapErrorResponse(raw: RawResponse): ApiFailure {
  const parsed = ErrorBodySchema.safeParse(raw.body);
  const code = parsed.success ? parsed.data.error.code : null;
  const message = parsed.success ? parsed.data.error.message : '';
  const requestId = (parsed.success ? parsed.data.requestId : undefined) ?? raw.requestId ?? null;

  const rateLimited = (): ApiFailure => {
    const header = parseRateLimit(raw.rateLimit);
    // Retry-After is the answer; the RateLimit reset is the same number when only that one is sent.
    return { kind: 'rate_limited', retryAfterSec: parseRetryAfter(raw.retryAfter) ?? header.reset, limit: header.limit };
  };

  switch (code) {
    case 'BAD_FILE_TYPE':
      return { kind: 'file', reason: 'type' };
    case 'FILE_TOO_LARGE':
      // The contract uses one code for both size and page count; the message tells them apart.
      return { kind: 'file', reason: /page/i.test(message) ? 'pages' : 'size' };
    case 'BAD_REQUEST':
      // A missing or broken upload, or a form the server could not read.
      return { kind: 'file', reason: 'corrupt' };
    case 'TOO_MANY_FILES':
      return { kind: 'compare_limit', reason: 'too_many_files' };
    case 'TOTAL_SIZE_EXCEEDED':
      return { kind: 'compare_limit', reason: 'total_size' };
    case 'UNREADABLE_IMAGE':
      return { kind: 'unreadable' };
    case 'WRONG_DOC_TYPE':
      return { kind: 'wrong_doc' };
    case 'RATE_LIMITED':
      return rateLimited();
    case 'REQUEST_EXPIRED':
      return { kind: 'expired' };
    case 'MODEL_FAILURE':
    case 'INTERNAL_ERROR':
      return { kind: 'server', requestId };
    default:
      break;
  }

  switch (raw.status) {
    case 400:
      return { kind: 'file', reason: 'corrupt' };
    case 410:
      return { kind: 'expired' };
    case 413:
      return { kind: 'file', reason: 'size' };
    case 415:
      return { kind: 'file', reason: 'type' };
    case 429:
      return rateLimited();
    default:
      return { kind: 'server', requestId };
  }
}

function interpret<S extends ZodTypeAny>(raw: RawResponse, schema: S): output<S> {
  if (raw.status >= 200 && raw.status < 300) {
    const parsed = schema.safeParse(raw.body);
    if (parsed.success) return parsed.data as output<S>;
    if (import.meta.env.DEV) {
      console.warn('[ReadAm] Response failed schema validation', parsed.error.issues);
    }
    throw new ApiError({ kind: 'server', requestId: raw.requestId ?? null }, 'Response failed schema validation');
  }
  throw new ApiError(mapErrorResponse(raw), `HTTP ${raw.status}`);
}

export function createApi(transport: Transport): Api {
  return {
    async analyze(req, signal, callbacks = {}) {
      try {
        const raw = await transport.analyze(req, signal, callbacks);
        return interpret(raw, AnalyzeResponseSchema);
      } catch (err) {
        throw toApiError(err);
      }
    },
    async explain(req, signal) {
      try {
        const raw = await transport.explain(req, signal);
        return interpret(raw, ExplainResponseSchema);
      } catch (err) {
        throw toApiError(err);
      }
    },
    async message(req, signal) {
      try {
        return interpret(await transport.message(req, signal), MessageResponseSchema);
      } catch (err) {
        throw toApiError(err);
      }
    },
    async compare(req, signal, callbacks = {}) {
      try {
        return interpret(await transport.compare(req, signal, callbacks), CompareResponseSchema);
      } catch (err) {
        throw toApiError(err);
      }
    },
  };
}
