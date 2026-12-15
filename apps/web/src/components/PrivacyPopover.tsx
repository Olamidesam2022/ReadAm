import { ShieldCheck } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { Popover } from './Popover';

export function PrivacyPopover() {
  const { t } = useI18n();
  return (
    <Popover icon={<ShieldCheck aria-hidden="true" className="size-5" />} label={t.privacyLine} title={t.privacyTitle}>
      <p>{t.privacyBody}</p>
    </Popover>
  );
}
