import { ChevronDown, MessageSquareText, SearchX } from 'lucide-react';
import { useId, useState } from 'react';
import type { Flag, Severity } from '../api/schemas';
import { cn } from '../lib/cn';
import { flagIcon } from '../lib/flagIcons';
import { useI18n } from '../lib/i18n';
import { flagCardId } from '../lib/scroll';
import { ListenButton } from '../speech/ListenButton';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';
import { Button } from './Button';
import { SeverityChip } from './SeverityChip';

export const QUOTE_LIMIT = 240;

const quoteBorder: Record<Severity, string> = {
  high: 'border-high-fg',
  medium: 'border-medium-fg',
  low: 'border-low-fg',
};

export function truncateQuote(text: string, limit = QUOTE_LIMIT): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** What "Listen" reads for a flag. The ids match the text shown in the card. */
export function flagSpeech(flag: Flag): SpeechBlock[] {
  return [
    { id: `flag-title-${flag.id}`, text: flag.title },
    { id: `flag-text-${flag.id}`, text: flag.explanation },
  ].filter((block) => block.text);
}

interface FlagCardProps {
  flag: Flag;
  onDraft?: () => void;
  /** Folds the card to its title, for the less serious flags in a long list. */
  collapsible?: { expanded: boolean; onToggle: () => void };
}

export function FlagCard({ flag, onDraft, collapsible }: FlagCardProps) {
  const { t } = useI18n();
  const [whyOpen, setWhyOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const whyId = useId();
  const quoteId = useId();
  const titleId = useId();
  const bodyId = useId();

  const quote = flag.missing ? null : flag.quote;
  const isLong = quote !== null && quote.length > QUOTE_LIMIT;
  const TopicIcon = flagIcon(flag.id);
  const open = collapsible ? collapsible.expanded : true;

  const title = (
    <span className="flex items-start gap-2">
      <TopicIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted" />
      <SpeakableText id={`flag-title-${flag.id}`} text={flag.title} />
    </span>
  );

  return (
    <article id={flagCardId(flag.id)} tabIndex={-1} aria-labelledby={titleId} className="card scroll-mt-4 p-4 focus-ring sm:p-5">
      {collapsible ? (
        <h3 id={titleId} className="text-lg font-semibold">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={collapsible.onToggle}
            className="-m-2 flex min-h-touch w-[calc(100%+1rem)] flex-col items-start gap-2 rounded p-2 text-left hover:bg-sand active:bg-line focus-ring sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex min-w-0 flex-col items-start gap-2">
              <SeverityChip severity={flag.severity} />
              {title}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
              {open ? t.showLess : t.showMore}
              <ChevronDown aria-hidden="true" className={cn('size-5 transition-transform', open && 'rotate-180')} />
            </span>
          </button>
        </h3>
      ) : (
        <>
          <SeverityChip severity={flag.severity} />
          <h3 id={titleId} className="mt-3 text-lg font-semibold">
            {title}
          </h3>
        </>
      )}
      <div id={bodyId} hidden={!open}>
      {flag.explanation ? (
        <p className="mt-1 text-base text-ink">
          <SpeakableText id={`flag-text-${flag.id}`} text={flag.explanation} />
        </p>
      ) : null}

      {quote !== null ? (
        <figure className={cn('mt-4 rounded border-l-4 bg-sand px-4 py-3', quoteBorder[flag.severity])}>
          <figcaption className="text-xs font-semibold uppercase tracking-wide text-low-fg">{t.quoteLabel}</figcaption>
          <blockquote id={quoteId} className="mt-1 text-base text-ink">
            “{isLong && !quoteOpen ? truncateQuote(quote) : quote}”
          </blockquote>
          {isLong ? (
            <button
              type="button"
              aria-expanded={quoteOpen}
              aria-controls={quoteId}
              onClick={() => setQuoteOpen((value) => !value)}
              className="mt-1 inline-flex min-h-touch items-center rounded px-1 text-sm font-medium text-primary underline underline-offset-4 hover:bg-line active:bg-line focus-ring"
            >
              {quoteOpen ? t.showLess : t.showMore}
            </button>
          ) : null}
        </figure>
      ) : (
        <p className="mt-4 flex items-center gap-2 rounded border border-dashed border-line-strong px-4 py-3 text-sm font-medium text-muted">
          <SearchX aria-hidden="true" className="size-4 shrink-0" />
          {t.quoteMissing}
        </p>
      )}

      {flag.whyItMatters ? (
        <div className="mt-3 border-t border-line pt-1">
          <button
            type="button"
            aria-expanded={whyOpen}
            aria-controls={whyId}
            onClick={() => setWhyOpen((value) => !value)}
            className="-mx-2 flex min-h-touch w-[calc(100%+1rem)] items-center justify-between gap-2 rounded px-2 text-left font-medium text-primary hover:bg-sand active:bg-line focus-ring"
          >
            {t.whyItMatters}
            <ChevronDown aria-hidden="true" className={cn('size-5 shrink-0 transition-transform', whyOpen && 'rotate-180')} />
          </button>
          <p id={whyId} hidden={!whyOpen} className="pb-1 pt-1 text-base text-ink">
            {flag.whyItMatters}
          </p>
        </div>
      ) : null}

      <div className="mt-2 flex flex-wrap gap-1 border-t border-line pt-2 empty:hidden">
        {onDraft ? (
          <Button
            variant="ghost"
            className="!px-2 first:-ml-2"
            icon={<MessageSquareText aria-hidden="true" className="size-5" />}
            onClick={onDraft}
            aria-label={`${t.message.draftOne}: ${flag.title}`}
          >
            {t.message.draftOne}
          </Button>
        ) : null}
        <ListenButton sourceId={`flag-${flag.id}`} title={flag.title} blocks={flagSpeech(flag)} className="!px-2 first:-ml-2" />
      </div>
      </div>
    </article>
  );
}
