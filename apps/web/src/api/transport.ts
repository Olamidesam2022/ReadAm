import type { DocType, Lang, MessageChannel, MessageRecipient, MessageTone } from './schemas';

export interface RawResponse {
  status: number;
  body: unknown;
  /** Retry-After: seconds or an HTTP date. Sent with 429. */
  retryAfter: string | null;
  /** RateLimit (IETF draft 7), e.g. "limit=10, remaining=0, reset=3540". Optional. */
  rateLimit?: string | null;
  /** X-Request-Id, so a failure can be traced. Optional. */
  requestId?: string | null;
}

export interface AnalyzeRequest {
  file: Blob;
  fileName: string;
  docType: DocType;
  lang: Lang;
}

export interface ExplainRequest {
  requestId: string;
  lang: Lang;
}

export interface MessageRequest {
  requestId: string;
  flagIds: string[];
  recipient: MessageRecipient;
  channel: MessageChannel;
  tone: MessageTone;
  lang: Lang;
}

export interface CompareRequest {
  documents: Array<{ file: Blob; fileName: string; docType: DocType }>;
  lang: Lang;
}

export interface UploadCallbacks {
  onUploadProgress?: (percent: number) => void;
  onUploadComplete?: () => void;
}

export interface Transport {
  analyze(req: AnalyzeRequest, signal: AbortSignal, callbacks: UploadCallbacks): Promise<RawResponse>;
  explain(req: ExplainRequest, signal: AbortSignal): Promise<RawResponse>;
  message(req: MessageRequest, signal: AbortSignal): Promise<RawResponse>;
  compare(req: CompareRequest, signal: AbortSignal, callbacks: UploadCallbacks): Promise<RawResponse>;
}
