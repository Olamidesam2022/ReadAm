import { useRef, type Dispatch } from 'react';
import { getApi } from '../api';
import type { Lang } from '../api/schemas';
import type { FlowAction, FlowState } from './flow';
import { useRequestRunner } from './useRequestRunner';

export const TIMEOUT_MS = 60_000;

export function useAnalysisRunner(state: FlowState, dispatch: Dispatch<FlowAction>, lang: Lang): void {
  const langRef = useRef(lang);
  langRef.current = lang;
  const { file, docType } = state;

  useRequestRunner(
    state,
    dispatch,
    file && docType
      ? (signal, callbacks) =>
          getApi().then((api) =>
            api.analyze({ file: file.blob, fileName: file.uploadName, docType, lang: langRef.current }, signal, callbacks),
          )
      : null,
    TIMEOUT_MS,
  );
}
