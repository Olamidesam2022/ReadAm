import type { CompareDocument, CompareResponse, DocType, ExplainResponse, Lang } from '../api/schemas';
import type { FileErrorCode, PreparedFile } from '../lib/files';
import { MAX_COMPARE_TOTAL_BYTES as MAX_TOTAL_BYTES } from '../lib/limits';
import { failureToError, type FlowError, type LangAction } from './flow';
import type { RequestAction } from './useRequestRunner';

/** The compare flow: the same stages as flow.ts, with 2 to 4 slots instead of one file. */

export const MIN_SLOTS = 2;
export const MAX_SLOTS = 4;
export { MAX_FILE_BYTES, MAX_COMPARE_TOTAL_BYTES as MAX_TOTAL_BYTES } from '../lib/limits';

/** Problems with their own wording in compare mode. The rest reuse the normal file errors. */
export type DocSlotError = 'size' | 'unreadable' | 'wrong_doc' | 'failed';
export type SlotError = FileErrorCode | DocSlotError;
export type CompareFormError = 'too_many_files' | 'total_size' | 'type' | 'size' | 'pages' | 'corrupt';

export interface Slot {
  id: number;
  docType: DocType | null;
  file: PreparedFile | null;
  preparing: boolean;
  error: SlotError | null;
}

export interface CompareResultState {
  base: CompareResponse;
  explanations: Partial<Record<Lang, ExplainResponse>>;
  lang: Lang;
  switchingTo: Lang | null;
}

export type CompareFocus = { target: 'headline' | 'submit' } | { target: 'slot' | 'slotType'; slotId: number } | null;

export interface CompareState {
  phase: 'idle' | 'uploading' | 'processing' | 'success' | 'error';
  slots: Slot[];
  nextSlotId: number;
  /** Slot ids in the order they were sent, so `documents[].index` can be traced back to a slot. */
  submitted: number[];
  /** Set when the reader tries to submit, so half-filled slots say what is missing. */
  showMissing: boolean;
  formError: CompareFormError | null;
  uploadProgress: number;
  requestToken: number;
  processingStartedAt: number | null;
  result: CompareResultState | null;
  error: FlowError | null;
  focus: CompareFocus;
}

const emptySlot = (id: number): Slot => ({ id, docType: null, file: null, preparing: false, error: null });

export const initialCompareState: CompareState = {
  phase: 'idle',
  slots: [emptySlot(1), emptySlot(2)],
  nextSlotId: 3,
  submitted: [],
  showMissing: false,
  formError: null,
  uploadProgress: 0,
  requestToken: 0,
  processingStartedAt: null,
  result: null,
  error: null,
  focus: null,
};

export type CompareAction =
  | { type: 'SLOT_TYPE'; slotId: number; docType: DocType }
  | { type: 'SLOT_PREPARING'; slotId: number }
  | { type: 'SLOT_ACCEPTED'; slotId: number; file: PreparedFile }
  | { type: 'SLOT_REJECTED'; slotId: number; code: FileErrorCode }
  | { type: 'SLOT_FILE_REMOVED'; slotId: number }
  | { type: 'SLOT_ADD' }
  | { type: 'SLOT_REMOVE'; slotId: number }
  | { type: 'SUBMIT' }
  | RequestAction<CompareResponse>
  | { type: 'CANCEL' }
  | { type: 'RETRY'; now: number }
  | { type: 'RESET' }
  | { type: 'REPLACE'; index: number }
  | LangAction
  | { type: 'FOCUS_HANDLED' };

export type FilledSlot = Slot & { docType: DocType; file: PreparedFile };

export function isFilled(slot: Slot): slot is FilledSlot {
  return slot.docType !== null && slot.file !== null && !slot.preparing;
}

export function isEmpty(slot: Slot): boolean {
  return slot.docType === null && slot.file === null && !slot.preparing;
}

export function totalBytes(slots: readonly Slot[]): number {
  return slots.reduce((sum, slot) => sum + (slot.file?.blob.size ?? 0), 0);
}

export function canSubmit(state: CompareState): boolean {
  return state.phase === 'idle' && state.slots.filter(isFilled).length >= MIN_SLOTS && totalBytes(state.slots) <= MAX_TOTAL_BYTES;
}

/** The files being sent, in order. */
export function submittedSlots(state: CompareState): FilledSlot[] {
  return state.submitted.flatMap((id) => state.slots.filter(isFilled).filter((slot) => slot.id === id));
}

/** The first two slots that look like the same file, as numbers shown to the reader. */
export function findDuplicate(slots: readonly Slot[]): [number, number] | null {
  for (let a = 0; a < slots.length; a += 1) {
    for (let b = a + 1; b < slots.length; b += 1) {
      const first = slots[a]?.file;
      const second = slots[b]?.file;
      if (first && second && first.originalSize === second.originalSize && first.kind === second.kind) return [a + 1, b + 1];
    }
  }
  return null;
}

/** How much of one file has gone up, worked out from the progress of the whole request. */
export function slotProgress(state: CompareState, slotId: number): number {
  const slots = submittedSlots(state);
  const sent = (state.uploadProgress / 100) * totalBytes(slots);
  let before = 0;
  for (const slot of slots) {
    const size = slot.file.blob.size;
    if (slot.id === slotId) return size > 0 ? Math.round(Math.min(1, Math.max(0, (sent - before) / size)) * 100) : 100;
    before += size;
  }
  return 0;
}

export function documentError(error: NonNullable<CompareDocument['error']>): SlotError {
  switch (error.code) {
    case 'UNREADABLE_IMAGE':
      return 'unreadable';
    case 'WRONG_DOC_TYPE':
      return 'wrong_doc';
    case 'BAD_FILE_TYPE':
      return 'type';
    case 'FILE_TOO_LARGE':
      return /page/i.test(error.message) ? 'pages' : 'size';
    default:
      return 'failed';
  }
}

function explanationOf(data: CompareResponse): ExplainResponse {
  return {
    summary: data.summary,
    flags: data.documents.flatMap((doc) =>
      doc.flags.map(({ id, title, explanation, whyItMatters }) => ({
        id,
        title,
        explanation,
        ...(whyItMatters !== undefined ? { whyItMatters } : {}),
      })),
    ),
    checklist: data.checklist,
    comparisons: data.comparisons.map(({ id, title, explanation }) => ({ id, title, explanation })),
  };
}

function editSlot(state: CompareState, slotId: number, patch: Partial<Slot>): CompareState {
  if (state.phase !== 'idle') return state;
  return { ...state, formError: null, slots: state.slots.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)) };
}

const isInFlight = (state: CompareState) => state.phase === 'uploading' || state.phase === 'processing';

const back = { phase: 'idle', uploadProgress: 0, processingStartedAt: null, error: null } as const;

export function compareReducer(state: CompareState, action: CompareAction): CompareState {
  switch (action.type) {
    case 'SLOT_TYPE': {
      const slot = state.slots.find((s) => s.id === action.slotId);
      // Choosing another type answers "this does not look like the type you chose".
      return editSlot(state, action.slotId, { docType: action.docType, error: slot?.error === 'wrong_doc' ? null : (slot?.error ?? null) });
    }

    case 'SLOT_PREPARING':
      return editSlot(state, action.slotId, { preparing: true, error: null });

    case 'SLOT_ACCEPTED':
      return editSlot(state, action.slotId, { file: action.file, preparing: false, error: null });

    case 'SLOT_REJECTED':
      return editSlot(state, action.slotId, {
        preparing: false,
        error: action.code,
        // The camera-denied message is shown while the reader picks a file, so the old file stays.
        ...(action.code === 'camera' ? {} : { file: null }),
      });

    case 'SLOT_FILE_REMOVED':
      return { ...editSlot(state, action.slotId, { file: null, error: null }), focus: { target: 'slot', slotId: action.slotId } };

    case 'SLOT_ADD':
      if (state.phase !== 'idle' || state.slots.length >= MAX_SLOTS) return state;
      return {
        ...state,
        slots: [...state.slots, emptySlot(state.nextSlotId)],
        nextSlotId: state.nextSlotId + 1,
        focus: { target: 'slotType', slotId: state.nextSlotId },
      };

    case 'SLOT_REMOVE': {
      if (state.phase !== 'idle') return state;
      const index = state.slots.findIndex((slot) => slot.id === action.slotId);
      if (index < 0) return state;
      const rest = state.slots.filter((slot) => slot.id !== action.slotId);
      if (rest.length < MIN_SLOTS) {
        // There are always two slots, so removing one of them empties it.
        const fresh = emptySlot(state.nextSlotId);
        return {
          ...state,
          slots: state.slots.map((slot) => (slot.id === action.slotId ? fresh : slot)),
          nextSlotId: state.nextSlotId + 1,
          formError: null,
          focus: { target: 'slotType', slotId: fresh.id },
        };
      }
      const neighbour = rest[Math.min(index, rest.length - 1)] as Slot;
      return { ...state, slots: rest, formError: null, focus: { target: 'slotType', slotId: neighbour.id } };
    }

    case 'SUBMIT': {
      if (state.phase !== 'idle') return state;
      if (totalBytes(state.slots) > MAX_TOTAL_BYTES) return { ...state, formError: 'total_size' };
      const unfinished = state.slots.find((slot) => !isFilled(slot) && !isEmpty(slot));
      if (unfinished || !canSubmit(state)) {
        const target = unfinished ?? state.slots.find(isEmpty);
        return {
          ...state,
          showMissing: true,
          focus: target ? { target: target.docType === null ? 'slotType' : 'slot', slotId: target.id } : null,
        };
      }
      return {
        ...state,
        phase: 'uploading',
        submitted: state.slots.filter(isFilled).map((slot) => slot.id),
        // Extra slots that were never used are dropped, so the numbers match the results.
        slots: state.slots.filter(isFilled).map((slot) => ({ ...slot, error: null })),
        showMissing: false,
        formError: null,
        uploadProgress: 0,
        requestToken: state.requestToken + 1,
        processingStartedAt: null,
        error: null,
      };
    }

    case 'UPLOAD_PROGRESS':
      if (action.token !== state.requestToken || !isInFlight(state)) return state;
      return { ...state, uploadProgress: action.percent };

    case 'UPLOAD_COMPLETE':
      if (action.token !== state.requestToken || state.phase !== 'uploading') return state;
      return { ...state, phase: 'processing', uploadProgress: 100, processingStartedAt: action.now };

    case 'ANALYZE_SUCCESS':
      if (action.token !== state.requestToken || !isInFlight(state)) return state;
      return {
        ...state,
        phase: 'success',
        error: null,
        result: {
          base: action.data,
          explanations: { [action.data.lang]: explanationOf(action.data) },
          lang: action.data.lang,
          switchingTo: null,
        },
      };

    case 'ANALYZE_FAILED': {
      if (action.token !== state.requestToken || !isInFlight(state)) return state;
      const { failure } = action;
      if (failure.kind === 'aborted') return state;
      if (failure.kind === 'file' || failure.kind === 'compare_limit') {
        return { ...state, ...back, formError: failure.reason, focus: { target: 'submit' } };
      }
      // Documents report their own problems, so these two only make sense for a single document.
      const known = failure.kind === 'unreadable' || failure.kind === 'wrong_doc' ? { kind: 'server' as const } : failure;
      return { ...state, ...back, phase: 'error', error: failureToError(known, action.now) };
    }

    case 'CANCEL':
      if (!isInFlight(state) && !(state.phase === 'error' && state.error?.kind === 'timeout')) return state;
      return { ...state, ...back, requestToken: state.requestToken + 1, focus: { target: 'submit' } };

    case 'RETRY':
      if (state.phase !== 'error' || submittedSlots(state).length < MIN_SLOTS) return state;
      return {
        ...state,
        phase: 'processing',
        uploadProgress: 0,
        requestToken: state.requestToken + 1,
        processingStartedAt: action.now,
        error: null,
      };

    case 'RESET':
      return { ...initialCompareState, requestToken: state.requestToken + 1, focus: { target: 'headline' } };

    case 'REPLACE': {
      const slotId = state.submitted[action.index];
      const doc = state.result?.base.documents.find((d) => d.index === action.index);
      if (state.phase !== 'success' || slotId === undefined) return state;
      const error = doc?.error ? documentError(doc.error) : null;
      return {
        ...state,
        ...back,
        result: null,
        slots: state.slots.map((slot) => (slot.id === slotId ? { ...slot, file: null, error } : slot)),
        focus: { target: 'slot', slotId },
      };
    }

    case 'LANG_SWITCH_START':
      if (!state.result) return state;
      return { ...state, result: { ...state.result, switchingTo: action.lang } };

    case 'LANG_SWITCH_DONE':
      if (!state.result || state.result.switchingTo !== action.lang) return state;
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
      if (!state.result?.explanations[action.lang]) return state;
      return { ...state, result: { ...state.result, lang: action.lang, switchingTo: null } };

    case 'RESULT_EXPIRED':
      return {
        ...initialCompareState,
        requestToken: state.requestToken + 1,
        phase: 'error',
        error: { kind: 'expired', retryAfterSec: null, at: action.now },
      };

    case 'FOCUS_HANDLED':
      return state.focus === null ? state : { ...state, focus: null };
  }
}
