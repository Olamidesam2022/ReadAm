import { lazy, Suspense } from 'react';

// Reading aloud is an extra: if its code cannot be loaded, the result must still show.
const Player = lazy(() => import('./SpeechPlayer').catch(() => ({ default: () => null })));

export function SpeechPlayer() {
  return (
    <Suspense fallback={null}>
      <Player />
    </Suspense>
  );
}
