import { Download, Share, SquareCheck, SquarePlus, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { promptInstall, useInstallOption } from '../pwa/install';
import { Dialog } from './Dialog';

const STEP_ICONS = [Share, SquarePlus, SquareCheck];

/** Only shown where ReadAm can be installed and is not installed yet. */
export function InstallButton() {
  const { t } = useI18n();
  const option = useInstallOption();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const introId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  if (option === null) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (option === 'ios' ? setOpen(true) : promptInstall())}
        className="-mx-2 inline-flex min-h-touch items-center gap-2 rounded px-2 text-sm font-medium text-primary underline underline-offset-4 hover:bg-sand active:bg-line focus-ring"
      >
        <Download aria-hidden="true" className="size-4 shrink-0" />
        {t.pwa.install}
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} describedBy={introId} initialFocusRef={closeRef}>
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="pt-2 text-lg font-semibold">
            {t.pwa.iosTitle}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t.close}
            className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <p id={introId} className="mt-1 text-muted">
          {t.pwa.iosIntro}
        </p>
        <ol className="mt-4 divide-y divide-line rounded border border-line">
          {t.pwa.iosSteps.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? Share;
            return (
              <li key={step} className="flex min-h-touch items-center gap-3 px-3 py-2">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
                <span>
                  <span className="font-semibold">{index + 1}.</span> {step}
                </span>
              </li>
            );
          })}
        </ol>
      </Dialog>
    </>
  );
}
