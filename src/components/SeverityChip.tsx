import { CircleAlert, Info, OctagonAlert } from 'lucide-react';
import type { Severity } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

const backgrounds: Record<Severity, string> = { high: 'bg-high-bg', medium: 'bg-medium-bg', low: 'bg-low-bg' };
export const severityText: Record<Severity, string> = { high: 'text-high-fg', medium: 'text-medium-fg', low: 'text-low-fg' };

export const severityIcons: Record<Severity, typeof Info> = {
  high: OctagonAlert,
  medium: CircleAlert,
  low: Info,
};

export function SeverityChip({ severity }: { severity: Severity }) {
  const { t } = useI18n();
  const Icon = severityIcons[severity];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', backgrounds[severity], severityText[severity])}>
      <Icon aria-hidden="true" className="size-4" />
      {t.severity[severity]}
    </span>
  );
}
