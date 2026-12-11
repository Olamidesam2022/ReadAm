import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getApi } from './api';
import { toApiError } from './api/errors';
import type { Lang } from './api/schemas';
import { DisclaimerBar } from './components/DisclaimerBar';
import { Header } from './components/Header';
import { HowItWorksModal } from './components/HowItWorksModal';
import { OfflineBanner } from './components/OfflineBanner';
import { FlagCardSkeleton, SkeletonText } from './components/Skeleton';
import { useToast } from './components/Toast';
import { devFlags } from './lib/devFlags';
import { prepareFile } from './lib/files';
import { htmlLang, I18nContext, STRINGS } from './lib/i18n';
import { hasSeenIntro, loadLang, markIntroSeen, saveLang } from './lib/preferences';
import { useOnline } from './lib/useOnline';
import { ErrorScreen } from './screens/ErrorScreen';
import { LandingScreen } from './screens/LandingScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { ProcessingScreen } from './screens/ProcessingScreen';
import { UploadScreen } from './screens/UploadScreen';
import { flowReducer, initialFlowState } from './state/flow';
import { useAnalysisRunner } from './state/useAnalysisRunner';

const loadResults = () => import('./screens/ResultsScreen');
const ResultsScreen = lazy(loadResults);

const BASE = import.meta.env.BASE_URL;
const CHECK_HREF = `${BASE}check`;

type Route = 'landing' | 'check' | 'notFound';

function getRoute(): Route {
  const path = window.location.pathname.replace(/\/index\.html$/, '/');
  if (path === BASE || `${path}/` === BASE) return 'landing';
  if (path === CHECK_HREF || path === `${CHECK_HREF}/`) return 'check';
  return 'notFound';
}

function ResultsFallback() {
  return (
    <div className="mx-auto w-full max-w-results space-y-4 px-4 pt-10" aria-hidden="true">
      <div className="card p-5">
        <SkeletonText lines={4} />
      </div>
      <FlagCardSkeleton />
      <FlagCardSkeleton />
    </div>
  );
}

export function App() {
  const [uiLang, setUiLang] = useState<Lang>(loadLang);
  const [state, dispatch] = useReducer(flowReducer, initialFlowState);
  const route = useMemo(getRoute, []);
  const appRoute = route === 'check';
  const [helpOpen, setHelpOpen] = useState(() => appRoute && (devFlags.forceIntro || !hasSeenIntro()));
  const online = useOnline();
  const toast = useToast();

  const i18n = useMemo(() => ({ lang: uiLang, t: STRINGS[uiLang] }), [uiLang]);
  const t = i18n.t;

  useEffect(() => {
    document.documentElement.lang = htmlLang(uiLang);
  }, [uiLang]);

  useAnalysisRunner(state, dispatch, uiLang);

  const previewUrl = state.file?.previewUrl ?? null;
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  useEffect(() => {
    if (state.phase === 'uploading' || state.phase === 'processing') void loadResults();
  }, [state.phase]);

  const phaseRef = useRef(state.phase);
  phaseRef.current = state.phase;
  const intakeRef = useRef(0);

  const handleFile = useCallback(async (file: File) => {
    const id = ++intakeRef.current;
    dispatch({ type: 'FILE_PREPARING' });
    let result;
    try {
      result = await prepareFile(file);
    } catch {
      result = { ok: false as const, code: 'corrupt' as const };
    }
    const stale = id !== intakeRef.current || (phaseRef.current !== 'idle' && phaseRef.current !== 'ready');
    if (stale) {
      if (result.ok && result.file.previewUrl) URL.revokeObjectURL(result.file.previewUrl);
      return;
    }
    dispatch(result.ok ? { type: 'FILE_ACCEPTED', file: result.file } : { type: 'FILE_REJECTED', code: result.code });
  }, []);

  const explainRef = useRef<AbortController | null>(null);
  const result = state.result;

  const switchResultLanguage = useCallback(
    async (next: Lang) => {
      if (!result) return;
      if (result.explanations[next]) {
        dispatch({ type: 'LANG_SHOW_CACHED', lang: next });
        setUiLang(next);
        saveLang(next);
        return;
      }
      explainRef.current?.abort();
      const controller = new AbortController();
      explainRef.current = controller;
      dispatch({ type: 'LANG_SWITCH_START', lang: next });
      try {
        const api = await getApi();
        const explanation = await api.explain({ requestId: result.base.requestId, lang: next }, controller.signal);
        dispatch({ type: 'LANG_SWITCH_DONE', lang: next, explanation });
        setUiLang(next);
        saveLang(next);
      } catch (err) {
        if (controller.signal.aborted) return;
        const { failure } = toApiError(err);
        if (failure.kind === 'expired') {
          dispatch({ type: 'RESULT_EXPIRED', now: Date.now() });
          setUiLang(next);
          return;
        }
        dispatch({ type: 'LANG_SWITCH_FAILED' });
        setUiLang(result.lang);
        toast.show('error', STRINGS[result.lang].langSwitchFailed);
      }
    },
    [result, toast],
  );

  const onLangChange = useCallback(
    (next: Lang) => {
      if (state.phase === 'success' && result) {
        void switchResultLanguage(next);
      } else {
        setUiLang(next);
        saveLang(next);
      }
    },
    [state.phase, result, switchResultLanguage],
  );

  useEffect(() => {
    if (state.phase === 'success' && result && result.lang !== uiLang && result.switchingTo === null) {
      void switchResultLanguage(uiLang);
    }
    // Only when a new result arrives.
  }, [result?.base.requestId]);

  useEffect(() => {
    if (state.phase !== 'success') explainRef.current?.abort();
  }, [state.phase]);
  useEffect(() => () => explainRef.current?.abort(), []);

  const onCancel = useCallback(() => {
    dispatch({ type: 'CANCEL' });
    toast.show('info', t.cancelledToast);
  }, [toast, t]);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    markIntroSeen();
  }, []);

  let screen;
  if (route === 'landing') {
    screen = <LandingScreen checkHref={CHECK_HREF} />;
  } else if (route === 'notFound') {
    screen = <NotFoundScreen homeHref={BASE} />;
  } else if (state.phase === 'processing' && state.file) {
    screen = (
      <ProcessingScreen
        key={state.requestToken}
        file={state.file}
        startedAt={state.processingStartedAt ?? Date.now()}
        onCancelConfirmed={onCancel}
      />
    );
  } else if (state.phase === 'success' && result) {
    screen = (
      <Suspense fallback={<ResultsFallback />}>
        <ResultsScreen key={result.base.requestId} result={result} onAnalyseAnother={() => dispatch({ type: 'RESET' })} />
      </Suspense>
    );
  } else if (state.phase === 'error' && state.error) {
    screen = (
      <ErrorScreen
        error={state.error}
        docType={state.docType}
        online={online}
        onRetry={() => dispatch({ type: 'RETRY', now: Date.now() })}
        onCancel={() => dispatch({ type: 'CANCEL' })}
        onChangeDocType={() => dispatch({ type: 'CHANGE_DOC_TYPE' })}
        onChangeFile={() => dispatch({ type: 'CHANGE_FILE' })}
        onRetakeFile={(file) => {
          dispatch({ type: 'CHANGE_FILE' });
          void handleFile(file);
        }}
        onStartOver={() => dispatch({ type: 'RESET' })}
      />
    );
  } else {
    screen = <UploadScreen state={state} dispatch={dispatch} online={online} onFile={handleFile} onCancel={onCancel} />;
  }

  return (
    <I18nContext.Provider value={i18n}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded bg-primary px-4 py-3 font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          {t.skipToContent}
        </a>
        <Header
          onLangChange={onLangChange}
          pendingLang={result?.switchingTo ?? null}
          onShowHelp={appRoute ? () => setHelpOpen(true) : undefined}
          homeHref={route === 'notFound' ? BASE : undefined}
          ctaHref={route === 'landing' ? CHECK_HREF : undefined}
        />
        {!online && appRoute ? <OfflineBanner /> : null}
        <main id="main" className="flex-1">
          {screen}
        </main>
        <DisclaimerBar detail={state.phase === 'success' && result && result.lang === result.base.lang ? result.base.disclaimer : null} />
      </div>
      {appRoute ? <HowItWorksModal open={helpOpen} onClose={closeHelp} /> : null}
    </I18nContext.Provider>
  );
}
