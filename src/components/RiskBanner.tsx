import { CircleCheck, CircleHelp, FileSearch, OctagonX, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { Severity } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';
import type { RiskLevel, RiskView } from '../lib/risk';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';
import { Popover } from './Popover';
import { severityIcons, severityText } from './SeverityChip';
import { SkeletonLine } from './Skeleton';

const looks: Record<RiskLevel, { Icon: LucideIcon; box: string; title: string }> = {
  stop: { Icon: OctagonX, box: 'border-high-fg bg-high-bg', title: 'text-high-fg' },
  caution: { Icon: TriangleAlert, box: 'border-medium-fg bg-medium-bg', title: 'text-medium-fg' },
  clear: { Icon: CircleCheck, box: 'border-success-fg bg-success-bg', title: 'text-success-fg' },
  unreadable: { Icon: FileSearch, box: 'border-low-fg bg-low-bg', title: 'text-low-fg' },
};

const SEVERITIES: readonly Severity[] = ['high', 'medium', 'low'];

const ANNOUNCE_AFTER_MS = 400;
const ANNOUNCED_FOR_MS = 8000;

/** What "Listen to everything" reads first. */
export function riskSpeech({ title, reason, next }: RiskView): SpeechBlock[] {
  return [
    { id: 'risk-title', text: title },
    { id: 'risk-reason', text: reason },
    { id: 'risk-next', text: next },
  ];
}

/**
 * Says the level once, when the results open. Screen readers only read a status
 * when its text changes after it is on the page, so the text arrives a moment
 * later. It is then removed, so nothing repeats it, not even a language change.
 */
function AnnounceOnce({ text }: { text: string }) {
  const [first] = useState(text);
  const [said, setSaid] = useState('');
  useEffect(() => {
    const say = window.setTimeout(() => setSaid(first), ANNOUNCE_AFTER_MS);
    const clear = window.setTimeout(() => setSaid(''), ANNOUNCE_AFTER_MS + ANNOUNCED_FOR_MS);
    return () => {
      window.clearTimeout(say);
      window.clearTimeout(clear);
    };
  }, [first]);
  return (
    <p role="status" className="sr-only">
      {said}
    </p>
  );
}

interface RiskBannerProps {
  risk: RiskView;
  compare?: boolean;
  switching: boolean;
  /** Goes to the first card with this severity. */
  onJump: (severity: Severity) => void;
}

export function RiskBanner({ risk, compare = false, switching, onJump }: RiskBannerProps) {
  const { t } = useI18n();
  const titleId = useId();
  const { Icon, box, title } = looks[risk.level];
  const chip = 'inline-flex min-h-touch items-center gap-1.5 rounded-full border px-2 text-sm sm:px-3';

  return (
    <section
      aria-labelledby={titleId}
      aria-busy={switching || undefined}
      data-risk-level={risk.level}
      className={cn('rounded-card border p-4 sm:p-5', box)}
    >
      <AnnounceOnce text={`${risk.title}. ${risk.reason} ${risk.next}`} />
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className={cn('size-7 shrink-0', title)} />
        <div className="min-w-0 flex-1 break-words">
          <h2 id={titleId} className={cn('text-lg font-semibold', title)}>
            <span className="sr-only">{t.risk.label}: </span>
            {switching ? <SkeletonLine className="my-1 h-5 w-48 max-w-full" /> : <SpeakableText id="risk-title" text={risk.title} />}
          </h2>
          {switching ? (
            <div className="mt-2 space-y-2">
              <SkeletonLine className="w-full max-w-md" />
              <SkeletonLine className="w-2/3 max-w-sm" />
            </div>
          ) : (
            <>
              <p className="mt-1">
                <SpeakableText id="risk-reason" text={risk.reason} />
              </p>
              <p className="font-semibold">
                <SpeakableText id="risk-next" text={risk.next} />
              </p>
            </>
          )}
        </div>
      </div>

      {/* "relative" is here, not on the popover, so its panel lines up with the banner on every screen size. */}
      <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <ul aria-label={t.risk.countsLabel} className="flex flex-wrap gap-2">
          {SEVERITIES.map((severity) => {
            const count = risk.counts[severity];
            const SeverityIcon = severityIcons[severity];
            const label = t.risk.count(count, severity);
            return (
              <li key={severity}>
                {count > 0 ? (
                  <button
                    type="button"
                    onClick={() => onJump(severity)}
                    aria-label={t.risk.countLabel(label)}
                    className={cn(chip, 'border-line-strong bg-surface font-semibold text-ink hover:bg-sand active:bg-line focus-ring')}
                  >
                    <SeverityIcon aria-hidden="true" className={cn('size-4', severityText[severity])} />
                    {label}
                  </button>
                ) : (
                  <span className={cn(chip, 'border-transparent font-medium text-low-fg')}>
                    <SeverityIcon aria-hidden="true" className="size-4" />
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <Popover
          icon={<CircleHelp aria-hidden="true" className="size-5 shrink-0" />}
          label={t.risk.howButton}
          title={t.risk.howTitle}
          className=""
          panelClassName="w-full sm:w-96"
        >
          <dl className="space-y-3">
            {t.risk.rules(compare).map((rule) => (
              <div key={rule.name}>
                <dt className="font-semibold text-ink">{rule.name}</dt>
                <dd>{rule.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 border-t border-line pt-3 font-medium text-ink">{t.risk.notLegal}</p>
        </Popover>
      </div>
    </section>
  );
}
