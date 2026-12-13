import type { DocType, Lang } from './schemas';

export interface RawResponse {
  status: number;
  body: unknown;
  retryAfter: string | null;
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

export interface UploadCallbacks {
  onUploadProgress?: (percent: number) => void;
  onUploadComplete?: () => void;
}

export interface Transport {
  analyze(req: AnalyzeRequest, signal: AbortSignal, callbacks: UploadCallbacks): Promise<RawResponse>;
  explain(req: ExplainRequest, signal: AbortSignal): Promise<RawResponse>;
}
