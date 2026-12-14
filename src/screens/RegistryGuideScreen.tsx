import { ArrowLeft, ArrowRight, ChevronRight, CircleHelp, MapPin, Search, SearchX } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Notice } from '../components/Notice';
import { findGuide, GUIDE_SECTION_IDS, isGuideSection, REGISTRY_GUIDES, type GuideSection, type OfficeDetails, type RegistryGuide } from '../content/registryGuides';
import { useI18n } from '../lib/i18n';
import { formatDay, parseDay } from '../lib/keyDates';
import { GUIDE_HREF } from '../lib/routes';

const linkStyle =
  'inline-flex min-h-touch items-center gap-2 rounded px-2 font-medium text-primary underline underline-offset-4 hover:bg-sand active:bg-line focus-ring';

function usePageTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = `${title} | ReadAm`;
    return () => {
      document.title = before;
    };
  }, [title]);
}

function readHash(): string {
  return window.location.hash.slice(1);
}

function CheckedTag({ item }: { item: { needsVerification: boolean; lastChecked: string | null } }) {
  const { t } = useI18n();
  const day = parseDay(item.lastChecked);
  const unverified = item.needsVerification || !day;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${unverified ? 'bg-medium-bg text-medium-fg' : 'bg-success-bg text-success-fg'}`}
    >
      {unverified ? <CircleHelp aria-hidden="true" className="size-4 shrink-0" /> : null}
      {unverified ? t.guide.notVerified : t.guide.lastChecked(formatDay(day))}
    </span>
  );
}

function StateList() {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const searchId = useId();
  const listTitleId = useId();
  const [hash] = useState(readHash);
  const section = isGuideSection(hash) ? hash : null;
  const term = query.trim().toLowerCase();
  const matches = REGISTRY_GUIDES.filter((guide) => guide.name.toLowerCase().includes(term));
  usePageTitle(t.guide.title);

  return (
    <>
      <h1 className="text-xl font-semibold sm:text-2xl">{t.guide.title}</h1>
      <p className="mt-2 text-muted">{t.guide.intro}</p>
      {section ? <p className="mt-4 font-medium">{t.guide.chooseFor(t.guide.sections[section])}</p> : null}

      <form role="search" className="mt-6" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={searchId} className="mb-2 block text-sm font-semibold">
          {t.guide.searchLabel}
        </label>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 size-5 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.guide.searchPlaceholder}
            autoComplete="off"
            className="min-h-touch w-full rounded border border-line-strong bg-surface pl-11 pr-3 text-ink placeholder:text-muted focus-ring"
          />
        </div>
      </form>

      <section aria-labelledby={listTitleId} className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={listTitleId} className="text-lg font-semibold">
            {t.guide.statesTitle}
          </h2>
          <p role="status" className="text-sm font-medium text-muted">
            {t.guide.results(matches.length)}
          </p>
        </div>
        {matches.length > 0 ? (
          <ul className="card mt-3 divide-y divide-line">
            {matches.map((guide) => (
              <li key={guide.slug}>
                <a
                  href={`${GUIDE_HREF}/${guide.slug}${section ? `#${section}` : ''}`}
                  className="flex min-h-touch items-center gap-3 px-4 py-3 font-medium hover:bg-sand active:bg-line focus-visible:-outline-offset-2"
                >
                  <MapPin aria-hidden="true" className="size-5 shrink-0 text-primary" />
                  <span className="flex-1">{guide.name}</span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card mt-3 flex items-center gap-3 px-4 py-3 font-medium">
            <SearchX aria-hidden="true" className="size-5 shrink-0 text-muted" />
            <span className="min-w-0 break-words">{t.guide.noMatch(query.trim())}</span>
          </p>
        )}
        <Notice tone="info" className="mt-4">
          {t.guide.notListed}
        </Notice>
      </section>
    </>
  );
}

function Office({ office }: { office: OfficeDetails }) {
  const { t, lang } = useI18n();
  const rows = (['address', 'phone', 'website', 'hours', 'fees'] as const).map((key) => ({ key, value: office[key] }));
  return (
    <div className="mt-4 rounded border border-line bg-canvas p-4">
      <h3 className="font-semibold">
        {t.guide.contactTitle}: {office.name[lang]}
      </h3>
      <p className="mt-2">
        <CheckedTag item={office} />
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(({ key, value }) => (
          <div key={key} className="sm:grid sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-3">
            <dt className="font-medium text-muted">{t.guide.contactFields[key]}</dt>
            <dd className="break-words">{value ?? <span className="text-muted">{t.guide.contactMissing}</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function StateSection({ id, section }: { id: (typeof GUIDE_SECTION_IDS)[number]; section: GuideSection }) {
  const { t, lang } = useI18n();
  const List = id === 'documents' || id === 'what-to-ask' || id === 'red-flags' ? 'ul' : 'ol';
  return (
    <section aria-labelledby={id} className="card p-4 sm:p-5">
      <h2 id={id} tabIndex={-1} className="scroll-mt-4 text-lg font-semibold">
        {t.guide.sections[id]}
      </h2>
      <p className="mt-2">
        <CheckedTag item={section} />
      </p>
      <List className={`mt-3 space-y-2 pl-6 ${List === 'ol' ? 'list-decimal' : 'list-disc'}`}>
        {section.steps[lang].map((step) => (
          <li key={step} className="pl-1">
            {step}
          </li>
        ))}
      </List>
      {section.office ? <Office office={section.office} /> : null}
    </section>
  );
}

function StatePage({ guide, checkHref }: { guide: RegistryGuide; checkHref: string }) {
  const { t } = useI18n();
  const tocId = useId();
  usePageTitle(t.guide.stateTitle(guide.name));

  // The page is drawn after the browser has looked for the #section, so go there now.
  useEffect(() => {
    const target = isGuideSection(readHash()) ? document.getElementById(readHash()) : null;
    if (!target) return;
    target.scrollIntoView();
    target.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <a href={GUIDE_HREF} className={`${linkStyle} -ml-2`}>
        <ArrowLeft aria-hidden="true" className="size-5" />
        {t.guide.allStates}
      </a>
      <h1 className="mt-2 text-xl font-semibold sm:text-2xl">{t.guide.stateTitle(guide.name)}</h1>
      <p className="mt-2 text-muted">{t.guide.stateIntro}</p>
      <Notice tone="warning" className="mt-4">
        {t.guide.details}
      </Notice>

      <div className="mt-6 grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
        <nav aria-labelledby={tocId} className="card p-4 lg:sticky lg:top-6">
          <h2 id={tocId} className="text-base font-semibold">
            {t.guide.onThisPage}
          </h2>
          <ul className="mt-1">
            {GUIDE_SECTION_IDS.map((id) => (
              <li key={id}>
                <a href={`#${id}`} className={`${linkStyle} -mx-2 w-[calc(100%+1rem)] py-2 text-sm`}>
                  {t.guide.sections[id]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-4">
          {GUIDE_SECTION_IDS.map((id) => (
            <StateSection key={id} id={id} section={guide.sections[id]} />
          ))}
          <a
            href={checkHref}
            className="inline-flex min-h-touch items-center gap-2 rounded bg-primary px-4 py-2 font-medium text-white hover:bg-primary-hover active:bg-primary-pressed focus-ring"
          >
            {t.guide.checkPaper}
            <ArrowRight aria-hidden="true" className="size-5" />
          </a>
        </div>
      </div>
    </>
  );
}

function StateNotFound() {
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  usePageTitle(t.guide.notFoundTitle);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="card px-5 py-8 text-center sm:px-10">
      <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-sand text-primary">
        <SearchX aria-hidden="true" className="size-7" />
      </span>
      <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-semibold">
        {t.guide.notFoundTitle}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-muted">{t.guide.notListed}</p>
      <a
        href={GUIDE_HREF}
        className="mt-6 inline-flex min-h-touch items-center justify-center rounded bg-primary px-4 py-2 font-medium text-white hover:bg-primary-hover active:bg-primary-pressed focus-ring"
      >
        {t.guide.allStates}
      </a>
    </div>
  );
}

/** `state` is the last part of the address, or null for the list of states. */
export default function RegistryGuideScreen({ state, checkHref }: { state: string | null; checkHref: string }) {
  const guide = state ? findGuide(state) : null;
  return (
    <div className={`mx-auto w-full px-4 pb-10 pt-6 sm:pt-10 ${guide ? 'max-w-results' : 'max-w-upload'}`}>
      {state === null ? <StateList /> : guide ? <StatePage guide={guide} checkHref={checkHref} /> : <StateNotFound />}
    </div>
  );
}
