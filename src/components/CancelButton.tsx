import { useId, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface CancelButtonProps {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** A Cancel button that asks before it throws away work in progress. */
export function CancelButton({ title, body, confirmLabel, onConfirm }: CancelButtonProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const keepWaitingRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t.cancel}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} describedBy={bodyId} initialFocusRef={keepWaitingRef}>
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <p id={bodyId} className="mt-2 text-muted">
          {body}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
          <Button ref={keepWaitingRef} onClick={() => setOpen(false)}>
            {t.keepWaiting}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
