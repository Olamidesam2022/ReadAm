import { devFlags } from '../lib/devFlags';

const normalise = (lang: string) => lang.toLowerCase().replace('_', '-');

/** Nigerian English first, then British, then any English voice. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (devFlags.scenario === 'SPEECH_NO_VOICE') return null;
  const byLang = (prefix: string) => voices.find((voice) => normalise(voice.lang).startsWith(prefix));
  return byLang('en-ng') ?? byLang('en-gb') ?? byLang('en') ?? null;
}

const VOICE_WAIT_MS = 1000;

/** Some browsers load voices after the page. Waits briefly, then carries on with whatever there is. */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const ready = synth.getVoices();
  if (ready.length > 0) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer);
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    const timer = window.setTimeout(finish, VOICE_WAIT_MS);
    synth.addEventListener?.('voiceschanged', finish);
  });
}

const START_TIMEOUT_MS = 6000;

// Chrome drops the end event if the utterance is garbage-collected while it is being spoken.
const keepAlive = new Set<SpeechSynthesisUtterance>();

export interface SpeakHandlers {
  onEnd: () => void;
  onError: () => void;
}

/** Speaks one short piece of text. The returned function cancels it without calling any handler. */
export function speak(text: string, voice: SpeechSynthesisVoice | null, rate: number, handlers: SpeakHandlers): () => void {
  const synth = window.speechSynthesis;
  let settled = false;
  let watchdog = 0;
  const settle = (callback?: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(watchdog);
    keepAlive.clear();
    callback?.();
  };

  if (devFlags.scenario === 'SPEECH_ERROR') {
    watchdog = window.setTimeout(() => settle(handlers.onError), 300);
    return () => settle();
  }

  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? 'en-GB';
  utterance.rate = rate;
  utterance.onstart = () => window.clearTimeout(watchdog);
  utterance.onend = () => settle(handlers.onEnd);
  utterance.onerror = () => settle(handlers.onError);

  keepAlive.add(utterance);

  if (synth.speaking || synth.pending || synth.paused) synth.cancel();
  synth.resume();
  synth.speak(utterance);
  // Some devices have no speech engine and never say so.
  watchdog = window.setTimeout(() => {
    if (settled) return;
    settle(handlers.onError);
    synth.cancel();
  }, START_TIMEOUT_MS);

  return () => {
    settle();
    synth.cancel();
  };
}
