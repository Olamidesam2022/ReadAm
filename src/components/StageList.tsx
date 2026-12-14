import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { cn } from '../lib/cn';

export type StageStatus = 'done' | 'active' | 'pending';

interface Stage {
  label: string;
  /** Smaller text under the label, such as a file name. */
  detail?: string;
  status: StageStatus;
  statusText: string;
}

export function StageList({ stages }: { stages: readonly Stage[] }) {
  return (
    <ol className="card mt-4 divide-y divide-line">
      {stages.map(({ label, detail, status, statusText }, index) => (
        <li
          key={index}
          aria-current={status === 'active' ? 'step' : undefined}
          className={cn('flex min-h-touch items-center gap-3 px-4 py-3', status === 'active' && 'bg-success-bg')}
        >
          {status === 'done' ? (
            <CheckCircle2 aria-hidden="true" className="size-6 shrink-0 text-primary" />
          ) : status === 'active' ? (
            <Loader2 aria-hidden="true" className="size-6 shrink-0 text-primary motion-safe:animate-spin" />
          ) : (
            <Circle aria-hidden="true" className="size-6 shrink-0 text-line-strong" />
          )}
          <span
            className={cn('min-w-0 flex-1', status === 'active' ? 'font-semibold text-ink' : status === 'done' ? 'text-ink' : 'text-muted')}
          >
            {label}
            {detail ? <span className={cn('block truncate text-sm font-normal', status === 'active' ? 'text-ink' : 'text-muted')}>{detail}</span> : null}
          </span>
          <span className={cn('text-xs font-medium', status === 'active' ? 'text-success-fg' : 'text-muted')}>{statusText}</span>
        </li>
      ))}
    </ol>
  );
}
