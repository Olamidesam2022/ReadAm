import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/600.css';
import './landing.css';
import {
  ArrowDown,
  ArrowRight,
  Camera,
  Check,
  CircleAlert,
  CircleCheck,
  FileCheck2,
  FileText,
  Flag,
  ListChecks,
  OctagonAlert,
  ScanSearch,
  SearchX,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { Lang, Severity } from '../api/schemas';
import { InstallButton } from '../components/InstallButton';
import { GuideLink } from '../components/SiteFooter';
import { cn } from '../lib/cn';
import { STRINGS, useI18n } from '../lib/i18n';

const STEP_ICONS: LucideIcon[] = [ListChecks, Camera, FileCheck2];
const GET_ICONS: LucideIcon[] = [FileText, ScanSearch, ListChecks];

/** Real-world phrases ReadAm flags. Kept in English: this is how the papers are written. */
const FLAGGED_PHRASES = [
  'at the Landlord’s sole discretion',
  'subject to the condition of the premises',
  'non-refundable',
  'notwithstanding any advance payment',
  'the Tenant shall bear all repairs',
  'without prior notice',
  'as may be determined by the Vendor',
  'time is of the essence',
];

function delay(ms: number): CSSProperties {
  return { '--lp-delay': `${ms}ms` } as CSSProperties;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Adds data-shown to every [data-reveal] element inside root once it scrolls into view. */
function useScrollReveal(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const els = Array.from(container.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.setAttribute('data-shown', ''));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-shown', '');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [root]);
}

function CtaLink({ href, children, inverse = false }: { href: string; children: ReactNode; inverse?: boolean }) {
  return (
    <a
      href={href}
      className={cn(
        'lp-cta inline-flex min-h-touch items-center justify-center gap-2 rounded px-5 py-2.5 text-sm font-semibold transition-colors focus-ring',
        inverse
          ? 'bg-white text-primary hover:bg-sand active:bg-line focus-visible:outline-white'
          : 'bg-primary text-white hover:bg-primary-hover active:bg-primary-pressed',
      )}
    >
      {children}
      <ArrowRight aria-hidden="true" className="lp-cta-arrow size-5" />
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Hero: a tenancy agreement being read and marked up, on a loop.      */
/* ------------------------------------------------------------------ */

// Phase n: the scanner travels to stop n + 1; marks for stop n appear when it arrives.
// 5 = done (stamp), 6 = fade out and reset.
const PHASE_MS = [1300, 1200, 900, 900, 1000, 2800, 700];
const LAST_PHASE = PHASE_MS.length - 1;
const DONE_PHASE = 5;

function Note({ on, severity, children }: { on: boolean; severity: Severity; children: ReactNode }) {
  const Icon = severity === 'high' ? OctagonAlert : CircleAlert;
  return (
    <span
      data-on={on}
      className={cn(
        'lp-note mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-sans text-xs font-semibold',
        severity === 'high' ? 'bg-high-bg text-high-fg' : 'bg-medium-bg text-medium-fg',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </span>
  );
}

function Signature({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20 text-ink" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function MarkedUpPaper() {
  const { t } = useI18n();
  const p = t.landing.paper;
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(reduced ? DONE_PHASE : 0);
  const [visible, setVisible] = useState(true);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stops = useRef<Array<HTMLElement | null>>([]);
  const [scanTop, setScanTop] = useState(0);

  // Only animate while the paper is on screen.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced) {
      setPhase(DONE_PHASE);
      return;
    }
    if (!visible) return;
    const id = window.setTimeout(() => setPhase((n) => (n >= LAST_PHASE ? 0 : n + 1)), PHASE_MS[phase]);
    return () => window.clearTimeout(id);
  }, [phase, reduced, visible]);

  // Move the scanner to the bottom of the element for this phase.
  useLayoutEffect(() => {
    const el = phase === LAST_PHASE ? stops.current[0] : stops.current[Math.min(phase + 1, 4)];
    if (el) setScanTop(el.offsetTop + el.offsetHeight);
  }, [phase, t]);

  const active = phase < LAST_PHASE;
  const on = (from: number) => phase >= from && active;
  const done = phase >= DONE_PHASE && active;
  const stop = (i: number) => (el: HTMLElement | null) => {
    stops.current[i] = el;
  };

  return (
    <div ref={wrapRef} className="relative mx-auto w-full max-w-[25rem] pb-4 pr-3 lg:mr-0">
      <div aria-hidden="true" className="absolute inset-0 left-3 top-3 rotate-[3deg] rounded-card border border-line bg-sand" />
      <div role="img" aria-label={p.ariaLabel} className="lp-paper relative rounded-card border border-line-strong bg-surface px-5 py-5 sm:px-7 sm:py-6">
        <div aria-hidden="true" className="lp-paper-content relative" style={{ opacity: active ? 1 : 0 }}>
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-muted">
              <span className={cn('size-1.5 rounded-full', done ? 'bg-primary' : 'bg-medium-fg motion-safe:animate-pulse')} />
              {done ? p.done : p.scanning}
            </span>
            <span className="text-xs text-muted">1 / 2</span>
          </div>

          <div className="lp-display text-[12.5px] leading-[1.6] text-ink">
            <p ref={stop(0)} className="text-center text-sm font-semibold uppercase tracking-[0.25em]">
              Tenancy Agreement
            </p>
            <p className="mt-3 text-[12px] text-muted">
              THIS AGREEMENT is made on 1 February 2027 between Mrs Adaeze Nwosu (the “Landlord”) and Tunde Bakare (the “Tenant”).
            </p>
            <ol className="mt-3 space-y-2.5">
              <li>1. The Tenant shall pay a yearly rent of ₦1,800,000, two years in advance.</li>
              <li ref={stop(1)}>
                2.{' '}
                <span className="lp-mark lp-mark-high" data-on={on(1)}>
                  The Landlord reserves the right to review the rent at any time
                </span>
                , at the Landlord’s sole discretion.
                <br />
                <Note on={on(1)} severity="high">
                  {p.notes[0]?.title}
                </Note>
              </li>
              <li>3. The Tenant shall keep the premises in good and tenantable condition.</li>
              <li ref={stop(2)}>
                4. The caution deposit shall be refunded{' '}
                <span className="lp-mark lp-mark-medium" data-on={on(2)}>
                  subject to the condition of the premises
                </span>
                .
                <br />
                <Note on={on(2)} severity="medium">
                  {p.notes[1]?.title}
                </Note>
              </li>
              <li ref={stop(3)}>
                <span
                  data-on={on(3)}
                  className="lp-note flex items-center gap-2 rounded border border-dashed border-high-fg px-3 py-1.5 font-sans text-xs font-semibold text-high-fg"
                >
                  <SearchX className="size-4 shrink-0" />
                  {p.missing}
                </span>
              </li>
            </ol>

            <div ref={stop(4)} className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-3 font-sans text-[11px] text-muted">
              <div>
                <Signature d="M2 16c6-10 10-12 12-4s4 8 8-2 6-6 8 2 6 4 10-4 8-4 12 0 10 2 18-2" />
                Landlord
              </div>
              <div>
                <Signature d="M4 18c4-14 8-14 9-2 1 8 5-6 9-6s2 10 8 4 8-8 12-2 10 2 16-4 10 0 14 2" />
                Tenant
              </div>
              <div>
                <span className="block h-6 border-b border-dashed border-line-strong" />
                Witness
                <Note on={on(4)} severity="medium">
                  {p.noWitness}
                </Note>
              </div>
            </div>
          </div>

          <span
            data-on={done}
            className="lp-stamp lp-display pointer-events-none absolute -right-1 bottom-16 inline-flex items-center gap-1.5 rounded border-[3px] border-primary bg-surface/90 px-2.5 py-0.5 text-base font-semibold uppercase tracking-wider text-primary"
          >
            <Check className="size-4" strokeWidth={3} />
            {p.stamp}
          </span>

          <div
            className="lp-scan absolute -left-3 -right-3 h-0.5 rounded-full bg-primary"
            style={{ top: scanTop, opacity: phase >= DONE_PHASE ? 0 : 1, '--lp-scan-ms': `${PHASE_MS[phase] ?? 1000}ms` } as CSSProperties}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Marquee() {
  const { t } = useI18n();
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8">
      {FLAGGED_PHRASES.map((phrase) => (
        <li key={phrase} className="flex shrink-0 items-center gap-3">
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-high-bg text-high-fg">
            <Flag aria-hidden="true" className="size-3.5" />
          </span>
          <span className="lp-display whitespace-nowrap text-base font-semibold text-white">“{phrase}”</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label={t.landing.marqueeLabel} className="lp-marquee-wrap overflow-hidden border-y border-primary-pressed bg-primary py-3.5">
      <div className="lp-marquee flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

function MarkedQuote({ quote, mark }: { quote: string; mark: string }) {
  const at = quote.indexOf(mark);
  if (at < 0) return <>{quote}</>;
  return (
    <>
      {quote.slice(0, at)}
      <span className="lp-mark lp-mark-high font-semibold">{mark}</span>
      {quote.slice(at + mark.length)}
    </>
  );
}

function LanguageFlip() {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const [demo, setDemo] = useState<Lang>('en');
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (reduced || !auto) return;
    const id = window.setInterval(() => setDemo((l) => (l === 'en' ? 'pcm' : 'en')), 3200);
    return () => window.clearInterval(id);
  }, [reduced, auto]);

  const ex = STRINGS[demo].landing.example;
  return (
    <div className="mt-6 rounded-card border border-line bg-canvas p-4">
      <div role="group" aria-label={t.langToggleLabel} className="relative inline-grid grid-cols-2 rounded-full border border-line bg-surface p-1">
        <span
          aria-hidden="true"
          className="lp-pill absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-primary"
          style={{ transform: demo === 'pcm' ? 'translateX(100%)' : 'none' }}
        />
        {(['en', 'pcm'] as const).map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={demo === code}
            onClick={() => {
              setAuto(false);
              setDemo(code);
            }}
            className={cn(
              'relative min-h-touch rounded-full px-4 text-sm font-medium transition-colors focus-ring',
              demo === code ? 'text-white' : 'text-ink',
            )}
          >
            {t.langName[code]}
          </button>
        ))}
      </div>
      <div key={demo} lang={demo === 'pcm' ? 'pcm' : 'en'} className="lp-swap mt-4 min-h-[6.5rem]" aria-live="polite">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-high-bg px-2.5 py-1 text-xs font-semibold text-high-fg">
          <OctagonAlert aria-hidden="true" className="size-3.5" />
          {STRINGS[demo].severity.high}
        </span>
        <p className="mt-2 font-semibold">{ex.flagTitle}</p>
        <p className="mt-1 text-sm text-muted">{ex.flagBody}</p>
      </div>
    </div>
  );
}

function ShredSlot() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-28 w-36">
      <div className="absolute inset-x-0 top-0 h-[78px] overflow-hidden">
        <div className="lp-shred absolute left-1/2 top-3 -ml-7 flex h-16 w-14 flex-col gap-1.5 rounded-sm border border-line-strong bg-surface p-2">
          <span className="h-1 w-full rounded-full bg-line" />
          <span className="h-1 w-3/4 rounded-full bg-high-bg" />
          <span className="h-1 w-full rounded-full bg-line" />
          <span className="h-1 w-2/3 rounded-full bg-line" />
        </div>
      </div>
      <div className="absolute inset-x-0 top-[74px] h-3 rounded-full bg-ink" />
      <div className="absolute inset-x-3 top-[86px] h-6 rounded-b-card border border-t-0 border-line bg-sand" />
    </div>
  );
}

function RotatingBadge({ text }: { text: string }) {
  return (
    <div aria-hidden="true" className="relative size-28 shrink-0 sm:size-32">
      <svg viewBox="0 0 200 200" className="lp-spin size-full text-white">
        <defs>
          <path id="lp-badge-circle" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text className="lp-display" fontSize="15" fontWeight="600" fill="currentColor">
          <textPath href="#lp-badge-circle" textLength="486" lengthAdjust="spacing">
            {text}
          </textPath>
        </text>
      </svg>
      <span className="absolute inset-0 m-auto inline-flex size-12 items-center justify-center rounded-full bg-white text-primary sm:size-14">
        <FileCheck2 className="size-6 sm:size-7" />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function LandingScreen({ checkHref }: { checkHref: string }) {
  const { t } = useI18n();
  const l = t.landing;
  const rootRef = useRef<HTMLDivElement>(null);
  useScrollReveal(rootRef);

  const titleWords = l.heroTitleA.split(' ');

  return (
    <div ref={rootRef} className="overflow-x-clip">
      {/* Hero */}
      <section aria-labelledby="hero-title" className="relative px-4 pb-12 pt-8 sm:pb-16 sm:pt-12">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-line">
          <defs>
            <pattern id="lp-dots" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.2" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#lp-dots)" />
        </svg>
        <div className="relative mx-auto grid max-w-results items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div>
            <p className="lp-rise inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-success-fg">
              <span className="size-2 rounded-full bg-primary" />
              {l.eyebrow}
            </p>
            <h1 id="hero-title" className="lp-display mt-5 text-[2.125rem] font-semibold leading-[1.08] text-ink sm:text-[2.75rem] lg:text-[3.25rem]">
              {titleWords.map((word, i) => (
                <span key={i} className="lp-rise mr-[0.25em] inline-block" style={delay(120 + i * 90)}>
                  {word}
                </span>
              ))}
              <span className="relative inline-block text-primary">
                <span className="lp-rise inline-block" style={delay(120 + titleWords.length * 90)}>
                  {l.heroTitleB}
                </span>
                <svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="lp-underline absolute -bottom-2 left-0 h-3 w-full text-high-fg sm:h-4">
                  <path d="M3 14 C 60 4, 120 4, 180 9 S 270 16, 297 6" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="lp-rise mt-5 max-w-lg text-base text-muted" style={delay(600)}>
              {l.heroBody}
            </p>
            <div className="lp-rise mt-7 flex flex-col gap-3 sm:flex-row sm:items-center" style={delay(750)}>
              <CtaLink href={checkHref}>{l.heroCta}</CtaLink>
              <a
                href="#how"
                className="inline-flex min-h-touch items-center justify-center gap-2 rounded px-4 py-2.5 text-sm font-medium text-primary underline-offset-4 hover:bg-sand hover:underline active:bg-line focus-ring"
              >
                {l.heroSecondary}
                <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {l.heroTrust.map((item, i) => (
                <li key={i} className="lp-rise flex items-center gap-1.5 text-sm text-ink" style={delay(900 + i * 100)}>
                  <CircleCheck aria-hidden="true" className="size-4 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="lp-rise" style={delay(300)}>
            <MarkedUpPaper />
          </div>
        </div>
      </section>

      <Marquee />

      {/* The paper says / what it means */}
      <section aria-labelledby="fine-title" className="px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-results">
          <div data-reveal className="max-w-2xl">
            <h2 id="fine-title" className="lp-display text-[1.625rem] font-semibold leading-tight sm:text-[2.125rem]">
              {l.finePrintTitle}
            </h2>
            <p className="mt-3 max-w-xl text-base text-muted">{l.finePrintBody}</p>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {l.finePrint.map((item, i) => (
              <li key={i} data-reveal style={delay(i * 140)} className="flex flex-col rounded-card border border-line bg-surface">
                <div className="flex-1 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted">{l.finePrintSays}</span>
                    <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-medium text-muted">{item.tag}</span>
                  </div>
                  <blockquote className="relative mt-4 border-l-2 border-line-strong pl-4">
                    <span aria-hidden="true" className="lp-display absolute -top-3 left-3 select-none text-[2.75rem] font-semibold leading-none text-line">
                      “
                    </span>
                    <p className="lp-display relative pt-4 text-base leading-relaxed text-ink">
                      <MarkedQuote quote={item.quote} mark={item.mark} />
                    </p>
                  </blockquote>
                </div>
                <div className="relative border-t border-dashed border-line-strong bg-success-bg p-5 sm:p-6">
                  <span className="absolute -top-4 left-5 inline-flex size-8 items-center justify-center rounded-full border border-line-strong bg-surface text-primary sm:left-6">
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-success-fg">{l.finePrintMeans}</span>
                  <p className="mt-1.5 text-base font-semibold text-ink">{item.meaning}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section id="how" aria-labelledby="how-title" className="scroll-mt-6 border-t border-line bg-surface px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-results">
          <div data-reveal>
            <h2 id="how-title" className="lp-display text-[1.625rem] font-semibold leading-tight sm:text-[2.125rem]">
              {l.howTitle}
            </h2>
            <p className="mt-2 text-base text-muted">{l.howBody}</p>
          </div>
          <ol data-reveal className="relative mt-10 grid gap-8 md:grid-cols-3 md:gap-8">
            <span aria-hidden="true" className="lp-connector absolute left-[8%] right-[8%] top-6 hidden border-t-2 border-dashed border-line-strong md:block" />
            {t.howSteps.map((step, i) => {
              const Icon = STEP_ICONS[i] ?? FileCheck2;
              return (
                <li key={i} data-reveal style={delay(200 + i * 220)} className="relative">
                  <span className="relative inline-flex size-12 items-center justify-center rounded-full border border-line bg-surface text-primary">
                    <Icon aria-hidden="true" className="size-6" />
                    <span aria-hidden="true" className="absolute -right-1 -top-1 inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                      {i + 1}
                    </span>
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
                  <p className="mt-1 max-w-xs text-muted">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* What you get */}
      <section aria-labelledby="get-title" className="border-t border-line px-4 py-12 sm:py-16">
        <div className="mx-auto grid max-w-results gap-8 lg:grid-cols-[1fr_2fr]">
          <h2 id="get-title" data-reveal className="lp-display text-[1.625rem] font-semibold leading-tight sm:text-[2.125rem]">
            {l.getTitle}
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {l.gets.map((g, i) => {
              const Icon = GET_ICONS[i] ?? FileText;
              return (
                <li key={i} data-reveal style={delay(i * 120)} className="group flex gap-4 py-5">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-card bg-success-bg text-success-fg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold">{g.title}</h3>
                    <p className="mt-1 text-muted">{g.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Language + privacy */}
      <section className="border-t border-line bg-surface px-4 py-12 sm:py-16">
        <div className="mx-auto grid max-w-results gap-6 md:grid-cols-2">
          <div data-reveal className="rounded-card border border-line p-5 sm:p-6" aria-labelledby="lang-title">
            <h2 id="lang-title" className="lp-display text-[1.375rem] font-semibold">
              {l.langTitle}
            </h2>
            <p className="mt-2 text-muted">{l.langBody}</p>
            <LanguageFlip />
          </div>
          <div data-reveal style={delay(150)} className="rounded-card border border-line p-5 sm:p-6" aria-labelledby="privacy-title">
            <h2 id="privacy-title" className="lp-display text-[1.375rem] font-semibold">
              {l.privacyTitle}
            </h2>
            <div className="mt-6 rounded-card border border-line bg-canvas py-5">
              <ShredSlot />
              <p className="mt-1 text-center text-sm font-medium text-muted">{l.privacyCaption}</p>
            </div>
            <ul className="mt-6 space-y-3">
              {l.privacyPoints.map((point, i) => (
                <li key={i} className="flex gap-3">
                  <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="border-t border-line px-4 py-12 sm:py-16">
        <div className="mx-auto grid max-w-results gap-8 lg:grid-cols-[1fr_2fr]">
          <h2 id="faq-title" data-reveal className="lp-display text-[1.625rem] font-semibold leading-tight sm:text-[2.125rem]">
            {l.faqTitle}
          </h2>
          <div data-reveal className="divide-y divide-line border-y border-line">
            {l.faqs.map((faq, i) => (
              <details key={i} className="lp-faq group">
                <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-medium focus-ring [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line text-primary transition-transform duration-300 group-open:rotate-45 group-open:border-primary">
                    <span aria-hidden="true" className="text-xl leading-none">
                      +
                    </span>
                  </span>
                </summary>
                <p className="lp-faq-body max-w-2xl pb-5 text-sm text-muted">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section aria-labelledby="final-title" className="bg-primary px-4 py-16 text-white sm:py-24">
        <div data-reveal className="mx-auto flex max-w-results flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="final-title" className="lp-display text-[1.75rem] font-semibold leading-tight sm:text-[2.375rem]">
              {l.finalTitle}
            </h2>
            <p className="mt-2 text-base text-success-bg">{l.finalBody}</p>
            <div className="mt-8">
              <CtaLink href={checkHref} inverse>
                {l.finalCta}
              </CtaLink>
            </div>
          </div>
          <RotatingBadge text={l.badge} />
        </div>
      </section>

      <footer className="px-4 py-8">
        <div className="mx-auto flex max-w-results flex-col gap-2 text-sm text-muted sm:flex-row sm:justify-between">
          <p>
            <span className="lp-display font-semibold text-ink">ReadAm</span> · {t.tagline}
          </p>
          <p>{l.footer}</p>
        </div>
        <div className="mx-auto mt-2 flex max-w-results flex-wrap gap-x-8">
          <GuideLink />
          <InstallButton />
        </div>
      </footer>
    </div>
  );
}
