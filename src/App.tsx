import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Lang } from './api/schemas';
import { DisclaimerBar } from './components/DisclaimerBar';
import { Header } from './components/Header';
import { HowItWorksModal } from './components/HowItWorksModal';
import { OfflineBanner } from './components/OfflineBanner';
import { PLAYER_SLOT_ID } from './components/playerSlot';
import { SegmentedControl } from './components/SegmentedControl';
import { SiteFooter } from './components/SiteFooter';
import { FlagCardSkeleton, SkeletonText } from './components/Skeleton';
import { useToast } from './components/Toast';
import { devFlags } from './lib/devFlags';
import { prepareFile } from './lib/files';
import { htmlLang, I18nContext, STRINGS } from './lib/i18n';
import { hasSeenIntro, loadLang, markIntroSeen, saveLang } from './lib/preferences';
import { CHECK_HREF, getRoute, HOME_HREF } from './lib/routes';
import { useOnline } from './lib/useOnline';
import { isStandalone } from './pwa/install';
import { useAppUpdate } from './pwa/useAppUpdate';
import { CompareProcessingScreen } from './screens/CompareProcessingScreen';
import { CompareUploadScreen } from './screens/CompareUploadScreen';
import { ErrorScreen } from './screens/ErrorScreen';
import { LandingScreen } from './screens/LandingScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { ProcessingScreen } from './screens/ProcessingScreen';
import { UploadScreen } from './screens/UploadScreen';
import { submittedSlots } from './state/compareFlow';
import { flowReducer, initialFlowState } from './state/flow';
import { useAnalysisRunner } from './state/useAnalysisRunner';
import { useCompareFlow } from './state/useCompareFlow';
import { useResultLanguage } from './state/useResultLanguage';

const loadResults = () => import('./screens/ResultsScreen');
const ResultsScreen = lazy(loadResults);
const loadCompareResults = () => import('./screens/CompareResultsScreen');
const CompareResultsScreen = lazy(loadCompareResults);
const RegistryGuideScreen = lazy(() => import('./screens/RegistryGuideScreen'));

type Mode = 'single' | 'compare';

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
  const [mode, setMode] = useState<Mode>('single');
  const route = useMemo(getRoute, []);
  const appRoute = route.name === 'check';
  const [helpOpen, setHelpOpen] = useState(() => appRoute && (devFlags.forceIntro || !hasSeenIntro()));
  const online = useOnline();
  const toast = useToast();

  const i18n = useMemo(() => ({ lang: uiLang, t: STRINGS[uiLang] }), [uiLang]);
  const t = i18n.t;

  useEffect(() => {
    document.documentElement.lang = htmlLang(uiLang);
  }, [uiLang]);

  useAnalysisRunner(state, dispatch, uiLang);
  const compare = useCompareFlow(uiLang);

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
  const comparePhase = compare.state.phase;
  useEffect(() => {
    if (comparePhase === 'uploading' || comparePhase === 'processing') void loadCompareResults();
  }, [comparePhase]);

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

  const result = state.result;
  const compareResult = compare.state.result;
  const switchResultLanguage = useResultLanguage(result, dispatch, uiLang, setUiLang);
  const switchCompareLanguage = useResultLanguage(compareResult, compare.dispatch, uiLang, setUiLang);

  const onLangChange = useCallback(
    (next: Lang) => {
      if (result) {
        switchResultLanguage(next);
      } else if (compareResult) {
        switchCompareLanguage(next);
      } else {
        setUiLang(next);
        saveLang(next);
      }
    },
    [result, compareResult, switchResultLanguage, switchCompareLanguage],
  );

  const onCancel = useCallback(() => {
    dispatch({ type: 'CANCEL' });
    toast.show('info', t.cancelledToast);
  }, [toast, t]);

  const onCancelCompare = () => {
    compare.dispatch({ type: 'CANCEL' });
    toast.show('info', t.compare.cancelledToast);
  };

  // Each mode has its own screen, so the switch is drawn again. Keep focus on it for keyboard users.
  const shownMode = useRef(mode);
  useEffect(() => {
    if (shownMode.current === mode) return;
    shownMode.current = mode;
    document.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.focus();
  }, [mode]);

  const hasWork =
    state.phase !== 'idle' || state.file !== null || comparePhase !== 'idle' || compare.state.slots.some((slot) => slot.file !== null);
  const inFlight = (phase: string) => phase === 'uploading' || phase === 'processing';
  useAppUpdate({ t, onLanding: route.name === 'landing', busy: inFlight(state.phase) || inFlight(comparePhase), hasWork });
  // An installed app has no back button. Leaving while there is work would lose it, so only link home when there is none.
  const showHomeLink = route.name === 'notFound' || route.name === 'guide' || (appRoute && !hasWork && isStandalone());

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    markIntroSeen();
  }, []);

  const modeSwitch = (
    <SegmentedControl<Mode>
      legend={t.compare.modeLegend}
      name="mode"
      options={[
        { value: 'single', label: t.compare.modes.single },
        { value: 'compare', label: t.compare.modes.compare },
      ]}
      value={mode}
      onChange={setMode}
      disabled={state.phase === 'uploading' || comparePhase === 'uploading'}
    />
  );

  const singleScreen = () => {
    if (state.phase === 'processing' && state.file) {
      return (
        <ProcessingScreen
          key={state.requestToken}
          file={state.file}
          startedAt={state.processingStartedAt ?? Date.now()}
          onCancelConfirmed={onCancel}
        />
      );
    }
    if (state.phase === 'success' && result) {
      return (
        <Suspense fallback={<ResultsFallback />}>
          <ResultsScreen key={result.base.requestId} result={result} onAnalyseAnother={() => dispatch({ type: 'RESET' })} />
        </Suspense>
      );
    }
    if (state.phase === 'error' && state.error) {
      return (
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
    }
    return (
      <UploadScreen state={state} dispatch={dispatch} online={online} onFile={handleFile} onCancel={onCancel} modeSwitch={modeSwitch} />
    );
  };

  const compareScreen = () => {
    const { state: c, dispatch: send } = compare;
    const reset = () => send({ type: 'RESET' });
    if (c.phase === 'processing') {
      return (
        <CompareProcessingScreen
          key={c.requestToken}
          slots={submittedSlots(c)}
          startedAt={c.processingStartedAt ?? Date.now()}
          onCancelConfirmed={onCancelCompare}
        />
      );
    }
    if (c.phase === 'success' && compareResult) {
      return (
        <Suspense fallback={<ResultsFallback />}>
          <CompareResultsScreen
            key={compareResult.base.requestId}
            result={compareResult}
            onReplace={(index) => send({ type: 'REPLACE', index })}
            onStartOver={reset}
          />
        </Suspense>
      );
    }
    if (c.phase === 'error' && c.error) {
      return (
        <ErrorScreen
          error={c.error}
          docType={null}
          online={online}
          bodies={{
            network: t.compare.networkBody,
            server: t.compare.serverBody,
            timeout: t.compare.timeoutBody,
            expired: t.compare.expiredBody,
          }}
          onRetry={() => send({ type: 'RETRY', now: Date.now() })}
          onCancel={() => send({ type: 'CANCEL' })}
          onChangeDocType={reset}
          onChangeFile={reset}
          onRetakeFile={reset}
          onStartOver={reset}
        />
      );
    }
    return <CompareUploadScreen flow={compare} online={online} modeSwitch={modeSwitch} onCancel={onCancelCompare} />;
  };

  let screen;
  if (route.name === 'landing') {
    screen = <LandingScreen checkHref={CHECK_HREF} />;
  } else if (route.name === 'notFound') {
    screen = <NotFoundScreen homeHref={HOME_HREF} />;
  } else if (route.name === 'guide') {
    screen = (
      <Suspense fallback={<ResultsFallback />}>
        <RegistryGuideScreen state={route.state} checkHref={CHECK_HREF} />
      </Suspense>
    );
  } else {
    screen = mode === 'compare' ? compareScreen() : singleScreen();
  }

  const current = result ?? compareResult;

  return (
    <I18nContext.Provider value={i18n}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded bg-primary px-4 py-3 font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-[max(1rem,env(safe-area-inset-top))]"
        >
          {t.skipToContent}
        </a>
        <Header
          onLangChange={onLangChange}
          pendingLang={current?.switchingTo ?? null}
          onShowHelp={appRoute ? () => setHelpOpen(true) : undefined}
          homeHref={showHomeLink ? HOME_HREF : undefined}
          ctaHref={route.name === 'landing' || route.name === 'guide' ? CHECK_HREF : undefined}
        />
        {!online && appRoute ? <OfflineBanner /> : null}
        <main id="main" className="flex-1">
          {screen}
        </main>
        {/* The landing page has its own footer. */}
        {route.name === 'landing' ? null : <SiteFooter newTab={appRoute} />}
        <div className="sticky bottom-0 z-20">
          <div id={PLAYER_SLOT_ID} />
          <DisclaimerBar detail={current && current.lang === current.base.lang ? current.base.disclaimer : null} />
        </div>
      </div>
      {appRoute ? <HowItWorksModal open={helpOpen} onClose={closeHelp} /> : null}
    </I18nContext.Provider>
  );
}
