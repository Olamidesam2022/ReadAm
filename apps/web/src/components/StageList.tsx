import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cn } from '../lib/cn';
import { riseDelay, RISE_STEP_MS } from '../lib/motion';

export type StageStatus = 'done' | 'active' | 'pending';

interface Stage {
  label: string;
  detail?: string;
  status: StageStatus;
  statusText: string;
}

interface StageListProps {
  stages: readonly Stage[];
  /** When the list rises into view, in ms after the screen appears. */
  delayMs?: number;
}

/** Rows rise in one after another; a row eases into its new colour when its step starts or ends. */
export function StageList({ stages, delayMs = 0 }: StageListProps) {
  return (
    <ol className="card mt-4 divide-y divide-line overflow-hidden">
      {stages.map(({ label, detail, status, statusText }, index) => (
        <li
          key={index}
          aria-current={status === 'active' ? 'step' : undefined}
          style={riseDelay(delayMs + index * RISE_STEP_MS)}
          className={cn(
            'rise-in flex min-h-touch items-center gap-3 px-4 py-3 transition-colors duration-700 ease-out',
            status === 'active' ? 'bg-success-bg' : 'bg-surface',
          )}
        >
          {/* Keyed by status, so a new icon (and its soft entrance) appears only when the step changes. */}
          <span key={status} className="inline-flex shrink-0">
            {status === 'done' ? (
              <CheckCircle2 aria-hidden="true" className="tick-in size-6 text-primary" />
            ) : status === 'active' ? (
              <Loader2 aria-hidden="true" className="spin-calm size-6 text-primary" />
            ) : (
              <Circle aria-hidden="true" className="size-6 text-line-strong" />
            )}
          </span>
          <span
            className={cn(
              'min-w-0 flex-1 transition-colors duration-700',
              status === 'active' ? 'font-semibold text-ink' : status === 'done' ? 'text-ink' : 'text-muted',
            )}
          >
            {label}
            {detail ? <span className={cn('block truncate text-sm font-normal', status === 'active' ? 'text-ink' : 'text-muted')}>{detail}</span> : null}
          </span>
          <span className={cn('text-xs font-medium transition-colors duration-700', status === 'active' ? 'text-success-fg' : 'text-muted')}>
            {statusText}
          </span>
        </li>
      ))}
    </ol>
  );
}
