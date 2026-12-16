import { useEffect, useRef } from 'react';
import { CancelButton } from '../components/CancelButton';
import { FileThumb } from '../components/FileThumb';
import { LogoMark } from '../components/LogoMark';
import { Notice } from '../components/Notice';
import { StageList, type StageStatus } from '../components/StageList';
import { scaled } from '../lib/devFlags';
import type { PreparedFile } from '../lib/files';
import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { riseDelay, RISE_STEP_MS } from '../lib/motion';
import { useElapsed } from '../lib/useElapsed';
import { WaitNotice } from '../components/WaitNotice';

export const STAGE_2_AT = 8_000;
export const STAGE_3_AT = 18_000;
export const SLOW_NOTICE_AT = 30_000;

export function stageFor(elapsedMs: number): 1 | 2 | 3 {
  if (elapsedMs < scaled(STAGE_2_AT)) return 1;
  if (elapsedMs < scaled(STAGE_3_AT)) return 2;
  return 3;
}

export { useElapsed };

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
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-6 sm:pt-10">
      <div className="logo-breathe mb-5 flex w-fit">
        <LogoMark size={56} animated />
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="rise-in text-xl font-semibold sm:text-2xl" style={riseDelay(3 * RISE_STEP_MS)}>
        {t.processingTitle}
      </h1>
      <p className="rise-in mt-2 text-muted" style={riseDelay(4 * RISE_STEP_MS)}>
        {t.processingIntro}
      </p>

      <div className="rise-in card mt-6 flex items-center gap-3 p-4" style={riseDelay(5 * RISE_STEP_MS)}>
        <FileThumb file={file} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-medium">{file.name}</p>
          <p className="text-sm text-muted">{formatBytes(file.blob.size, t)}</p>
        </div>
      </div>

      <StageList
        delayMs={6 * RISE_STEP_MS}
        stages={t.stages.map((label, index) => {
          const n = index + 1;
          const status: StageStatus = n < stage ? 'done' : n === stage ? 'active' : 'pending';
          return { label, status, statusText: t.stageStatus[status] };
        })}
      />

      <p aria-live="polite" className="sr-only">
        {t.stageAnnouncement(stage, t.stages[stage - 1] ?? '')}
      </p>

      <WaitNotice startedAt={startedAt} className="rise-in mt-4" />
      {slow ? (
        <Notice tone="warning" role="status" className="rise-in mt-4">
          {t.slowNotice}
        </Notice>
      ) : null}

      <div className="rise-in mt-6" style={riseDelay((6 + t.stages.length) * RISE_STEP_MS)}>
        <CancelButton
          title={t.cancelConfirmTitle}
          body={t.cancelConfirmBody}
          confirmLabel={t.cancelAnalysis}
          onConfirm={onCancelConfirmed}
        />
      </div>
    </div>
  );
}
