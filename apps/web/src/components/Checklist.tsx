import { ExternalLink } from 'lucide-react';
import { useId, useState } from 'react';
import type { ChecklistItem } from '../api/schemas';
import { guideLinkFor } from '../lib/guideLinks';
import { useI18n } from '../lib/i18n';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';

export function checklistSpeech(items: readonly ChecklistItem[]): SpeechBlock[] {
  return items.map((item) => ({ id: `check-${item.id}`, text: item.text }));
}

interface ChecklistProps {
  items: ChecklistItem[];
  /** Where the property is, if known. Used to open the guide for the right state. */
  location: string | null;
  /** A heading in place of the usual one. */
  title?: string;
}

export function Checklist({ items, location, title }: ChecklistProps) {
  const { t } = useI18n();
  const headingId = useId();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  const done = items.filter((item) => ticked.has(item.id)).length;

  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="text-lg font-semibold">
          {title ?? t.checklistTitle}
        </h2>
        {items.length > 0 ? (
          <p className="text-sm font-medium text-muted" aria-live="polite">
            {t.checklistProgress(done, items.length)}
          </p>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className="card mt-3 p-4 text-muted">{t.noChecklist}</div>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">{t.checklistIntro}</p>
          <ul className="card mt-3 divide-y divide-line">
            {items.map((item) => {
              const checked = ticked.has(item.id);
              const guide = guideLinkFor(item.text, location);
              return (
                <li key={item.id}>
                  <label className="flex min-h-touch cursor-pointer items-start gap-3 px-4 py-3 hover:bg-sand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setTicked((previous) => {
                          const next = new Set(previous);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        })
                      }
                      className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary focus:outline-none"
                    />
                    <span className={checked ? 'text-muted line-through decoration-1' : 'text-ink'}>
                      <SpeakableText id={`check-${item.id}`} text={item.text} />
                    </span>
                  </label>
                  {guide ? (
                    // Opens in a new tab: the result only lives in this page's memory.
                    <a
                      href={guide.href}
                      target="_blank"
                      rel="noopener"
                      className="mb-2 ml-10 inline-flex min-h-touch items-center gap-1.5 rounded px-2 text-sm font-medium text-primary underline underline-offset-4 hover:bg-sand active:bg-line focus-ring"
                    >
                      {t.guide.seeGuide}
                      <span className="sr-only">
                        : {t.guide.sections[guide.section]} ({t.guide.newTab})
                      </span>
                      <ExternalLink aria-hidden="true" className="size-4" />
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
