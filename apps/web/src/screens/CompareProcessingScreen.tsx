import { useEffect, useRef } from 'react';
import { CancelButton } from '../components/CancelButton';
import { LogoMark } from '../components/LogoMark';
import { Notice } from '../components/Notice';
import { StageList, type StageStatus } from '../components/StageList';
import { scaled } from '../lib/devFlags';
import { useI18n } from '../lib/i18n';
import { riseDelay, RISE_STEP_MS } from '../lib/motion';
import type { FilledSlot } from '../state/compareFlow';
import { useElapsed } from '../lib/useElapsed';
import { WaitNotice } from '../components/WaitNotice';

const PER_DOCUMENT_MS = 4_000;
const SLOW_NOTICE_AT = 45_000;

interface CompareProcessingScreenProps {
  slots: FilledSlot[];
  startedAt: number;
  onCancelConfirmed: () => void;
}

export function CompareProcessingScreen({ slots, startedAt, onCancelConfirmed }: CompareProcessingScreenProps) {
  const { t } = useI18n();
  const c = t.compare;
  const elapsed = useElapsed(startedAt);
  const current = Math.min(slots.length, Math.floor(elapsed / Math.max(1, scaled(PER_DOCUMENT_MS))));
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const statusOf = (index: number): StageStatus => (index < current ? 'done' : index === current ? 'active' : 'pending');

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-6 sm:pt-10">
      <div className="logo-breathe mb-5 flex w-fit">
        <LogoMark size={56} animated />
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="rise-in text-xl font-semibold sm:text-2xl" style={riseDelay(3 * RISE_STEP_MS)}>
        {c.processingTitle}
      </h1>
      <p className="rise-in mt-2 text-muted" style={riseDelay(4 * RISE_STEP_MS)}>
        {c.processingIntro}
      </p>

      <StageList
        delayMs={5 * RISE_STEP_MS}
        stages={[
          ...slots.map((slot, index) => ({
            label: `${c.slotTitle(index + 1)}: ${t.docTypes[slot.docType].title}`,
            detail: slot.file.name,
            status: statusOf(index),
            statusText: c.docStatus[statusOf(index)],
          })),
          { label: c.comparingStage, status: statusOf(slots.length), statusText: t.stageStatus[statusOf(slots.length)] },
        ]}
      />

      <p aria-live="polite" className="sr-only">
        {current < slots.length ? c.docAnnouncement(current + 1, slots.length) : c.comparingStage}
      </p>

      <WaitNotice startedAt={startedAt} className="rise-in mt-4" />
      {elapsed >= scaled(SLOW_NOTICE_AT) ? (
        <Notice tone="warning" role="status" className="rise-in mt-4">
          {t.slowNotice}
        </Notice>
      ) : null}

      <div className="rise-in mt-6" style={riseDelay((6 + slots.length) * RISE_STEP_MS)}>
        <CancelButton
          title={c.cancelConfirmTitle}
          body={c.cancelConfirmBody}
          confirmLabel={c.cancelConfirm}
          onConfirm={onCancelConfirmed}
        />
      </div>
    </div>
  );
}
