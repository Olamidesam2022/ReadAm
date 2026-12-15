import { AlertTriangle, SearchX } from 'lucide-react';
import { useId } from 'react';
import type { DocType, Fields } from '../api/schemas';
import { cn } from '../lib/cn';
import { fieldLabel, signaturesText } from '../lib/copySummary';
import { useI18n } from '../lib/i18n';
import { summaryFieldKeys } from '../lib/results';
import { ListenButton } from '../speech/ListenButton';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';
import { SkeletonText } from './Skeleton';

export const LOW_CONFIDENCE = 0.6;

const SUMMARY_BLOCK = 'summary';

export function summarySpeech(summary: string): SpeechBlock[] {
  return summary ? [{ id: SUMMARY_BLOCK, text: summary }] : [];
}

export function LowConfidence() {
  const { t } = useI18n();
  return (
    <span className="mt-1 flex items-center gap-1.5 text-sm font-medium text-medium-fg">
      <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
      {t.lowConfidence}
    </span>
  );
}

interface SummaryCardProps {
  docType: DocType;
  fields: Fields;
  /** Left out for a document inside a comparison, which only has details. */
  summary?: string;
  title: string;
  switching: boolean;
  className?: string;
}

export function SummaryCard({ docType, fields, summary, title, switching, className }: SummaryCardProps) {
  const { t } = useI18n();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} aria-busy={switching || undefined} className={cn('card p-4 sm:p-5', className)}>
      <div className="flex min-h-touch items-center justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          {title}
        </h2>
        {summary ? <ListenButton sourceId="summary" title={title} blocks={summarySpeech(summary)} disabled={switching} className="-mr-2 !px-2" /> : null}
      </div>
      {summary !== undefined ? (
        <div className="mt-2 text-base">
          {switching ? (
            <SkeletonText lines={4} />
          ) : (
            <p>
              <SpeakableText id={SUMMARY_BLOCK} text={summary} />
            </p>
          )}
        </div>
      ) : null}

      <dl className="mt-4 divide-y divide-line border-t border-line">
        {summaryFieldKeys(docType).map((key) => {
          const field = fields[key];
          return (
            <div key={key} className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-sm font-medium text-muted">{fieldLabel(key, docType, t)}</dt>
              <dd className="min-w-0 break-words">
                {field.value === null ? (
                  <span className="inline-flex items-center gap-2 text-muted">
                    <SearchX aria-hidden="true" className="size-4 shrink-0" />
                    {t.notFoundInDocument}
                  </span>
                ) : (
                  <>
                    <span>{field.value}</span>
                    {field.confidence < LOW_CONFIDENCE ? <LowConfidence /> : null}
                  </>
                )}
              </dd>
            </div>
          );
        })}
        <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-sm font-medium text-muted">{t.fieldLabels.signatures}</dt>
          <dd className="min-w-0 break-words">{signaturesText({ docType, fields }, t)}</dd>
        </div>
      </dl>
    </section>
  );
}
