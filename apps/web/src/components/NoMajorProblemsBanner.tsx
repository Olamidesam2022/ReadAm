import { ArrowDown, CircleCheck } from 'lucide-react';
import { useId } from 'react';
import { useI18n } from '../lib/i18n';
import { SpeakableText } from '../speech/SpeakableText';
import type { SpeechBlock } from '../speech/SpeechProvider';

/** What "Listen to everything" reads first when the result has no major problems. */
export function noMajorProblemsSpeech(title: string, body: string): SpeechBlock[] {
  return [
    { id: 'good-title', text: title },
    { id: 'good-body', text: body },
  ];
}

interface NoMajorProblemsBannerProps {
  /** How many low or medium flags are still listed below. */
  remaining: number;
  /** Goes to the first of them. */
  onJump: () => void;
}

/**
 * The positive state at the top of a result. Wording rule: it says what we found, never that the
 * document is safe to sign or legally approved. The disclaimer bar stays on screen with it.
 */
export function NoMajorProblemsBanner({ remaining, onJump }: NoMajorProblemsBannerProps) {
  const { t } = useI18n();
  const titleId = useId();
  const text = t.noMajorProblems;

  return (
    <section aria-labelledby={titleId} data-risk-level="no-major-problems" className="rounded-card border border-success-fg bg-success-bg p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-success-fg" />
        <div className="min-w-0 flex-1 break-words">
          <h2 id={titleId} className="text-base font-semibold text-success-fg">
            <SpeakableText id="good-title" text={text.title} />
          </h2>
          <p className="mt-1 text-ink">
            <SpeakableText id="good-body" text={text.body} />
          </p>
          {remaining > 0 ? (
            <button
              type="button"
              onClick={onJump}
              className="mt-2 inline-flex min-h-touch items-center gap-1.5 rounded px-2 -ml-2 font-semibold text-ink underline underline-offset-4 hover:bg-surface active:bg-line focus-ring"
            >
              {text.remaining(remaining)}
              <ArrowDown aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
