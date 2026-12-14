import { ChevronDown, Scale } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

interface DisclaimerBarProps {
  detail?: string | null;
}

export function DisclaimerBar({ detail }: DisclaimerBarProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();

  return (
    <aside aria-label={t.disclaimer} className="sticky bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-bar">
      <div className="mx-auto max-w-results px-4 py-1">
        <div className="flex flex-wrap items-center gap-x-3">
          <Scale aria-hidden="true" className="size-5 shrink-0 text-muted" />
          <p className="min-w-0 flex-1 basis-28 py-2 text-xs text-ink sm:text-sm">{t.disclaimer}</p>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={detailId}
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex min-h-touch shrink-0 items-center gap-1 rounded px-2 text-sm font-medium text-primary hover:bg-sand active:bg-line focus-ring"
          >
            {expanded ? t.disclaimerCollapse : t.disclaimerExpand}
            <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>
        <div id={detailId} hidden={!expanded} className="pb-3 pl-8 text-sm text-muted">
          {detail ?? t.disclaimerMore}
        </div>
      </div>
    </aside>
  );
}
