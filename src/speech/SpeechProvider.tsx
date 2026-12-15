import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '../components/Toast';
import { devFlags } from '../lib/devFlags';
import { useI18n } from '../lib/i18n';
import { splitSentences } from './sentences';

type Engine = typeof import('./engine');

function speechSupported(): boolean {
  if (devFlags.scenario === 'SPEECH_UNSUPPORTED') return false;
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/** A piece of text on the page. `id` must match the <SpeakableText> that shows it. */
export interface SpeechBlock {
  id: string;
  text: string;
}

export type SpeechStatus = 'idle' | 'speaking' | 'paused' | 'finished';
export type SpeechRate = 0.8 | 1 | 1.2;
export const SPEECH_RATES: readonly SpeechRate[] = [0.8, 1, 1.2];

interface Sentence {
  blockId: string;
  index: number;
  text: string;
}

interface SpeechApi {
  supported: boolean;
  status: SpeechStatus;
  /** Which button started the reading. */
  sourceId: string | null;
  current: Sentence | null;
  rate: SpeechRate;
  missingVoice: boolean;
  play: (sourceId: string, blocks: readonly SpeechBlock[]) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  setRate: (rate: SpeechRate) => void;
}

const noop = () => undefined;
const SpeechContext = createContext<SpeechApi>({
  supported: false,
  status: 'idle',
  sourceId: null,
  current: null,
  rate: 1,
  missingVoice: false,
  play: noop,
  pause: noop,
  resume: noop,
  stop: noop,
  setRate: noop,
});

export function useSpeech(): SpeechApi {
  return useContext(SpeechContext);
}

const FINISHED_MS = 2500;

/** Reading stops and resets whenever `resetKey` changes, e.g. when the text is translated. */
export function SpeechProvider({ resetKey, children }: { resetKey: string; children: ReactNode }) {
  const { t } = useI18n();
  const toast = useToast();
  const [supported] = useState(speechSupported);
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [current, setCurrent] = useState<Sentence | null>(null);
  const [rate, setRateState] = useState<SpeechRate>(1);
  const [missingVoice, setMissingVoice] = useState(false);

  const queue = useRef<Sentence[]>([]);
  const position = useRef(0);
  const rateRef = useRef<SpeechRate>(1);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const cancelRef = useRef<() => void>(noop);
  /** Goes up on every play, pause or stop, so a slow voice list cannot restart old speech. */
  const session = useRef(0);
  const finishTimer = useRef(0);
  const errorText = useRef(t.speech.error);
  errorText.current = t.speech.error;

  const silence = useCallback(() => {
    session.current += 1;
    window.clearTimeout(finishTimer.current);
    cancelRef.current();
    cancelRef.current = noop;
  }, []);

  const stop = useCallback(() => {
    silence();
    queue.current = [];
    position.current = 0;
    setStatus('idle');
    setSourceId(null);
    setCurrent(null);
  }, [silence]);

  const loadEngine = useCallback(async () => {
    engineRef.current ??= await import('./engine');
    return engineRef.current;
  }, []);

  const speakFrom = useCallback(
    (index: number) => {
      position.current = index;
      const sentence = queue.current[index];
      const engine = engineRef.current;
      if (!sentence || !engine) {
        setCurrent(null);
        setStatus('finished');
        finishTimer.current = window.setTimeout(stop, FINISHED_MS);
        return;
      }
      setCurrent(sentence);
      cancelRef.current = engine.speak(sentence.text.trim(), voiceRef.current, rateRef.current, {
        onEnd: () => speakFrom(index + 1),
        onError: () => {
          stop();
          toast.show('error', errorText.current);
        },
      });
    },
    [stop, toast],
  );

  const play = useCallback(
    (source: string, blocks: readonly SpeechBlock[]) => {
      if (!supported) return;
      silence();
      queue.current = blocks.flatMap((block) =>
        splitSentences(block.text).map((text, index) => ({ blockId: block.id, index, text })),
      );
      setSourceId(source);
      setStatus('speaking');
      setCurrent(null);
      const mine = session.current;
      const begin = (engine: Engine, voices: SpeechSynthesisVoice[]) => {
        if (mine !== session.current) return;
        voiceRef.current = engine.pickVoice(voices);
        setMissingVoice(voiceRef.current === null);
        speakFrom(0);
      };
      // Start straight away when everything is there: iOS only allows speech inside the tap itself.
      const known = window.speechSynthesis.getVoices();
      if (engineRef.current && known.length > 0) {
        begin(engineRef.current, known);
        return;
      }
      loadEngine()
        .then(async (engine) => begin(engine, await engine.loadVoices()))
        .catch(() => {
          if (mine !== session.current) return;
          stop();
          toast.show('error', errorText.current);
        });
    },
    [supported, silence, speakFrom, loadEngine, stop, toast],
  );

  // The browser's own pause is unreliable on Android, so pausing stops and resuming repeats the sentence.
  const pause = useCallback(() => {
    silence();
    setStatus('paused');
  }, [silence]);

  const resume = useCallback(() => {
    silence();
    setStatus('speaking');
    speakFrom(position.current);
  }, [silence, speakFrom]);

  const setRate = useCallback(
    (next: SpeechRate) => {
      rateRef.current = next;
      setRateState(next);
      if (status === 'speaking' && queue.current.length > 0) {
        silence();
        speakFrom(position.current);
      }
    },
    [status, silence, speakFrom],
  );

  useEffect(() => stop, [resetKey, stop]);

  useEffect(() => {
    if (!supported) return undefined;
    window.speechSynthesis.getVoices(); // starts loading the voice list
    loadEngine().catch(() => undefined); // ready before the first tap
    window.addEventListener('pagehide', stop);
    return () => window.removeEventListener('pagehide', stop);
  }, [supported, stop, loadEngine]);

  const api = useMemo(
    () => ({ supported, status, sourceId, current, rate, missingVoice, play, pause, resume, stop, setRate }),
    [supported, status, sourceId, current, rate, missingVoice, play, pause, resume, stop, setRate],
  );
  return <SpeechContext.Provider value={api}>{children}</SpeechContext.Provider>;
}
