import { BookOpen } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { GUIDE_HREF } from '../lib/routes';
import { InstallButton } from './InstallButton';

/** `newTab` keeps an upload or a result in this tab, because it only lives in this page's memory. */
export function GuideLink({ newTab = false }: { newTab?: boolean }) {
  const { t } = useI18n();
  return (
    <a
      href={GUIDE_HREF}
      {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}
      className="-mx-2 inline-flex min-h-touch items-center gap-2 rounded px-2 text-sm font-medium text-primary underline underline-offset-4 hover:bg-sand active:bg-line focus-ring"
    >
      <BookOpen aria-hidden="true" className="size-4 shrink-0" />
      {t.guide.footerLink}
      {newTab ? <span className="sr-only"> ({t.guide.newTab})</span> : null}
    </a>
  );
}

export function SiteFooter({ newTab }: { newTab: boolean }) {
  return (
    <footer className="mx-auto w-full max-w-results px-4 pb-4">
      <div className="flex flex-wrap gap-x-8 border-t border-line pt-2">
        <GuideLink newTab={newTab} />
        <InstallButton />
      </div>
    </footer>
  );
}
