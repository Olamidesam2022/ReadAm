import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cn } from '../lib/cn';
import { useToastHost } from './Toast';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  describedBy?: string;
  initialFocusRef?: RefObject<HTMLElement>;
  /** "panel" is a bottom sheet on small screens and a side panel on large ones. */
  variant?: 'center' | 'panel';
  children: ReactNode;
}

const variants = {
  center: 'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md rounded-card border',
  panel:
    'mx-0 mb-0 mt-auto max-h-[90dvh] w-full max-w-none rounded-t-card border-x-0 border-b-0 border-t sm:my-0 sm:ml-auto sm:mr-0 sm:h-dvh sm:max-h-none sm:w-[30rem] sm:rounded-none sm:border-y-0 sm:border-l sm:border-r-0',
};

export function Dialog({ open, onClose, labelledBy, describedBy, initialFocusRef, variant = 'center', children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const addToastHost = useToastHost();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open) {
      if (dialog.open) dialog.close();
      if (openerRef.current?.isConnected) openerRef.current.focus();
      openerRef.current = null;
    }
  }, [open, initialFocusRef]);

  // Everything outside an open modal is hidden behind it, so toasts must be drawn inside it.
  useEffect(() => {
    if (!open || !ref.current) return undefined;
    return addToastHost(ref.current);
  }, [open, addToastHost]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Some browsers close on a second Escape without asking first.
      onClose={() => {
        if (open) onClose();
      }}
      className={cn('overflow-y-auto border-line bg-surface p-0 text-ink', variants[variant])}
    >
      {open ? <div className={variant === 'panel'
            ? 'p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pt-[max(1.5rem,env(safe-area-inset-top))]'
            : 'p-6'}>{children}</div> : null}
    </dialog>
  );
}
