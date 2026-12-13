import { isMockScenario, type MockScenario } from '../api/mock/scenarios';
import { env } from './env';

interface DevFlags {
  scenario: MockScenario | null;
  timeScale: number;
  forceIntro: boolean;
}

function readDevFlags(): DevFlags {
  const none: DevFlags = { scenario: null, timeScale: 1, forceIntro: false };
  if (!import.meta.env.DEV || typeof window === 'undefined') return none;

  const params = new URLSearchParams(window.location.search);
  const rawScenario = (params.get('mock') ?? '').trim().toUpperCase();
  const scenario = env.useMock && isMockScenario(rawScenario) ? rawScenario : null;

  const rawScale = Number(params.get('timescale'));
  const timeScale = Number.isFinite(rawScale) && rawScale > 0 ? Math.min(Math.max(rawScale, 0.02), 1) : 1;

  return { scenario, timeScale, forceIntro: params.get('intro') === '1' };
}

export const devFlags: DevFlags = readDevFlags();

export function scaled(ms: number): number {
  return Math.round(ms * devFlags.timeScale);
}
