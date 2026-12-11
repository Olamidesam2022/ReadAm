import { Camera, FileCheck2, ListChecks } from 'lucide-react';
import { useId, useRef } from 'react';
import { useI18n } from '../lib/i18n';
import { Button } from './Button';
import { Dialog } from './Dialog';

const STEP_ICONS = [ListChecks, Camera, FileCheck2];

export function HowItWorksModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} initialFocusRef={closeRef}>
      <h2 id={titleId} className="text-xl font-semibold">
        {t.howTitle}
      </h2>
      <ol className="mt-4 space-y-4">
        {t.howSteps.map((step, index) => {
          const Icon = STEP_ICONS[index] ?? FileCheck2;
          return (
            <li key={step.title} className="flex gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded bg-success-bg text-success-fg">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="font-semibold">
                  <span className="sr-only">{index + 1}. </span>
                  {step.title}
                </p>
                <p className="text-sm text-muted">{step.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <Button ref={closeRef} onClick={onClose} fullWidth className="mt-6">
        {t.howDismiss}
      </Button>
    </Dialog>
  );
}
