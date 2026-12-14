import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

interface PopoverProps {
  icon: ReactNode;
  label: string;
  title: string;
  children: ReactNode;
  /** The panel opens under the nearest positioned parent: the button itself, unless this leaves out "relative". */
  className?: string;
  panelClassName?: string;
}

/** A small panel opened by a text button. Escape, the close button or a tap outside closes it. */
export function Popover({ icon, label, title, children, className = 'relative inline-block', panelClassName = 'w-80' }: PopoverProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (wrapperRef.current && event.target instanceof Node && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className={className}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-touch items-center gap-2 rounded px-1 text-left text-sm font-medium text-primary underline decoration-dotted underline-offset-4 hover:bg-sand active:bg-line focus-ring"
      >
        {icon}
        {label}
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={titleId}
        hidden={!open}
        className={cn('absolute left-0 top-full z-30 mt-2 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface p-4 text-ink', panelClassName)}
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id={titleId} className="pt-2 text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
            aria-label={t.close}
            className="-mr-2 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="mt-1 text-sm text-muted">{children}</div>
      </div>
    </div>
  );
}
