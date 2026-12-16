import type { DocType, Lang, MessageChannel, MessageRecipient, MessageTone } from './schemas';

export interface RawResponse {
  status: number;
  body: unknown;
  retryAfter: string | null;
  rateLimit?: string | null;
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
