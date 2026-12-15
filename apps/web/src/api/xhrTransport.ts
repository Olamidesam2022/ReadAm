import { AbortedError, NetworkError } from './errors';
import { markServerAwake } from '../lib/serverWake';
import type { RawResponse, Transport } from './transport';

function parseJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

interface XhrOptions {
  method: 'POST';
  url: string;
  body: XMLHttpRequestBodyInit;
  contentType?: string;
  signal: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadComplete?: () => void;
}

// XHR rather than fetch because fetch has no upload progress.
function send(opts: XhrOptions): Promise<RawResponse> {
  return new Promise<RawResponse>((resolve, reject) => {
    if (opts.signal.aborted) {
      reject(new AbortedError());
      return;
    }

    const xhr = new XMLHttpRequest();
    let settled = false;

    const onAbort = () => xhr.abort();
    const cleanup = () => opts.signal.removeEventListener('abort', onAbort);
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };

    xhr.open(opts.method, opts.url, true);
    xhr.responseType = 'text';
    xhr.setRequestHeader('Accept', 'application/json');
    if (opts.contentType) xhr.setRequestHeader('Content-Type', opts.contentType);

    if (opts.onUploadProgress || opts.onUploadComplete) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          opts.onUploadProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
      xhr.upload.onload = () => {
        opts.onUploadProgress?.(100);
        opts.onUploadComplete?.();
      };
    }

    xhr.onload = () =>
      settle(() => {
        // Any answer at all means the server is up (Render's free tier sleeps).
        markServerAwake();
        resolve({
          status: xhr.status,
          body: parseJson(xhr.responseText),
          // The API lists these in Access-Control-Expose-Headers, so a cross-site page can read them.
          retryAfter: xhr.getResponseHeader('Retry-After'),
          rateLimit: xhr.getResponseHeader('RateLimit'),
          requestId: xhr.getResponseHeader('X-Request-Id'),
        });
      });
    xhr.onerror = () => settle(() => reject(new NetworkError()));
    xhr.ontimeout = () => settle(() => reject(new NetworkError('Request timed out')));
    xhr.onabort = () => settle(() => reject(new AbortedError()));

    opts.signal.addEventListener('abort', onAbort, { once: true });
    xhr.send(opts.body);
  });
}

export function createXhrTransport(baseUrl: string): Transport {
  return {
    analyze(req, signal, callbacks) {
      const form = new FormData();
      form.append('file', req.file, req.fileName);
      form.append('docType', req.docType);
      form.append('lang', req.lang);
      return send({
        method: 'POST',
        url: `${baseUrl}/api/analyze`,
        body: form, // browser sets the multipart boundary
        signal,
        ...callbacks,
      });
    },
    explain(req, signal) {
      return send({
        method: 'POST',
        url: `${baseUrl}/api/explain`,
        body: JSON.stringify({ requestId: req.requestId, lang: req.lang }),
        contentType: 'application/json',
        signal,
      });
    },
    message(req, signal) {
      const { requestId, flagIds, recipient, channel, tone, lang } = req;
      return send({
        method: 'POST',
        url: `${baseUrl}/api/message`,
        body: JSON.stringify({ requestId, flagIds, recipient, channel, tone, lang }),
        contentType: 'application/json',
        signal,
      });
    },
    compare(req, signal, callbacks) {
      const form = new FormData();
      // files[] and docTypes[] are parallel lists: the nth type belongs to the nth file.
      for (const doc of req.documents) {
        form.append('files[]', doc.file, doc.fileName);
        form.append('docTypes[]', doc.docType);
      }
      form.append('lang', req.lang);
      return send({ method: 'POST', url: `${baseUrl}/api/compare`, body: form, signal, ...callbacks });
    },
  };
}
