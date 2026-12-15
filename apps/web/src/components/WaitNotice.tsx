import { useState } from 'react';
import { scaled } from '../lib/devFlags';
import { useI18n } from '../lib/i18n';
import { useServerState } from '../lib/serverWake';
import { useElapsed } from '../lib/useElapsed';
import { Notice } from './Notice';

/** How long a request may look idle before the page explains why. */
export const WAIT_NOTICE_AT = 8_000;

interface WaitNoticeProps {
  /** When the wait began. Defaults to when this notice was first drawn. */
  startedAt?: number;
  /** Still sending the file: say so when the server is awake but the upload is slow. */
  uploading?: boolean;
  className?: string;
}

/** After about 8 s, explains a sleeping server (Render free tier) or a slow upload. */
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
