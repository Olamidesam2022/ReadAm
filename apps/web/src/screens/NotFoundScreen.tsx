import { SearchX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useI18n } from '../lib/i18n';

export function NotFoundScreen({ homeHref }: { homeHref: string }) {
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-10 sm:pt-16">
      <div className="card px-5 py-8 text-center sm:px-10">
        <p className="text-2xl font-semibold text-primary">404</p>
        <span className="mx-auto mt-2 inline-flex size-14 items-center justify-center rounded-full bg-sand text-primary">
          <SearchX aria-hidden="true" className="size-7" />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-semibold">
          {t.notFoundTitle}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-muted">{t.notFoundBody}</p>
        <a
          href={homeHref}
          className="mt-6 inline-flex min-h-touch items-center justify-center rounded bg-primary px-4 py-2 font-medium text-white hover:bg-primary-hover active:bg-primary-pressed focus-ring"
        >
          {t.notFoundAction}
        </a>
      </div>
    </div>
  );
}
