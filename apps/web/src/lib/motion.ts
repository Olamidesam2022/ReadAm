import type { CSSProperties } from 'react';

/** For an element with the "rise-in" class (see index.css): when it rises into view, in ms. */
export function riseDelay(ms: number): CSSProperties {
  return { '--rise-delay': `${ms}ms` } as CSSProperties;
}

/** The gap between parts of a screen that rise in one after another. */
export const RISE_STEP_MS = 90;
