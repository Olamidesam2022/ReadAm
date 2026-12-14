import { Pause, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/Button';
import { PLAYER_SLOT_ID } from '../components/playerSlot';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';
import { SPEECH_RATES, useSpeech } from './SpeechProvider';

/** The bar shown while something is being read. It sits just above the disclaimer. */
export default function SpeechPlayer() {
  const { t, lang } = useI18n();
  const speech = useSpeech();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const barRef = useRef<HTMLElement>(null);
  const open = speech.status !== 'idle';

  useEffect(() => setSlot(document.getElementById(PLAYER_SLOT_ID)), []);

  // If the bar goes away while it has focus, do not drop the keyboard user at the top of the page.
  const hadFocus = useRef(false);
  useEffect(() => {
    if (open || !hadFocus.current) return;
    hadFocus.current = false;
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('[data-listen-all]')?.focus({ preventScroll: true });
  }, [open]);

  if (!slot) return null;
  const statusText = speech.status === 'paused' ? t.speech.paused : speech.status === 'finished' ? t.speech.finished : t.speech.reading;
  const notes = [speech.missingVoice ? t.speech.noVoice : null, lang === 'pcm' ? t.speech.pidginNote : null].filter(Boolean);

  return createPortal(
    <>
      <p role="status" className="sr-only">
        {open ? statusText : ''}
      </p>
      {open ? (
        <section
          ref={barRef}
          aria-label={t.speech.player}
          onFocus={() => {
            hadFocus.current = true;
          }}
          onBlur={(event) => {
            if (event.relatedTarget) hadFocus.current = false;
          }}
          className="border-t border-line bg-surface"
        >
          <div className="mx-auto flex max-w-results flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <p aria-hidden="true" className="w-full text-sm font-medium text-success-fg sm:w-auto sm:min-w-[9rem]">
              {statusText}
            </p>
            <div className="flex gap-2">
              {speech.status === 'paused' ? (
                <Button icon={<Play aria-hidden="true" className="size-4" />} onClick={speech.resume} className="!px-3 !text-sm">
                  {t.speech.resume}
                </Button>
              ) : (
                <Button
                  icon={<Pause aria-hidden="true" className="size-4" />}
                  onClick={speech.status === 'finished' ? undefined : speech.pause}
                  softDisabled={speech.status === 'finished'}
                  className="!px-3 !text-sm"
                >
                  {t.speech.pause}
                </Button>
              )}
              <Button variant="secondary" icon={<Square aria-hidden="true" className="size-4" />} onClick={speech.stop} className="!px-3 !text-sm">
                {t.speech.stop}
              </Button>
            </div>
            <div role="group" aria-label={t.speech.speed} className="flex gap-1">
              {SPEECH_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={speech.rate === rate}
                  aria-label={t.speech.speedOption(rate)}
                  onClick={() => speech.setRate(rate)}
                  className={cn(
                    'min-h-touch min-w-touch rounded border px-2 text-sm font-medium focus-ring',
                    speech.rate === rate ? 'border-primary bg-success-bg text-success-fg' : 'border-line bg-surface text-ink hover:bg-sand active:bg-line',
                  )}
                >
                  {rate}x
                </button>
              ))}
            </div>
            {notes.length > 0 ? <p className="w-full text-xs text-muted">{notes.join(' ')}</p> : null}
          </div>
        </section>
      ) : null}
    </>,
    slot,
  );
}
