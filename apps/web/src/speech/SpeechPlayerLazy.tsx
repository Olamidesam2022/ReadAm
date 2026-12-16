import { lazy, Suspense } from 'react';

const Player = lazy(() => import('./SpeechPlayer').catch(() => ({ default: () => null })));

export function SpeechPlayer() {
  return (
    <Suspense fallback={null}>
      <Player />
    </Suspense>
  );
}
