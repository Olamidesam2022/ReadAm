import { AlertTriangle, ChevronDown, FileUp, RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { CompareDocument, Flag, Severity } from '../api/schemas';
import { Button } from '../components/Button';
import { Checklist, checklistSpeech } from '../components/Checklist';
import { ComparisonCard, comparisonSpeech } from '../components/ComparisonCard';
import { FlagCard } from '../components/FlagCard';
import { MessagePanel } from '../components/MessagePanel';
import { Notice } from '../components/Notice';
import { RiskBanner, riskSpeech } from '../components/RiskBanner';
import { FlagCardSkeleton, SkeletonText } from '../components/Skeleton';
import { SummaryCard, summarySpeech } from '../components/SummaryCard';
import { Tabs } from '../components/Tabs';
import { useI18n } from '../lib/i18n';
import { flagTranslations, sortFlags, translateFlag } from '../lib/results';
import { describeCompareRisk } from '../lib/risk';
import { comparisonCardId, flagCardId, jumpToCard } from '../lib/scroll';
import { ListenButton } from '../speech/ListenButton';
import { SpeakableText } from '../speech/SpeakableText';
import { SpeechPlayer } from '../speech/SpeechPlayerLazy';
import { SpeechProvider } from '../speech/SpeechProvider';
import { documentError, type CompareResultState } from '../state/compareFlow';
import { slotErrorText } from './CompareUploadScreen';

interface CompareResultsScreenProps {
  result: CompareResultState;
  onReplace: (index: number) => void;
  onStartOver: () => void;
}

function DocumentPanel({
  doc,
  switching,
  onDraft,
  onReplace,
}: {
  doc: CompareDocument;
  switching: boolean;
  onDraft: (flag: Flag) => void;
  onReplace: () => void;
}) {
  const { t } = useI18n();
  if (doc.error || !doc.fields) {
    return (
      <div className="card space-y-4 p-4 sm:p-5">
        <Notice tone="error">{slotErrorText(doc.error ? documentError(doc.error) : 'failed', t)}</Notice>
        <Button icon={<FileUp aria-hidden="true" className="size-5" />} onClick={onReplace}>
          {t.compare.replace}
        </Button>
      </div>
    );
  }
  const flags = sortFlags(doc.flags);
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <SummaryCard docType={doc.docType} fields={doc.fields} title={t.compare.docDetails} switching={switching} />
      <section aria-label={t.flagsTitle}>
        {flags.length === 0 ? (
          <div className="card p-4 text-muted">{t.noFlags}</div>
        ) : (
          <ul className="space-y-3">
            {flags.map((flag) => (
              <li key={flag.id}>{switching ? <FlagCardSkeleton /> : <FlagCard flag={flag} onDraft={() => onDraft(flag)} />}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function CompareResultsScreen({ result, onReplace, onStartOver }: CompareResultsScreenProps) {
  const { t } = useI18n();
  const c = t.compare;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryId = useId();
  const comparisonsId = useId();
  const matchesId = useId();
  const documentsId = useId();
  const [matchesOpen, setMatchesOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [draft, setDraft] = useState<{ flag: Flag; doc: CompareDocument } | null>(null);
  const switching = result.switchingTo !== null;

  const view = useMemo(() => {
    const { base } = result;
    const explanation = result.explanations[result.lang];
    if (!explanation) return base;
    const flags = flagTranslations(explanation);
    const texts = new Map((explanation.comparisons ?? []).map((item) => [item.id, item]));
    return {
      ...base,
      summary: explanation.summary,
      checklist: explanation.checklist,
      documents: base.documents.map((doc) => ({ ...doc, flags: doc.flags.map((flag) => translateFlag(flag, flags)) })),
      comparisons: base.comparisons.map((item) => ({ ...item, ...texts.get(item.id) })),
    };
  }, [result]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const documents = useMemo(() => [...view.documents].sort((a, b) => a.index - b.index), [view.documents]);
  const columns = documents.map((doc) => ({ index: doc.index, name: `${doc.index + 1}. ${t.docTypes[doc.docType].title}` }));
  const mismatches = sortFlags(view.comparisons.filter((item) => item.status === 'mismatch'));
  const unverifiable = view.comparisons.filter((item) => item.status === 'unverifiable');
  const matches = view.comparisons.filter((item) => item.status === 'match');
  const failed = documents.filter((doc) => doc.error || !doc.fields);
  const open = [...mismatches, ...unverifiable];
  const place = documents.find((doc) => doc.fields?.property.value)?.fields?.property.value ?? null;
  const risk = useMemo(() => describeCompareRisk(documents, view.comparisons, t), [documents, view.comparisons, t]);

  /** Mismatches come first on the page, then each document's own flags, which may be behind another tab. */
  const onJump = (severity: Severity) => {
    const mismatch = mismatches.find((item) => item.severity === severity);
    if (mismatch) {
      jumpToCard(comparisonCardId(mismatch.id));
      return;
    }
    const tab = documents.findIndex((doc) => doc.flags.some((flag) => flag.severity === severity));
    const flag = documents[tab]?.flags.find((item) => item.severity === severity);
    if (!flag) return;
    flushSync(() => setActiveTab(tab));
    jumpToCard(flagCardId(flag.id));
  };

  return (
    <SpeechProvider resetKey={`${result.lang}-${result.switchingTo}`}>
      <div className="mx-auto w-full max-w-results px-4 pb-10 pt-6 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold sm:text-2xl">
            {c.resultsTitle}
          </h1>
          <ListenButton
            main
            variant="secondary"
            sourceId="everything"
            label={t.speech.listenAll}
            disabled={switching}
            blocks={[...riskSpeech(risk), ...summarySpeech(view.summary), ...mismatches.flatMap(comparisonSpeech), ...checklistSpeech(view.checklist)]}
          />
        </div>
        {switching ? (
          <p role="status" className="sr-only">
            {t.loadingExplanation}
          </p>
        ) : null}

        <div className="mt-4 space-y-3">
          <RiskBanner compare risk={risk} switching={switching} onJump={onJump} />
          {failed.length > 0 ? (
            <Notice tone="warning">{c.partialBanner(failed.map((doc) => `${doc.index + 1}. ${t.docTypes[doc.docType].title}`).join(', '))}</Notice>
          ) : null}
        </div>

        <section aria-labelledby={summaryId} aria-busy={switching || undefined} className="card mt-6 p-4 sm:p-5">
          <div className="flex min-h-touch items-center justify-between gap-2">
            <h2 id={summaryId} className="text-lg font-semibold">
              {c.summaryTitle}
            </h2>
            <ListenButton sourceId="summary" title={c.summaryTitle} blocks={summarySpeech(view.summary)} disabled={switching} className="-mr-2 !px-2" />
          </div>
          <div className="mt-1">{switching ? <SkeletonText lines={2} /> : <p><SpeakableText id="summary" text={view.summary} /></p>}</div>
        </section>

        {open.length > 0 ? (
          <section aria-labelledby={comparisonsId} aria-busy={switching || undefined} className="mt-10">
            <h2 id={comparisonsId} className="text-xl font-semibold">
              {c.comparisonsTitle}
            </h2>
            <ul className="mt-3 space-y-3">
              {open.map((item) => (
                <li key={item.id}>{switching ? <FlagCardSkeleton /> : <ComparisonCard comparison={item} documents={columns} />}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {matches.length > 0 ? (
          <section className="mt-6">
            <h2>
              <button
                type="button"
                aria-expanded={matchesOpen}
                aria-controls={matchesId}
                onClick={() => setMatchesOpen((value) => !value)}
                className="card flex min-h-touch w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-sand active:bg-line focus-ring"
              >
                <span className="font-semibold">
                  {c.matchesTitle}
                  <span className="block text-sm font-normal text-muted">{c.matchesCount(matches.length)}</span>
                </span>
                <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-primary transition-transform ${matchesOpen ? 'rotate-180' : ''}`} />
              </button>
            </h2>
            <ul id={matchesId} hidden={!matchesOpen} className="mt-3 space-y-3">
              {matchesOpen
                ? matches.map((item) => (
                    <li key={item.id}>{switching ? <FlagCardSkeleton /> : <ComparisonCard comparison={item} documents={columns} />}</li>
                  ))
                : null}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby={documentsId} className="mt-10">
          <h2 id={documentsId} className="mb-3 text-xl font-semibold">
            {c.documentsTitle}
          </h2>
          <Tabs
            label={c.tabsLabel}
            active={activeTab}
            onActiveChange={setActiveTab}
            tabs={documents.map((doc) => ({
              id: String(doc.index),
              label: (
                <span className="flex items-center gap-2">
                  {doc.error ? <AlertTriangle aria-hidden="true" className="size-4 shrink-0" /> : null}
                  <span>
                    {doc.index + 1}. {t.docTypes[doc.docType].title}
                    {doc.error ? <span className="sr-only"> ({c.tabProblem})</span> : null}
                  </span>
                </span>
              ),
              content: (
                <DocumentPanel
                  doc={doc}
                  switching={switching}
                  onDraft={(flag) => setDraft({ flag, doc })}
                  onReplace={() => onReplace(doc.index)}
                />
              ),
            }))}
          />
        </section>

        <div className="mt-10">
          <Checklist items={view.checklist} location={place} />
        </div>

        <div className="mt-10 border-t border-line pt-6">
          <Button icon={<RotateCcw aria-hidden="true" className="size-5" />} onClick={onStartOver}>
            {c.again}
          </Button>
        </div>
      </div>

      <MessagePanel
        open={draft !== null}
        onClose={() => setDraft(null)}
        requestId={view.requestId}
        docType={draft?.doc.docType ?? 'sale'}
        flags={draft ? [draft.flag] : []}
        lang={result.lang}
        onStartOver={onStartOver}
      />
      <SpeechPlayer />
    </SpeechProvider>
  );
}
