import { CircleAlert, Info, OctagonAlert } from 'lucide-react';
import type { Severity } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

const styles: Record<Severity, string> = {
  high: 'bg-high-bg text-high-fg',
  medium: 'bg-medium-bg text-medium-fg',
  low: 'bg-low-bg text-low-fg',
};

const icons: Record<Severity, typeof Info> = {
  high: OctagonAlert,
  medium: CircleAlert,
  low: Info,
};

export function SeverityChip({ severity }: { severity: Severity }) {
  const { t } = useI18n();
  const Icon = icons[severity];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', styles[severity])}>
      <Icon aria-hidden="true" className="size-4" />
      {t.severity[severity]}
    </span>
  );
}
