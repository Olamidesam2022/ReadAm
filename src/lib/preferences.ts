import type { Lang } from '../api/schemas';

const LANG_KEY = 'readam.lang';
const INTRO_KEY = 'readam.introSeen';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be disabled (private mode); preferences are optional.
  }
}

export function loadLang(): Lang {
  return read(LANG_KEY) === 'pcm' ? 'pcm' : 'en';
}

export function saveLang(lang: Lang): void {
  write(LANG_KEY, lang);
}

export function hasSeenIntro(): boolean {
  return read(INTRO_KEY) === '1';
}

export function markIntroSeen(): void {
  write(INTRO_KEY, '1');
}
