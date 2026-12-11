import { ShieldCheck, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';

export function PrivacyPopover() {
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
    <div ref={wrapperRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-touch items-center gap-2 rounded px-1 text-sm font-medium text-primary underline decoration-dotted underline-offset-4 hover:bg-sand active:bg-line focus-ring"
      >
        <ShieldCheck aria-hidden="true" className="size-5" />
        {t.privacyLine}
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={titleId}
        hidden={!open}
        className="absolute left-0 top-full z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id={titleId} className="pt-2 text-base font-semibold">
            {t.privacyTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
            aria-label={t.close}
            className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">{t.privacyBody}</p>
      </div>
    </div>
  );
}
