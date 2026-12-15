import { useEffect, useMemo, useRef } from 'react';
import { scrollToElement } from '../lib/scroll';
import { splitSentences } from './sentences';
import { useSpeech } from './SpeechProvider';

/** Plain text that highlights the sentence being read and keeps it on screen. */
export function SpeakableText({ id, text }: { id: string; text: string }) {
  const { current } = useSpeech();
  const activeRef = useRef<HTMLElement>(null);
  const activeIndex = current?.blockId === id ? current.index : -1;
  const sentences = useMemo(() => (activeIndex >= 0 ? splitSentences(text) : null), [activeIndex, text]);

  useEffect(() => {
    const element = activeRef.current;
    if (activeIndex < 0 || !element) return;
    const box = element.getBoundingClientRect();
    const hidden = box.top < 16 || box.bottom > window.innerHeight * 0.75; // the player sits at the bottom
    if (!hidden) return;
    scrollToElement(element, 'center');
  }, [activeIndex]);

  if (!sentences) return <>{text}</>;
  return (
    <>
      {sentences.map((sentence, index) =>
        index === activeIndex ? (
          <mark key={index} ref={activeRef} data-speaking="" className="rounded-sm bg-success-bg text-success-fg">
            {sentence}
          </mark>
        ) : (
          <span key={index}>{sentence}</span>
        ),
      )}
    </>
  );
}
