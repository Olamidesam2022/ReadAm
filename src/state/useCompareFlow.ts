import { useCallback, useEffect, useReducer, useRef, type Dispatch } from 'react';
import { getApi } from '../api';
import type { Lang } from '../api/schemas';
import { prepareFile } from '../lib/files';
import {
  compareReducer,
  initialCompareState,
  MAX_FILE_BYTES,
  MIN_SLOTS,
  submittedSlots,
  type CompareAction,
  type CompareState,
} from './compareFlow';
import { useRequestRunner } from './useRequestRunner';

/** Longer than for one document, because up to four have to be read. */
const COMPARE_TIMEOUT_MS = 120_000;

export interface CompareFlow {
  state: CompareState;
  dispatch: Dispatch<CompareAction>;
  onFile: (slotId: number, file: File) => void;
}

export function useCompareFlow(lang: Lang): CompareFlow {
  const [state, dispatch] = useReducer(compareReducer, initialCompareState);
  const langRef = useRef(lang);
  langRef.current = lang;

  const documents = submittedSlots(state).map(({ file, docType }) => ({ file: file.blob, fileName: file.uploadName, docType }));
  useRequestRunner(
    state,
    dispatch,
    documents.length >= MIN_SLOTS
      ? (signal, callbacks) => getApi().then((api) => api.compare({ documents, lang: langRef.current }, signal, callbacks))
      : null,
    COMPARE_TIMEOUT_MS,
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const intake = useRef(new Map<number, number>());

  const onFile = useCallback(async (slotId: number, file: File) => {
    const id = (intake.current.get(slotId) ?? 0) + 1;
    intake.current.set(slotId, id);
    dispatch({ type: 'SLOT_PREPARING', slotId });
    let result;
    try {
      result = await prepareFile(file, MAX_FILE_BYTES);
    } catch {
      result = { ok: false as const, code: 'corrupt' as const };
    }
    const { phase, slots } = stateRef.current;
    const stale = intake.current.get(slotId) !== id || phase !== 'idle' || !slots.some((slot) => slot.id === slotId);
    if (stale) {
      if (result.ok && result.file.previewUrl) URL.revokeObjectURL(result.file.previewUrl);
      return;
    }
    dispatch(
      result.ok ? { type: 'SLOT_ACCEPTED', slotId, file: result.file } : { type: 'SLOT_REJECTED', slotId, code: result.code },
    );
  }, []);

  // Release each thumbnail once its file is no longer in any slot.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const inUse = new Set(state.slots.flatMap((slot) => slot.file?.previewUrl ?? []));
    for (const url of previews.current) if (!inUse.has(url)) URL.revokeObjectURL(url);
    previews.current = inUse;
  }, [state.slots]);

  return { state, dispatch, onFile: useCallback((slotId, file) => void onFile(slotId, file), [onFile]) };
}
