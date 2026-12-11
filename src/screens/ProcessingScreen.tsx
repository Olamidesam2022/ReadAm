import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { FileThumb } from '../components/FileThumb';
import { Notice } from '../components/Notice';
import { scaled } from '../lib/devFlags';
import type { PreparedFile } from '../lib/files';
import { cn } from '../lib/cn';
import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';

export const STAGE_2_AT = 8_000;
export const STAGE_3_AT = 18_000;
export const SLOW_NOTICE_AT = 30_000;

export function stageFor(elapsedMs: number): 1 | 2 | 3 {
  if (elapsedMs < scaled(STAGE_2_AT)) return 1;
  if (elapsedMs < scaled(STAGE_3_AT)) return 2;
  return 3;
}

function useElapsed(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, now - startedAt);
}

interface ProcessingScreenProps {
  file: PreparedFile;
  startedAt: number;
  onCancelConfirmed: () => void;
}

export function ProcessingScreen({ file, startedAt, onCancelConfirmed }: ProcessingScreenProps) {
  const { t } = useI18n();
  const elapsed = useElapsed(startedAt);
  const stage = stageFor(elapsed);
  const slow = elapsed >= scaled(SLOW_NOTICE_AT);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const keepWaitingRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-6 sm:pt-10">
      <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold sm:text-2xl">
        {t.processingTitle}
      </h1>
      <p className="mt-2 text-muted">{t.processingIntro}</p>

      <div className="card mt-6 flex items-center gap-3 p-4">
        <FileThumb file={file} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-medium">{file.name}</p>
          <p className="text-sm text-muted">{formatBytes(file.blob.size, t)}</p>
        </div>
      </div>

      <ol className="card mt-4 divide-y divide-line">
        {t.stages.map((label, index) => {
          const n = index + 1;
          const status = n < stage ? 'done' : n === stage ? 'active' : 'pending';
          return (
            <li
              key={label}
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
              <span className={cn('flex-1', status === 'active' ? 'font-semibold text-ink' : status === 'done' ? 'text-ink' : 'text-muted')}>
                {label}
              </span>
              <span className={cn('text-xs font-medium', status === 'active' ? 'text-success-fg' : 'text-muted')}>
                {t.stageStatus[status]}
              </span>
            </li>
          );
        })}
      </ol>

      <p aria-live="polite" className="sr-only">
        {t.stageAnnouncement(stage, t.stages[stage - 1] ?? '')}
      </p>

      {slow ? (
        <Notice tone="warning" role="status" className="mt-4">
          {t.slowNotice}
        </Notice>
      ) : null}

      <div className="mt-6">
        <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
          {t.cancel}
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        labelledBy={titleId}
        describedBy={bodyId}
        initialFocusRef={keepWaitingRef}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {t.cancelConfirmTitle}
        </h2>
        <p id={bodyId} className="mt-2 text-muted">
          {t.cancelConfirmBody}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            onClick={() => {
              setConfirmOpen(false);
              onCancelConfirmed();
            }}
          >
            {t.cancelAnalysis}
          </Button>
          <Button ref={keepWaitingRef} onClick={() => setConfirmOpen(false)}>
            {t.keepWaiting}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
