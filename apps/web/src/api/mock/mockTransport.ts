import { devFlags, scaled } from '../../lib/devFlags';
import { AbortedError, NetworkError } from '../errors';
import type { DocType, Lang } from '../schemas';
import type { RawResponse, Transport, UploadCallbacks } from '../transport';
import { buildCompareExplanation, buildCompareResponse, type CompareFixture, type CompareVariant } from './compareFixtures';
import {
  CLEAN_TENANCY,
  FLAGGED_SALE,
  FLAGGED_TENANCY,
  PARTIAL_TENANCY,
  buildAnalyzeResponse,
  buildExplanation,
  withOneHighFlag,
  withoutChecklist,
  withoutDates,
  withoutFlags,
  type ResultFixture,
} from './fixtures';
import { buildMessage } from './messages';
import type { MockScenario } from './scenarios';

const TIMING = {
  uploadMs: 1600,
  processingMs: 8400,
  slowMs: 22_000,
  slowNoticeMs: 38_000,
  errorMs: 3500,
  fileErrorMs: 700,
  explainMs: 1500,
  messageMs: 1200,
  compareMsPerDoc: 4000,
  comparingMs: 3000,
};

interface StoredRequest {
  source: { kind: 'single'; fixture: ResultFixture } | { kind: 'compare'; fixture: CompareFixture };
  expired: boolean;
  failExplain: boolean;
}

const requests = new Map<string, StoredRequest>();

function errorResponse(status: number, code: string, message: string, retryable: boolean, retryAfter: string | null = null): RawResponse {
  return { status, body: { error: { code, message, retryable } }, retryAfter };
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new AbortedError());
      return;
    }
    const timer = Number.isFinite(ms) ? window.setTimeout(done, ms) : undefined;
    function cleanup() {
      if (timer !== undefined) window.clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      window.removeEventListener('offline', onOffline);
    }
    function done() {
      cleanup();
      resolve();
    }
    function onAbort() {
      cleanup();
      reject(new AbortedError());
    }
    function onOffline() {
      cleanup();
      reject(new NetworkError('Went offline'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
    window.addEventListener('offline', onOffline, { once: true });
  });
}

function fixtureFor(scenario: MockScenario | null, docType: DocType): ResultFixture {
  switch (scenario) {
    case 'FLAGGED_TENANCY':
      return FLAGGED_TENANCY;
    case 'FLAGGED_SALE':
      return FLAGGED_SALE;
    case 'CLEAN':
    case 'RISK_CLEAR':
      return CLEAN_TENANCY;
    case 'PARTIAL':
    case 'RISK_UNREADABLE':
      return PARTIAL_TENANCY;
    case 'EMPTY_FLAGS':
      return withoutFlags(CLEAN_TENANCY);
    case 'NO_DATES':
      return withoutDates(FLAGGED_TENANCY);
    case 'EMPTY_CHECKLIST':
      return withoutChecklist(docType === 'sale' ? FLAGGED_SALE : FLAGGED_TENANCY);
    case 'RISK_STOP': // a tenancy has 2 high flags; a sale has 1 that is on the critical list
      return docType === 'sale' ? withOneHighFlag(FLAGGED_SALE, 'S-TITLE-NOT-REFERENCED') : FLAGGED_TENANCY;
    case 'RISK_CAUTION':
      return docType === 'sale' ? withOneHighFlag(FLAGGED_SALE, 's-boundaries') : withOneHighFlag(FLAGGED_TENANCY, 't-notice');
    default:
      return docType === 'sale' ? FLAGGED_SALE : FLAGGED_TENANCY;
  }
}

function compareVariantFor(scenario: MockScenario | null): CompareVariant {
  switch (scenario) {
    case 'COMPARE_MATCH':
      return 'match';
    case 'RISK_CAUTION':
      return 'caution';
    case 'RISK_CLEAR':
      return 'clear';
    case 'RISK_UNREADABLE':
      return 'partial';
    default:
      return 'mismatch'; // also COMPARE_STOP and RISK_STOP: the plot sizes do not match
  }
}

function newRequestId(): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);
  return `mock_${random}`;
}

async function upload(signal: AbortSignal, callbacks: UploadCallbacks): Promise<void> {
  const steps = 12;
  for (let i = 1; i <= steps; i += 1) {
    await wait(scaled(TIMING.uploadMs / steps), signal);
    callbacks.onUploadProgress?.(Math.round((i / steps) * 100));
  }
  callbacks.onUploadComplete?.();
}

const rateLimited = () =>
  errorResponse(429, 'RATE_LIMITED', 'Too many requests.', true, String(Math.max(5, Math.floor(scaled(90_000) / 1000))));
const expired = () => errorResponse(410, 'REQUEST_EXPIRED', 'This result has expired.', false);

function explanationFor({ source }: StoredRequest, lang: Lang) {
  return source.kind === 'single' ? buildExplanation(source.fixture, lang) : buildCompareExplanation(source.fixture, lang);
}

/** COMPARE_PARTIAL only fails the first time, so "Replace this document" can be tried to the end. */
let partialShown = false;

export function createMockTransport(): Transport {
  const scenario = devFlags.scenario;

  return {
    async analyze(req, signal, callbacks) {
      if (!navigator.onLine) throw new NetworkError('Offline');
      if (scenario === 'NETWORK_ERROR') {
        await wait(scaled(600), signal);
        throw new NetworkError('Simulated network failure');
      }

      await upload(signal, callbacks);

      switch (scenario) {
        case 'BAD_FILE_TYPE':
          await wait(scaled(TIMING.fileErrorMs), signal);
          return errorResponse(415, 'BAD_FILE_TYPE', 'This file type is not supported.', false);
        case 'FILE_TOO_LARGE':
          await wait(scaled(TIMING.fileErrorMs), signal);
          return errorResponse(413, 'FILE_TOO_LARGE', 'The file is larger than 50 MB.', false);
        case 'TOO_MANY_PAGES':
          await wait(scaled(TIMING.fileErrorMs), signal);
          return errorResponse(413, 'FILE_TOO_LARGE', 'The PDF has more than 10 pages.', false);
        case 'RATE_LIMITED':
          await wait(scaled(TIMING.fileErrorMs), signal);
          return rateLimited();
        default:
          break;
      }

      switch (scenario) {
        case 'UNREADABLE_IMAGE':
          await wait(scaled(TIMING.errorMs), signal);
          return errorResponse(422, 'UNREADABLE_IMAGE', 'The image is too blurry to read.', false);
        case 'WRONG_DOC_TYPE':
          await wait(scaled(TIMING.errorMs), signal);
          return errorResponse(422, 'WRONG_DOC_TYPE', `This does not look like a ${req.docType} document.`, false);
        case 'MODEL_FAILURE':
          await wait(scaled(TIMING.errorMs), signal);
          return errorResponse(502, 'MODEL_FAILURE', 'The model did not return a result.', true);
        case 'INTERNAL_ERROR':
          await wait(scaled(TIMING.errorMs), signal);
          return errorResponse(500, 'INTERNAL_ERROR', 'Unexpected error.', true);
        case 'INVALID_RESPONSE':
          await wait(scaled(TIMING.errorMs), signal);
          return { status: 200, body: { requestId: 42, summary: null, flags: 'oops' }, retryAfter: null };
        case 'TIMEOUT':
          await wait(Number.POSITIVE_INFINITY, signal);
          break;
        case 'SLOW':
          await wait(scaled(TIMING.slowMs), signal);
          break;
        case 'SLOW_NOTICE':
          await wait(scaled(TIMING.slowNoticeMs), signal);
          break;
        default:
          await wait(scaled(TIMING.processingMs), signal);
      }

      const fixture = fixtureFor(scenario, req.docType);
      const requestId = newRequestId();
      requests.set(requestId, {
        source: { kind: 'single', fixture },
        expired: scenario === 'REQUEST_EXPIRED',
        failExplain: scenario === 'EXPLAIN_FAIL',
      });
      return { status: 200, body: buildAnalyzeResponse(fixture, req.lang, requestId), retryAfter: null };
    },

    async explain(req, signal) {
      if (!navigator.onLine) throw new NetworkError('Offline');
      await wait(scaled(TIMING.explainMs), signal);
      const stored = requests.get(req.requestId);
      if (!stored || stored.expired) {
        requests.delete(req.requestId);
        return expired();
      }
      if (stored.failExplain) {
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not translate.', true);
      }
      return { status: 200, body: explanationFor(stored, req.lang), retryAfter: null };
    },

    async message(req, signal) {
      if (!navigator.onLine) throw new NetworkError('Offline');
      await wait(scaled(TIMING.messageMs), signal);
      if (scenario === 'MESSAGE_ERROR') return errorResponse(502, 'MODEL_FAILURE', 'The model did not return a result.', true);
      const stored = requests.get(req.requestId);
      if (!stored || stored.expired || scenario === 'MESSAGE_EXPIRED') return expired();
      const titles = new Map(explanationFor(stored, req.lang).flags.map((flag) => [flag.id, flag.title]));
      return { status: 200, body: buildMessage(req, titles), retryAfter: null };
    },

    async compare(req, signal, callbacks) {
      if (!navigator.onLine) throw new NetworkError('Offline');
      if (scenario === 'NETWORK_ERROR') {
        await wait(scaled(600), signal);
        throw new NetworkError('Simulated network failure');
      }
      await upload(signal, callbacks);

      switch (scenario) {
        case 'COMPARE_TOO_MANY':
          return errorResponse(413, 'TOO_MANY_FILES', 'At most 4 files can be compared.', false);
        case 'COMPARE_TOTAL_SIZE':
          return errorResponse(413, 'TOTAL_SIZE_EXCEEDED', 'The files are larger than 25 MB in total.', false);
        case 'BAD_FILE_TYPE':
          return errorResponse(415, 'BAD_FILE_TYPE', 'This file type is not supported.', false);
        case 'FILE_TOO_LARGE':
          return errorResponse(413, 'FILE_TOO_LARGE', 'A file is larger than 10 MB.', false);
        case 'TOO_MANY_PAGES':
          return errorResponse(413, 'FILE_TOO_LARGE', 'A PDF has more than 10 pages.', false);
        case 'RATE_LIMITED':
          await wait(scaled(TIMING.fileErrorMs), signal);
          return rateLimited();
        case 'MODEL_FAILURE':
        case 'INTERNAL_ERROR':
          await wait(scaled(TIMING.errorMs), signal);
          return errorResponse(scenario === 'MODEL_FAILURE' ? 502 : 500, scenario, 'Unexpected error.', true);
        case 'INVALID_RESPONSE':
          await wait(scaled(TIMING.errorMs), signal);
          return { status: 200, body: { requestId: 42, documents: 'oops' }, retryAfter: null };
        case 'TIMEOUT':
          await wait(Number.POSITIVE_INFINITY, signal);
          break;
        case 'SLOW_NOTICE':
          await wait(scaled(TIMING.slowNoticeMs), signal);
          break;
        default:
          await wait(scaled(TIMING.compareMsPerDoc * req.documents.length + TIMING.comparingMs), signal);
      }

      const partial = scenario === 'COMPARE_PARTIAL' && !partialShown;
      if (partial) partialShown = true;
      const fixture: CompareFixture = {
        variant: partial ? 'partial' : compareVariantFor(scenario),
        docTypes: req.documents.map((doc) => doc.docType),
      };
      const requestId = newRequestId();
      requests.set(requestId, {
        source: { kind: 'compare', fixture },
        expired: scenario === 'REQUEST_EXPIRED',
        failExplain: scenario === 'EXPLAIN_FAIL',
      });
      return { status: 200, body: buildCompareResponse(fixture, req.lang, requestId), retryAfter: null };
    },
  };
}
