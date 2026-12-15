import { Loader2 } from 'lucide-react';
import type { Lang } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

interface LanguageToggleProps {
  onChange: (lang: Lang) => void;
  pending: Lang | null;
}

const LANGS: Lang[] = ['en', 'pcm'];

export function LanguageToggle({ onChange, pending }: LanguageToggleProps) {
  const { lang, t } = useI18n();
  return (
    <div role="group" aria-label={t.langToggleLabel} className="inline-flex rounded border border-line bg-surface p-0.5">
      {LANGS.map((option) => {
        const active = lang === option;
        const loading = pending === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            aria-busy={loading || undefined}
            disabled={pending !== null}
            onClick={() => {
              if (!active) onChange(option);
            }}
            className={cn(
              'inline-flex min-h-touch items-center gap-1.5 rounded-sm px-3 text-sm font-medium transition-colors focus-ring',
              active ? 'bg-primary text-white' : 'text-ink hover:bg-sand active:bg-line',
              pending !== null && !active && 'cursor-wait text-muted',
            )}
          >
            {loading ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : null}
            {t.langName[option]}
          </button>
        );
      })}
    </div>
  );
}
