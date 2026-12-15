import { WifiOff } from 'lucide-react';
import { useI18n } from '../lib/i18n';

export function OfflineBanner() {
  const { t } = useI18n();
  return (
    <div role="status" className="border-b border-line bg-medium-bg text-medium-fg">
      <p className="mx-auto flex max-w-results items-center gap-2 px-4 py-2 text-sm font-medium">
        <WifiOff aria-hidden="true" className="size-4 shrink-0" />
        {t.offline}
      </p>
    </div>
  );
}
