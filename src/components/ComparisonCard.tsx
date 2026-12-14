import { CircleCheck, CircleHelp, MoveHorizontal } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Comparison } from '../api/schemas';
import { useI18n } from '../lib/i18n';
import { comparisonCardId } from '../lib/scroll';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';
import { SeverityChip } from './SeverityChip';

export function comparisonSpeech(comparison: Comparison): SpeechBlock[] {
  return [
    { id: `cmp-title-${comparison.id}`, text: comparison.title },
    { id: `cmp-text-${comparison.id}`, text: comparison.explanation },
  ].filter((block) => block.text);
}

function StatusChip({ comparison }: { comparison: Comparison }) {
  const { t } = useI18n();
  if (comparison.status === 'mismatch') return <SeverityChip severity={comparison.severity} />;
  const matched = comparison.status === 'match';
  const Icon = matched ? CircleCheck : CircleHelp;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${matched ? 'bg-success-bg text-success-fg' : 'bg-low-bg text-low-fg'}`}
    >
      <Icon aria-hidden="true" className="size-4" />
      {matched ? t.compare.matchLabel : t.compare.unverifiable}
    </span>
  );
}

interface ComparisonCardProps {
  comparison: Comparison;
  /** One per document, in order: the column headings. */
  documents: ReadonlyArray<{ index: number; name: string }>;
}

/** Draws any comparison the API sends. It does not know which details exist. */
export function ComparisonCard({ comparison, documents }: ComparisonCardProps) {
  const { t } = useI18n();
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;
    const measure = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [documents.length]);

  const caption = t.compare.tableCaption(comparison.title);
  return (
    <article
      id={comparisonCardId(comparison.id)}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="card scroll-mt-4 p-4 focus-ring sm:p-5"
    >
      <StatusChip comparison={comparison} />
      <h3 id={titleId} className="mt-3 text-lg font-semibold">
        <SpeakableText id={`cmp-title-${comparison.id}`} text={comparison.title} />
      </h3>
      {comparison.explanation ? (
        <p className="mt-1">
          <SpeakableText id={`cmp-text-${comparison.id}`} text={comparison.explanation} />
        </p>
      ) : null}

      {overflows ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted">
          <MoveHorizontal aria-hidden="true" className="size-4 shrink-0" />
          {t.compare.scrollHint}
        </p>
      ) : null}
      <div
        ref={scrollRef}
        {...(overflows ? { tabIndex: 0, role: 'region', 'aria-label': caption } : {})}
        className="mt-3 overflow-x-auto rounded border border-line focus-ring"
      >
        <table className="w-full table-fixed border-collapse text-left text-sm" style={{ minWidth: `${documents.length * 8.5}rem` }}>
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-sand">
            <tr>
              {documents.map(({ index, name }) => (
                <th key={index} scope="col" className="border-l border-line px-3 py-2 align-top font-semibold first:border-l-0">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {documents.map(({ index }) => {
                const cell = comparison.values.find((value) => value.docIndex === index);
                return (
                  <td key={index} className="break-words border-l border-t border-line px-3 py-2 align-top first:border-l-0">
                    {cell?.value ? (
                      <>
                        <span className="block text-base font-semibold">{cell.value}</span>
                        {cell.quote ? <q className="mt-1 block text-muted">{cell.quote}</q> : null}
                      </>
                    ) : (
                      <span className="text-muted">{t.compare.notFound}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  );
}
