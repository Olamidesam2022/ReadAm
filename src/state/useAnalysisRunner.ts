import { useEffect, useRef, type Dispatch } from 'react';
import { getApi } from '../api';
import { toApiError } from '../api/errors';
import type { Lang } from '../api/schemas';
import { scaled } from '../lib/devFlags';
import type { FlowAction, FlowState } from './flow';

export const TIMEOUT_MS = 60_000;

export function useAnalysisRunner(state: FlowState, dispatch: Dispatch<FlowAction>, lang: Lang): void {
  const controllerRef = useRef<AbortController | null>(null);
  const startedTokenRef = useRef(0);
  const langRef = useRef(lang);
  langRef.current = lang;

  const inFlight = state.phase === 'uploading' || state.phase === 'processing';
  const { requestToken: token, file, docType } = state;

  useEffect(() => {
    if (!inFlight || !file || !docType || startedTokenRef.current === token) return;
    startedTokenRef.current = token;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    getApi()
      .then((api) =>
        api.analyze(
          { file: file.blob, fileName: file.uploadName, docType, lang: langRef.current },
          controller.signal,
          {
            onUploadProgress: (percent) => dispatch({ type: 'UPLOAD_PROGRESS', token, percent }),
            onUploadComplete: () => dispatch({ type: 'UPLOAD_COMPLETE', token, now: Date.now() }),
          },
        ),
      )
      .then((data) => dispatch({ type: 'ANALYZE_SUCCESS', token, data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const apiError = toApiError(err);
        const failure =
          apiError.failure.kind === 'server' && !navigator.onLine ? { kind: 'network' as const } : apiError.failure;
        dispatch({ type: 'ANALYZE_FAILED', token, failure, now: Date.now() });
      });
  }, [inFlight, token, file, docType, dispatch]);

  useEffect(() => {
    if (!inFlight) {
      controllerRef.current?.abort();
      controllerRef.current = null;
    }
  }, [inFlight]);

  const { phase, processingStartedAt } = state;
  useEffect(() => {
    if (phase !== 'processing' || processingStartedAt === null) return undefined;
    const remaining = Math.max(0, scaled(TIMEOUT_MS) - (Date.now() - processingStartedAt));
    const timer = window.setTimeout(() => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      dispatch({ type: 'ANALYZE_FAILED', token, failure: { kind: 'timeout' }, now: Date.now() });
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [phase, processingStartedAt, token, dispatch]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );
}
