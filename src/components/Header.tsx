import { CircleHelp, FileCheck2 } from 'lucide-react';
import type { Lang } from '../api/schemas';
import { useI18n } from '../lib/i18n';
import { LanguageToggle } from './LanguageToggle';

interface HeaderProps {
  onLangChange: (lang: Lang) => void;
  pendingLang: Lang | null;
  onShowHelp?: () => void;
  homeHref?: string;
  /** Link to the document checker, shown on the landing page. */
  ctaHref?: string;
}

export function Header({ onLangChange, pendingLang, onShowHelp, homeHref, ctaHref }: HeaderProps) {
  const { t } = useI18n();
  const wordmark = (
    <>
      <span className="inline-flex size-8 items-center justify-center rounded bg-primary text-white">
        <FileCheck2 aria-hidden="true" className="size-5" />
      </span>
      <span className="text-lg font-semibold tracking-tight text-ink">ReadAm</span>
    </>
  );

  return (
    <header className="border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-results flex-wrap items-center justify-between gap-2 px-4 py-2">
        {homeHref ? (
          <a href={homeHref} className="inline-flex min-h-touch items-center gap-2 rounded focus-ring" aria-label={t.wordmarkLabel}>
            {wordmark}
          </a>
        ) : (
          <div className="inline-flex min-h-touch items-center gap-2">{wordmark}</div>
        )}
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {onShowHelp ? (
            <button
              type="button"
              onClick={onShowHelp}
              className="inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded px-2 text-sm font-medium text-ink hover:bg-sand active:bg-line focus-ring"
            >
              <CircleHelp aria-hidden="true" className="size-5 text-primary" />
              <span className="sr-only sm:not-sr-only">{t.howItWorksButton}</span>
            </button>
          ) : null}
          {ctaHref ? (
            <a
              href={ctaHref}
              className="hidden min-h-touch items-center rounded bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover active:bg-primary-pressed focus-ring sm:inline-flex"
            >
              {t.landing.navCta}
            </a>
          ) : null}
          <LanguageToggle onChange={onLangChange} pending={pendingLang} />
        </div>
      </div>
    </header>
  );
}
