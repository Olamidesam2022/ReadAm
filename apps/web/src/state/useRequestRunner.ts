import { useEffect, useRef, type Dispatch } from 'react';
import { toApiError, type ApiFailure } from '../api/errors';
import type { UploadCallbacks } from '../api/transport';
import { scaled } from '../lib/devFlags';
import { getServerState } from '../lib/serverWake';

/** If the server was asleep when the request was sent, it gets this much longer to answer. */
export const COLD_START_GRACE_MS = 60_000;
/** An upload that makes no progress for this long is given up, so it can never hang forever. */
export const UPLOAD_STALL_MS = 120_000;

export type RequestAction<T> =
  | { type: 'UPLOAD_PROGRESS'; token: number; percent: number }
  | { type: 'UPLOAD_COMPLETE'; token: number; now: number }
  | { type: 'ANALYZE_SUCCESS'; token: number; data: T }
  | { type: 'ANALYZE_FAILED'; token: number; failure: ApiFailure; now: number };

interface RunnerState {
  phase: string;
  requestToken: number;
  processingStartedAt: number | null;
  uploadProgress: number;
}

/** Sends one request per token while uploading or processing, and aborts it on cancel, timeout or unmount. */
export function useRequestRunner<T>(
  state: RunnerState,
  dispatch: Dispatch<RequestAction<T>>,
  send: ((signal: AbortSignal, callbacks: UploadCallbacks) => Promise<T>) | null,
  timeoutMs: number,
): void {
  const controllerRef = useRef<AbortController | null>(null);
  const graceRef = useRef(0);
  const startedTokenRef = useRef(0);
  const sendRef = useRef(send);
  sendRef.current = send;

  const { phase, processingStartedAt, requestToken: token, uploadProgress } = state;
  const inFlight = phase === 'uploading' || phase === 'processing';
  const canSend = send !== null;

  useEffect(() => {
    const request = sendRef.current;
    if (!inFlight || !canSend || !request || startedTokenRef.current === token) return;
    startedTokenRef.current = token;
    graceRef.current = getServerState() === 'awake' ? 0 : COLD_START_GRACE_MS;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    request(controller.signal, {
      onUploadProgress: (percent) => dispatch({ type: 'UPLOAD_PROGRESS', token, percent }),
      onUploadComplete: () => dispatch({ type: 'UPLOAD_COMPLETE', token, now: Date.now() }),
    })
      .then((data) => dispatch({ type: 'ANALYZE_SUCCESS', token, data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const apiError = toApiError(err);
        const failure =
          apiError.failure.kind === 'server' && !navigator.onLine ? { kind: 'network' as const } : apiError.failure;
        dispatch({ type: 'ANALYZE_FAILED', token, failure, now: Date.now() });
      });
  }, [inFlight, canSend, token, dispatch]);

  useEffect(() => {
    if (!inFlight) {
      controllerRef.current?.abort();
      controllerRef.current = null;
    }
  }, [inFlight]);

  // Uploading: give up only when nothing has moved for a long time (each progress step restarts this).
  useEffect(() => {
    if (phase !== 'uploading') return undefined;
    const timer = window.setTimeout(() => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      dispatch({ type: 'ANALYZE_FAILED', token, failure: { kind: 'timeout' }, now: Date.now() });
    }, scaled(UPLOAD_STALL_MS + graceRef.current));
    return () => window.clearTimeout(timer);
  }, [phase, uploadProgress, token, dispatch]);

  useEffect(() => {
    if (phase !== 'processing' || processingStartedAt === null) return undefined;
    const remaining = Math.max(0, scaled(timeoutMs + graceRef.current) - (Date.now() - processingStartedAt));
    const timer = window.setTimeout(() => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      dispatch({ type: 'ANALYZE_FAILED', token, failure: { kind: 'timeout' }, now: Date.now() });
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [phase, processingStartedAt, token, dispatch, timeoutMs]);

  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );
}
