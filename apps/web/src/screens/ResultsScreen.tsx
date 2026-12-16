import { Copy, FileDown, MessageSquareText, RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Flag, Severity } from '../api/schemas';
import { Button } from '../components/Button';
import { Checklist, checklistSpeech } from '../components/Checklist';
import { flagSpeech } from '../components/FlagCard';
import { FlagList, type FlagListHandle } from '../components/FlagList';
import { KeyDatesCard } from '../components/KeyDatesCard';
import { LawyerSummaryDialog } from '../components/LawyerSummaryDialog';
import { MessagePanel } from '../components/MessagePanel';
import { NoMajorProblemsBanner, noMajorProblemsSpeech } from '../components/NoMajorProblemsBanner';
import { QualityNotice } from '../components/QualityNotice';
import { RiskBanner, riskSpeech } from '../components/RiskBanner';
import { SummaryCard, summarySpeech, WhatWeReadCard } from '../components/SummaryCard';
import { useToast } from '../components/Toast';
import { copyText } from '../lib/clipboard';
import { buildSummaryText } from '../lib/copySummary';
import { placeOf } from '../lib/fields';
import { useI18n } from '../lib/i18n';
import { applyExplanation, sortFlags } from '../lib/results';
import { describeRisk, hasNoMajorProblems } from '../lib/risk';
import { ListenButton } from '../speech/ListenButton';
import { SpeechPlayer } from '../speech/SpeechPlayerLazy';
import { SpeechProvider } from '../speech/SpeechProvider';
import type { ResultState } from '../state/flow';

interface ResultsScreenProps {
  result: ResultState;
  onAnalyseAnother: () => void;
  /** A clearer photo or file, chosen from the "Photo hard to read" notice. */
  onRetake: (files: File[]) => void;
}

export function ResultsScreen({ result, onAnalyseAnother, onRetake }: ResultsScreenProps) {
  const { t } = useI18n();
  const toast = useToast();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const flagListRef = useRef<FlagListHandle>(null);
  const flagsHeadingId = useId();
  const switching = result.switchingTo !== null;
  const [draftFlags, setDraftFlags] = useState<readonly Flag[] | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);

  const view = useMemo(() => applyExplanation(result.base, result.explanations[result.lang]), [result]);
  const flags = useMemo(() => sortFlags(view.flags), [view.flags]);
  const highFlags = useMemo(() => flags.filter((flag) => flag.severity === 'high'), [flags]);
  const toCheck = flags.length - highFlags.length;
  const risk = useMemo(() => describeRisk(view, t), [view, t]);
  // Decided only from the severities of the API's flags (and never for a document we could not fully read).
  const noMajorProblems = hasNoMajorProblems(flags, risk.level);
  const location = placeOf(view);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const onCopy = async () => {
    const ok = await copyText(buildSummaryText(view, t));
    if (ok) toast.show('success', t.copied);
    else toast.show('error', t.copyFailed);
  };

  const onJump = (severity: Severity) => {
    const first = flags.find((flag) => flag.severity === severity);
    if (first) flagListRef.current?.jumpTo(first.id);
  };

  return (
    <SpeechProvider resetKey={`${result.lang}-${result.switchingTo}`}>
      <div className="mx-auto w-full max-w-results px-4 pb-10 pt-6 text-md sm:pt-10">
        <p className="text-sm font-medium text-muted">{t.docTypes[view.docType].title}</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 ref={headingRef} tabIndex={-1} className="text-lg font-semibold sm:text-xl">
            {t.resultsTitle}
          </h1>
          <ListenButton
            main
            variant="secondary"
            sourceId="everything"
            label={t.speech.listenAll}
            disabled={switching}
            blocks={
              noMajorProblems
                ? [...noMajorProblemsSpeech(t.noMajorProblems.title, t.noMajorProblems.body), ...checklistSpeech(view.checklist), ...summarySpeech(view.summary)]
                : [...riskSpeech(risk), ...summarySpeech(view.summary), ...highFlags.flatMap(flagSpeech), ...checklistSpeech(view.checklist)]
            }
          />
        </div>
        {switching ? (
          <p role="status" className="sr-only">
            {t.loadingExplanation}
          </p>
        ) : null}

        <div className="mt-4 space-y-4">
          {view.readQuality !== 'good' ? <QualityNotice onRetake={onRetake} /> : null}
          {noMajorProblems ? (
            <>
              {/* The positive state takes the place of the risk banner, and its checklist moves up from below. */}
              <NoMajorProblemsBanner remaining={flags.length} onJump={() => flags[0] && flagListRef.current?.jumpTo(flags[0].id)} />
              <Checklist items={view.checklist} location={location} title={t.noMajorProblems.checklistTitle} />
              <SummaryCard summary={view.summary} title={t.summaryTitle} switching={switching} />
            </>
          ) : (
            <>
              <SummaryCard summary={view.summary} title={t.summaryTitle} switching={switching} />
              <RiskBanner risk={risk} switching={switching} onJump={onJump} />
            </>
          )}
        </div>

        {/* Phones read top to bottom: flags, what we read, dates, checklist. Wide screens put "What we read" beside them. */}
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
          <section
            aria-labelledby={flagsHeadingId}
            aria-busy={switching || undefined}
            className="min-w-0 lg:col-start-2 lg:row-start-1"
          >
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={flagsHeadingId} className="text-lg font-semibold">
                  {t.flagsTitle}
                </h2>
                <p className="text-sm font-medium text-muted">{t.flagsCount(flags.length)}</p>
              </div>
              <p className="mt-1 font-semibold">{t.flagList.tally(highFlags.length, toCheck)}</p>
              {highFlags.length > 0 ? (
                <Button
                  variant="secondary"
                  className="mt-3"
                  disabled={switching}
                  icon={<MessageSquareText aria-hidden="true" className="size-5 shrink-0" />}
                  onClick={() => setDraftFlags(highFlags)}
                >
                  {t.message.draftAllHigh}
                </Button>
              ) : null}
              <FlagList ref={flagListRef} flags={flags} switching={switching} onDraft={(flag) => setDraftFlags([flag])} />
            </div>
          </section>

          <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <WhatWeReadCard typed={view} switching={switching} className="lg:sticky lg:top-6" />
          </div>

          <div className="min-w-0 space-y-10 lg:col-start-2 lg:row-start-2">
            {/* The API leaves keyDates out when it did not look for dates; an empty list means it looked and found none. */}
            {view.keyDates ? <KeyDatesCard items={view.keyDates} switching={switching} /> : null}
            {noMajorProblems ? null : <Checklist items={view.checklist} location={location} />}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:flex-wrap">
          <Button variant="secondary" icon={<Copy aria-hidden="true" className="size-5" />} onClick={onCopy} disabled={switching}>
            {t.copySummary}
          </Button>
          <Button variant="secondary" icon={<FileDown aria-hidden="true" className="size-5" />} onClick={() => setPdfOpen(true)} disabled={switching}>
            {t.pdf.button}
          </Button>
          <Button icon={<RotateCcw aria-hidden="true" className="size-5" />} onClick={onAnalyseAnother}>
            {t.analyseAnother}
          </Button>
        </div>
      </div>

      <MessagePanel
        open={draftFlags !== null}
        onClose={() => setDraftFlags(null)}
        requestId={view.requestId}
        docType={view.docType}
        flags={draftFlags ?? []}
        lang={result.lang}
        onStartOver={onAnalyseAnother}
      />
      <LawyerSummaryDialog open={pdfOpen} onClose={() => setPdfOpen(false)} view={view} />
      <SpeechPlayer />
    </SpeechProvider>
  );
}

export default ResultsScreen;
