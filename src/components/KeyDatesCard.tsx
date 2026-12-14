import { CalendarClock, CalendarDays, CalendarPlus, CalendarX, CircleAlert, CircleHelp, type LucideIcon } from 'lucide-react';
import { useId, useMemo } from 'react';
import type { KeyDate } from '../api/schemas';
import { cn } from '../lib/cn';
import { downloadBlob } from '../lib/download';
import { buildIcs } from '../lib/ics';
import { useI18n } from '../lib/i18n';
import { formatDay, toIso, viewKeyDates, type KeyDateStatus, type KeyDateView } from '../lib/keyDates';
import { Button } from './Button';
import { FlagCardSkeleton } from './Skeleton';
import { LOW_CONFIDENCE, LowConfidence } from './SummaryCard';
import { useToast } from './Toast';

const chip: Record<KeyDateStatus, { style: string; Icon: LucideIcon }> = {
  upcoming: { style: 'bg-success-bg text-success-fg', Icon: CalendarDays },
  dueSoon: { style: 'bg-medium-bg text-medium-fg', Icon: CalendarClock },
  overdue: { style: 'bg-high-bg text-high-fg', Icon: CircleAlert },
  past: { style: 'bg-low-bg text-low-fg', Icon: CalendarX },
  unclear: { style: 'bg-low-bg text-low-fg', Icon: CircleHelp },
};

export function KeyDatesCard({ items, switching }: { items: KeyDate[]; switching: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const headingId = useId();
  const views = useMemo(() => viewKeyDates(items), [items]);
  const dated = views.filter((view) => view.day !== null);

  const addToCalendar = (chosen: KeyDateView[]) => {
    try {
      const events = chosen.flatMap(({ item, day }) =>
        day ? [{ id: item.id, title: item.label, description: t.dates.description, day }] : [],
      );
      downloadBlob(new Blob([buildIcs(events)], { type: 'text/calendar;charset=utf-8' }), 'ReadAm-key-dates.ics');
      toast.show('success', t.dates.success(events.length));
    } catch {
      toast.show('error', t.dates.failure);
    }
  };

  return (
    <section aria-labelledby={headingId} aria-busy={switching || undefined}>
      <div className="flex min-h-touch flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-xl font-semibold">
          {t.dates.title}
        </h2>
        {dated.length > 1 ? (
          <Button
            variant="secondary"
            className="text-sm"
            disabled={switching}
            icon={<CalendarPlus aria-hidden="true" className="size-5" />}
            onClick={() => addToCalendar(dated)}
          >
            {t.dates.addAll}
          </Button>
        ) : null}
      </div>
      {switching ? (
        <div className="mt-3">
          <FlagCardSkeleton />
        </div>
      ) : (
        <div className="card mt-3">
          {views.length === 0 ? (
            <p className="px-4 py-3 text-muted">{t.dates.empty}</p>
          ) : (
            <ul className="divide-y divide-line">
              {views.map((view) => {
                const { item, day, daysAway, status } = view;
                const { style, Icon } = chip[status];
                return (
                  <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3">
                    <div className="min-w-0 flex-1 basis-56">
                      <h3 className="break-words text-base font-semibold">{item.label}</h3>
                      {day && daysAway !== null ? (
                        <p className="text-ink">
                          <time dateTime={toIso(day)}>{formatDay(day)}</time>
                          <span className="text-muted"> · {t.dates.relative(daysAway)}</span>
                        </p>
                      ) : item.rawText ? (
                        <p className="break-words text-muted">
                          {t.dates.onPaper} <span className="text-ink">“{item.rawText}”</span>
                        </p>
                      ) : null}
                      {day && item.confidence < LOW_CONFIDENCE ? <LowConfidence /> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', style)}>
                        <Icon aria-hidden="true" className="size-4" />
                        {t.dates.status[status]}
                      </span>
                      {day ? (
                        <Button
                          variant="ghost"
                          className="px-2 text-sm"
                          icon={<CalendarPlus aria-hidden="true" className="size-5" />}
                          aria-label={t.dates.addLabel(item.label)}
                          onClick={() => addToCalendar([view])}
                        >
                          {t.dates.add}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="border-t border-line px-4 py-3 text-sm text-muted">{t.dates.note}</p>
        </div>
      )}
    </section>
  );
}
