interface DevFlags {
  timeScale: number;
  forceIntro: boolean;
}

/** URL flags for `npm run dev` only; production builds always get the defaults. */
function readDevFlags(): DevFlags {
  const none: DevFlags = { timeScale: 1, forceIntro: false };
  if (!import.meta.env.DEV || typeof window === 'undefined') return none;

  const params = new URLSearchParams(window.location.search);
  const rawScale = Number(params.get('timescale'));
  const timeScale = Number.isFinite(rawScale) && rawScale > 0 ? Math.min(Math.max(rawScale, 0.02), 1) : 1;

  return { timeScale, forceIntro: params.get('intro') === '1' };
}

export const devFlags: DevFlags = readDevFlags();

export function scaled(ms: number): number {
  return Math.round(ms * devFlags.timeScale);
}
