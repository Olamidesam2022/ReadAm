import type { ApiFailure } from '../api/errors';
import type { AnalyzeResponse, DocType, ExplainResponse, Lang } from '../api/schemas';
import type { FileErrorCode, PreparedFile } from '../lib/files';
import { explanationOf } from '../lib/results';
import type { RequestAction } from './useRequestRunner';

/**
 * The upload-to-result flow as one reducer: idle, ready, uploading, processing, success or error.
 * SUBMIT only works from `ready`, and responses carrying a stale token are ignored.
 */

export type Phase = 'idle' | 'ready' | 'uploading' | 'processing' | 'success' | 'error';

export type FlowErrorKind = 'unreadable' | 'wrong_doc' | 'rate_limited' | 'server' | 'expired' | 'timeout' | 'network';

export interface FlowError {
  kind: FlowErrorKind;
  retryAfterSec: number | null;
  at: number;
  /** "server": the id of the failed request, shown as a reference. */
  requestId?: string | null;
  /** "rate_limited": how many checks are allowed per hour, when the server says. */
  limit?: number | null;
}

export interface ResultState {
  base: AnalyzeResponse;
  explanations: Partial<Record<Lang, ExplainResponse>>;
  lang: Lang;
  switchingTo: Lang | null;
}

export type FocusTarget = 'docType' | 'dropzone' | 'analyse' | 'headline' | null;

export interface FlowState {
  phase: Phase;
  docType: DocType | null;
  /** What is uploaded: one file, or several page photos put together as one PDF. */
  file: PreparedFile | null;
  /** The page photos behind `file` when there is more than one; otherwise just `file`. */
  pages: PreparedFile[];
  preparingFile: boolean;
  fileError: FileErrorCode | null;
  docTypeError: boolean;
  uploadProgress: number;
  requestToken: number;
  processingStartedAt: number | null;
  result: ResultState | null;
  error: FlowError | null;
  focusTarget: FocusTarget;
}

export const initialFlowState: FlowState = {
  phase: 'idle',
  docType: null,
  file: null,
  pages: [],
  preparingFile: false,
  fileError: null,
  docTypeError: false,
  uploadProgress: 0,
  requestToken: 0,
  processingStartedAt: null,
  result: null,
  error: null,
  focusTarget: null,
};

export type LangAction =
  | { type: 'LANG_SWITCH_START'; lang: Lang }
  | { type: 'LANG_SWITCH_DONE'; lang: Lang; explanation: ExplainResponse }
  | { type: 'LANG_SWITCH_FAILED' }
  | { type: 'LANG_SHOW_CACHED'; lang: Lang }
  | { type: 'RESULT_EXPIRED'; now: number };

export type FlowAction =
  | { type: 'SELECT_DOC_TYPE'; docType: DocType }
  | { type: 'FILE_PREPARING' }
  | { type: 'FILE_ACCEPTED'; file: PreparedFile }
  | { type: 'FILE_REJECTED'; code: FileErrorCode }
  /** Several page photos, now one PDF. */
  | { type: 'PAGES_COMBINED'; pages: PreparedFile[]; file: PreparedFile }
  /** An extra page could not be added. The pages already there stay. */
  | { type: 'PAGE_REJECTED'; code: FileErrorCode }
  | { type: 'FILE_REMOVED' }
  | { type: 'SUBMIT'; now: number }
  | RequestAction<AnalyzeResponse>
  | { type: 'CANCEL' }
  | { type: 'RETRY'; now: number }
  | { type: 'RESET' }
  | { type: 'CHANGE_DOC_TYPE' }
  | { type: 'CHANGE_FILE' }
  | LangAction
  | { type: 'FOCUS_HANDLED' };

const IN_FLIGHT: ReadonlySet<Phase> = new Set(['uploading', 'processing']);
const EDITABLE: ReadonlySet<Phase> = new Set(['idle', 'ready']);

function settle(state: FlowState): FlowState {
  if (!EDITABLE.has(state.phase)) return state;
  const ready = state.docType !== null && state.file !== null && !state.preparingFile;
  return { ...state, phase: ready ? 'ready' : 'idle' };
}

export function failureToError(failure: ApiFailure, now: number): FlowError | null {
  const base = { retryAfterSec: null, at: now };
  switch (failure.kind) {
    case 'unreadable':
    case 'wrong_doc':
    case 'expired':
    case 'network':
    case 'timeout':
      return { kind: failure.kind, ...base };
    case 'server':
      return { kind: 'server', ...base, requestId: failure.requestId ?? null };
    case 'rate_limited':
      return { kind: 'rate_limited', retryAfterSec: failure.retryAfterSec, at: now, limit: failure.limit ?? null };
    case 'compare_limit': // only /api/compare sends these
      return { kind: 'server', ...base };
    case 'file':
    case 'aborted':
      return null;
  }
}

export function flowReducer(state: FlowState, action: FlowAction): FlowState {
  switch (action.type) {
    case 'SELECT_DOC_TYPE':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, docType: action.docType, docTypeError: false });

    case 'FILE_PREPARING':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, preparingFile: true, fileError: null });

    case 'FILE_ACCEPTED':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, file: action.file, pages: [action.file], preparingFile: false, fileError: null });

    case 'PAGES_COMBINED':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, file: action.file, pages: action.pages, preparingFile: false, fileError: null });

    case 'PAGE_REJECTED':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, preparingFile: false, fileError: action.code });

    case 'FILE_REJECTED':
      if (!EDITABLE.has(state.phase)) return state;
      // The camera-denied message is shown while the user picks a file, so the old file stays.
      return settle({
        ...state,
        file: action.code === 'camera' ? state.file : null,
        pages: action.code === 'camera' ? state.pages : [],
        preparingFile: false,
        fileError: action.code,
      });

    case 'FILE_REMOVED':
      if (!EDITABLE.has(state.phase)) return state;
      return settle({ ...state, file: null, pages: [], fileError: null, focusTarget: 'dropzone' });

    case 'SUBMIT': {
      if (state.phase !== 'ready') {
        if (!EDITABLE.has(state.phase)) return state;
        return {
          ...state,
          docTypeError: state.docType === null,
          fileError: state.file === null && !state.preparingFile ? (state.fileError ?? 'missing') : state.fileError,
        };
      }
      return {
        ...state,
        phase: 'uploading',
        uploadProgress: 0,
        requestToken: state.requestToken + 1,
        processingStartedAt: null,
        error: null,
        fileError: null,
        docTypeError: false,
      };
    }

    case 'UPLOAD_PROGRESS':
      if (action.token !== state.requestToken || !IN_FLIGHT.has(state.phase)) return state;
      return { ...state, uploadProgress: action.percent };

    case 'UPLOAD_COMPLETE':
      if (action.token !== state.requestToken || state.phase !== 'uploading') return state;
      return { ...state, phase: 'processing', uploadProgress: 100, processingStartedAt: action.now };

    case 'ANALYZE_SUCCESS': {
      if (action.token !== state.requestToken || !IN_FLIGHT.has(state.phase)) return state;
      const data = action.data;
      return {
        ...state,
        phase: 'success',
        result: {
          base: data,
          explanations: { [data.lang]: explanationOf(data) },
          lang: data.lang,
          switchingTo: null,
        },
        error: null,
      };
    }

    case 'ANALYZE_FAILED': {
      if (action.token !== state.requestToken || !IN_FLIGHT.has(state.phase)) return state;
      const { failure } = action;
      if (failure.kind === 'aborted') return state;
      if (failure.kind === 'file') {
        return settle({
          ...state,
          phase: 'idle',
          file: null,
          pages: [],
          fileError: failure.reason,
          uploadProgress: 0,
          processingStartedAt: null,
          focusTarget: 'dropzone',
        });
      }
      return {
        ...state,
        phase: 'error',
        error: failureToError(failure, action.now),
        uploadProgress: 0,
      };
    }

    case 'CANCEL':
      if (!IN_FLIGHT.has(state.phase) && !(state.phase === 'error' && state.error?.kind === 'timeout')) return state;
      return settle({
        ...state,
        phase: 'idle',
        uploadProgress: 0,
        processingStartedAt: null,
        error: null,
        // Bump the token so a late response from the cancelled request is ignored.
        requestToken: state.requestToken + 1,
        focusTarget: 'analyse',
      });

    case 'RETRY':
      if (state.phase !== 'error' || !state.file || !state.docType) return state;
      return {
        ...state,
        phase: 'processing',
        uploadProgress: 0,
        requestToken: state.requestToken + 1,
        processingStartedAt: action.now,
        error: null,
      };

    case 'RESET':
      return {
        ...initialFlowState,
        docType: state.docType,
        requestToken: state.requestToken + 1,
        focusTarget: 'headline',
      };

    case 'CHANGE_DOC_TYPE':
      if (state.phase !== 'error') return state;
      return settle({ ...state, phase: 'idle', docType: null, error: null, focusTarget: 'docType' });

    case 'CHANGE_FILE':
      if (state.phase !== 'error') return state;
      return settle({ ...state, phase: 'idle', file: null, pages: [], error: null, focusTarget: 'dropzone' });

    case 'LANG_SWITCH_START':
      if (state.phase !== 'success' || !state.result) return state;
      return { ...state, result: { ...state.result, switchingTo: action.lang } };

    case 'LANG_SWITCH_DONE':
      if (state.phase !== 'success' || !state.result || state.result.switchingTo !== action.lang) return state;
      return {
        ...state,
        result: {
          ...state.result,
          explanations: { ...state.result.explanations, [action.lang]: action.explanation },
          lang: action.lang,
          switchingTo: null,
        },
      };

    case 'LANG_SWITCH_FAILED':
      if (!state.result) return state;
      return { ...state, result: { ...state.result, switchingTo: null } };

    case 'LANG_SHOW_CACHED':
      if (!state.result || !state.result.explanations[action.lang]) return state;
      return { ...state, result: { ...state.result, lang: action.lang, switchingTo: null } };

    case 'RESULT_EXPIRED':
      return {
        ...state,
        phase: 'error',
        result: null,
        file: null,
        pages: [],
        error: { kind: 'expired', retryAfterSec: null, at: action.now },
      };

    case 'FOCUS_HANDLED':
      return state.focusTarget === null ? state : { ...state, focusTarget: null };
  }
}
