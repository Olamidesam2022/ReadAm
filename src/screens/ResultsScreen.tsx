import { AlertTriangle, Copy, RotateCcw, SearchX } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { AnalyzeResponse, ChecklistItem } from '../api/schemas';
import { Button } from '../components/Button';
import { FlagCard } from '../components/FlagCard';
import { Notice } from '../components/Notice';
import { FlagCardSkeleton, SkeletonText } from '../components/Skeleton';
import { useToast } from '../components/Toast';
import { copyText } from '../lib/clipboard';
import { buildSummaryText, fieldLabel, signaturesText } from '../lib/copySummary';
import { useI18n } from '../lib/i18n';
import { applyExplanation, countMissingFields, PARTIAL_THRESHOLD, sortFlags, summaryFieldKeys } from '../lib/results';
import type { ResultState } from '../state/flow';

const LOW_CONFIDENCE = 0.6;

function SummaryCard({ view, switching }: { view: AnalyzeResponse; switching: boolean }) {
  const { t } = useI18n();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} aria-busy={switching || undefined} className="card p-4 sm:p-5 lg:sticky lg:top-6">
      <h2 id={headingId} className="text-lg font-semibold">
        {t.summaryTitle}
      </h2>
      <div className="mt-2 text-base">{switching ? <SkeletonText lines={4} /> : <p>{view.summary}</p>}</div>

      <dl className="mt-4 divide-y divide-line border-t border-line">
        {summaryFieldKeys(view.docType).map((key) => {
          const field = view.fields[key];
          return (
            <div key={key} className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-sm font-medium text-muted">{fieldLabel(key, view.docType, t)}</dt>
              <dd className="min-w-0 break-words">
                {field.value === null ? (
                  <span className="inline-flex items-center gap-2 text-muted">
                    <SearchX aria-hidden="true" className="size-4 shrink-0" />
                    {t.notFoundInDocument}
                  </span>
                ) : (
                  <>
                    <span>{field.value}</span>
                    {field.confidence < LOW_CONFIDENCE ? (
                      <span className="mt-1 flex items-center gap-1.5 text-sm font-medium text-medium-fg">
                        <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                        {t.lowConfidence}
                      </span>
                    ) : null}
                  </>
                )}
              </dd>
            </div>
          );
        })}
        <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-sm font-medium text-muted">{t.fieldLabels.signatures}</dt>
          <dd className="min-w-0 break-words">{signaturesText(view, t)}</dd>
        </div>
      </dl>
    </section>
  );
}

function Checklist({ items }: { items: ChecklistItem[] }) {
  const { t } = useI18n();
  const headingId = useId();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  const done = items.filter((item) => ticked.has(item.id)).length;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-xl font-semibold">
          {t.checklistTitle}
        </h2>
        {items.length > 0 ? (
          <p className="text-sm font-medium text-muted" aria-live="polite">
            {t.checklistProgress(done, items.length)}
          </p>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className="card mt-3 p-4 text-muted">{t.noChecklist}</div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">{t.checklistIntro}</p>
          <ul className="card mt-3 divide-y divide-line">
            {items.map((item) => {
              const checked = ticked.has(item.id);
              return (
                <li key={item.id}>
                  <label className="flex min-h-touch cursor-pointer items-start gap-3 px-4 py-3 hover:bg-sand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setTicked((previous) => {
                          const next = new Set(previous);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        })
                      }
                      className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary focus:outline-none"
                    />
                    <span className={checked ? 'text-muted line-through decoration-1' : 'text-ink'}>{item.text}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

interface ResultsScreenProps {
  result: ResultState;
  onAnalyseAnother: () => void;
}

export function ResultsScreen({ result, onAnalyseAnother }: ResultsScreenProps) {
  const { t } = useI18n();
  const toast = useToast();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const flagsHeadingId = useId();
  const switching = result.switchingTo !== null;

  const view = useMemo(() => applyExplanation(result.base, result.explanations[result.lang]), [result]);
  const flags = useMemo(() => sortFlags(view.flags), [view.flags]);
  const partial = countMissingFields(view.fields, view.docType) > PARTIAL_THRESHOLD;
  const noHighFlags = !flags.some((flag) => flag.severity === 'high');

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const onCopy = async () => {
    const ok = await copyText(buildSummaryText(view, t));
    if (ok) toast.show('success', t.copied);
    else toast.show('error', t.copyFailed);
  };

  return (
    <div className="mx-auto w-full max-w-results px-4 pb-10 pt-6 sm:pt-10">
      <p className="text-sm font-medium text-muted">{t.docTypes[view.docType].title}</p>
      <h1 ref={headingRef} tabIndex={-1} className="mt-1 text-xl font-semibold sm:text-2xl">
        {t.resultsTitle}
      </h1>
      {switching ? (
        <p role="status" className="sr-only">
          {t.loadingExplanation}
        </p>
      ) : null}

      {partial ? (
        <Notice tone="warning" className="mt-4">
          {t.partialBanner}
        </Notice>
      ) : null}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <SummaryCard view={view} switching={switching} />

        <div className="space-y-10">
          <section aria-labelledby={flagsHeadingId} aria-busy={switching || undefined}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={flagsHeadingId} className="text-xl font-semibold">
                {t.flagsTitle}
              </h2>
              <p className="text-sm font-medium text-muted">{t.flagsCount(flags.length)}</p>
            </div>
            {noHighFlags ? (
              <Notice tone="success" className="mt-3">
                {t.goodDocNote}
              </Notice>
            ) : null}
            {flags.length === 0 ? (
              <div className="card mt-3 p-4 text-muted">{t.noFlags}</div>
            ) : (
              <ul className="mt-3 space-y-3">
                {flags.map((flag) => (
                  <li key={flag.id}>{switching ? <FlagCardSkeleton /> : <FlagCard flag={flag} />}</li>
                ))}
              </ul>
            )}
          </section>

          <Checklist items={view.checklist} />
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row">
        <Button variant="secondary" icon={<Copy aria-hidden="true" className="size-5" />} onClick={onCopy} disabled={switching}>
          {t.copySummary}
        </Button>
        <Button icon={<RotateCcw aria-hidden="true" className="size-5" />} onClick={onAnalyseAnother}>
          {t.analyseAnother}
        </Button>
      </div>
    </div>
  );
}

export default ResultsScreen;
