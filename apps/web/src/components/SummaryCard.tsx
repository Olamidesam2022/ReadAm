import { AlertTriangle, CircleCheck, CircleHelp, CircleX, SearchX } from 'lucide-react';
import { useId } from 'react';
import type { TypedFields } from '../api/schemas';
import { cn } from '../lib/cn';
import { LOW_CONFIDENCE, readFieldRows, signatureRows, signatureText, type SignatureRow } from '../lib/fields';
import { useI18n } from '../lib/i18n';
import { ListenButton } from '../speech/ListenButton';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';
import { SkeletonText } from './Skeleton';

export { LOW_CONFIDENCE };

const SUMMARY_BLOCK = 'summary';

export function summarySpeech(summary: string): SpeechBlock[] {
  return summary ? [{ id: SUMMARY_BLOCK, text: summary }] : [];
}

/** "Please double-check", for anything read with low confidence. */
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
  summary: string;
  title: string;
  switching: boolean;
  className?: string;
}

export function SummaryCard({ summary, title, switching, className }: SummaryCardProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} aria-busy={switching || undefined} className={cn('card p-4 sm:p-5', className)}>
      <div className="flex min-h-touch items-center justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          {title}
        </h2>
        {summary ? <ListenButton sourceId="summary" title={title} blocks={summarySpeech(summary)} disabled={switching} className="-mr-2 !px-2" /> : null}
      </div>
      <div className="mt-2 text-base">
        {switching ? (
          <SkeletonText lines={3} />
        ) : (
          <p>
            <SpeakableText id={SUMMARY_BLOCK} text={summary} />
          </p>
        )}
      </div>
    </section>
  );
}

const signatureLook = {
  yes: { Icon: CircleCheck, style: 'bg-success-bg text-success-fg' },
  no: { Icon: CircleX, style: 'bg-high-bg text-high-fg' },
  unknown: { Icon: CircleHelp, style: 'bg-low-bg text-low-fg' },
};

/** One signer: a coloured icon AND the words, so it never depends on colour alone. */
function SignatureIndicator({ row }: { row: SignatureRow }) {
  const { t } = useI18n();
  const { Icon, style } = signatureLook[row.signed === true ? 'yes' : row.signed === false ? 'no' : 'unknown'];
  return (
    <li className="flex min-h-touch items-center justify-between gap-3 py-2">
      <span className="font-medium">{row.label}</span>
      <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold', style)}>
        <Icon aria-hidden="true" className="size-4" />
        {signatureText(row, t)}
      </span>
    </li>
  );
}

interface WhatWeReadCardProps {
  typed: TypedFields;
  title?: string;
  switching?: boolean;
  className?: string;
}

/** The details read from the paper. Details that were not found are left out and counted. */
export function WhatWeReadCard({ typed, title, switching = false, className }: WhatWeReadCardProps) {
  const { t } = useI18n();
  const headingId = useId();
  const signaturesId = useId();
  const { rows, notFound } = readFieldRows(typed, t);
  const signers = signatureRows(typed, t);

  return (
    <section aria-labelledby={headingId} aria-busy={switching || undefined} className={cn('card p-4 sm:p-5', className)}>
      <h2 id={headingId} className="text-lg font-semibold">
        {title ?? t.read.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.read.intro}</p>

      {rows.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-muted">
          <SearchX aria-hidden="true" className="size-4 shrink-0" />
          {t.read.nothingFound}
        </p>
      ) : (
        <dl className="mt-3 divide-y divide-line border-t border-line">
          {rows.map((row) => (
            <div key={row.key} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-sm font-medium text-muted">{row.label}</dt>
              <dd className="min-w-0 break-words">
                <span>{row.value}</span>
                {row.unsure ? <LowConfidence /> : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {rows.length > 0 && notFound > 0 ? (
        <p className="mt-1 flex items-center gap-2 border-t border-line pt-3 text-sm text-muted">
          <SearchX aria-hidden="true" className="size-4 shrink-0" />
          {t.read.notFound(notFound)}
        </p>
      ) : null}

      <h3 id={signaturesId} className="mt-5 text-base font-semibold">
        {t.read.signaturesTitle}
      </h3>
      <ul aria-labelledby={signaturesId} className="mt-1 divide-y divide-line">
        {signers.map((row) => (
          <SignatureIndicator key={row.key} row={row} />
        ))}
      </ul>
    </section>
  );
}
