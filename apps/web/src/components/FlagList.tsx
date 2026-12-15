import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, useImperativeHandle, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Flag } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';
import { sortFlags } from '../lib/results';
import { flagCardId, jumpToCard } from '../lib/scroll';
import { FlagCard } from './FlagCard';
import { FlagCardSkeleton } from './Skeleton';

export interface FlagListHandle {
  /** Opens the card if it is folded, then moves focus and the page to it. */
  jumpTo: (flagId: string) => void;
}

interface FlagListProps {
  flags: readonly Flag[];
  switching: boolean;
  onDraft?: (flag: Flag) => void;
}

/** High flags open, the rest folded to their titles, with "Show all" to open them together. */
export const FlagList = forwardRef<FlagListHandle, FlagListProps>(function FlagList({ flags, switching, onDraft }, ref) {
  const { t } = useI18n();
  const listId = useId();
  const sorted = sortFlags(flags);
  const foldable = sorted.filter((flag) => flag.severity !== 'high');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const closed = foldable.filter((flag) => !open.has(flag.id)).length;
  const allOpen = foldable.length > 0 && closed === 0;

  const toggle = (id: string) =>
    setOpen((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  useImperativeHandle(ref, () => ({
    jumpTo: (flagId: string) => {
      if (!open.has(flagId) && foldable.some((flag) => flag.id === flagId)) {
        flushSync(() => setOpen((previous) => new Set(previous).add(flagId)));
      }
      jumpToCard(flagCardId(flagId));
    },
  }));

  if (sorted.length === 0) return <div className="card mt-3 p-4 text-muted">{t.noFlags}</div>;

  return (
    <>
      <ul id={listId} className="mt-3 space-y-3">
        {sorted.map((flag) => (
          <li key={flag.id}>
            {switching ? (
              <FlagCardSkeleton />
            ) : (
              <FlagCard
                flag={flag}
                onDraft={onDraft ? () => onDraft(flag) : undefined}
                collapsible={flag.severity === 'high' ? undefined : { expanded: open.has(flag.id), onToggle: () => toggle(flag.id) }}
              />
            )}
          </li>
        ))}
      </ul>
      {foldable.length > 1 && !switching ? (
        <button
          type="button"
          aria-expanded={allOpen}
          aria-controls={listId}
          onClick={() => setOpen(allOpen ? new Set() : new Set(foldable.map((flag) => flag.id)))}
          className="mt-3 inline-flex min-h-touch w-full items-center justify-center gap-2 rounded border border-line bg-surface px-4 py-2 font-medium text-primary hover:border-line-strong hover:bg-sand active:bg-line focus-ring sm:w-auto"
        >
          {allOpen ? t.flagList.hideOthers : t.flagList.showAll(closed)}
          <ChevronDown aria-hidden="true" className={cn('size-5 transition-transform', allOpen && 'rotate-180')} />
        </button>
      ) : null}
    </>
  );
});
