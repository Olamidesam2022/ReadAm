import { useState } from 'react';
import { scaled } from '../lib/devFlags';
import { useI18n } from '../lib/i18n';
import { useServerState } from '../lib/serverWake';
import { useElapsed } from '../lib/useElapsed';
import { Notice } from './Notice';

export const WAIT_NOTICE_AT = 8_000;

interface WaitNoticeProps {
  startedAt?: number;
  uploading?: boolean;
  className?: string;
}

export function WaitNotice({ startedAt, uploading = false, className }: WaitNoticeProps) {
  const { t } = useI18n();
  const [mountedAt] = useState(() => Date.now());
  const elapsed = useElapsed(startedAt ?? mountedAt);
  const server = useServerState();
  if (elapsed < scaled(WAIT_NOTICE_AT)) return null;
  if (server !== 'awake') {
    return (
      <Notice tone="info" role="status" className={className}>
        {t.wait.waking}
      </Notice>
    );
  }
  return uploading ? (
    <Notice tone="info" role="status" className={className}>
      {t.wait.stillSending}
    </Notice>
  ) : null;
}
