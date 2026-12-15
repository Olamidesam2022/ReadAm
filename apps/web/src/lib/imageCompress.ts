import type { CompressResult } from './imageCompress.core';

let worker: Worker | null = null;
let workerBroken = false;
let nextId = 1;

function canUseWorker(): boolean {
  return (
    !workerBroken &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof createImageBitmap === 'function'
  );
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' });
  }
  return worker;
}

function compressInWorker(blob: Blob): Promise<CompressResult> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const w = getWorker();
    const onMessage = (event: MessageEvent<{ id: number } & CompressResult>) => {
      if (event.data.id !== id) return;
      cleanup();
      const { id: _ignored, ...result } = event.data;
      resolve(result as CompressResult);
    };
    const onError = (event: ErrorEvent) => {
      cleanup();
      reject(event.error ?? new Error('Worker failed'));
    };
    function cleanup() {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    }
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, blob });
  });
}

function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => resolve(), { timeout: 500 });
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}

async function compressOnMainThread(blob: Blob): Promise<CompressResult> {
  await whenIdle();
  const core = await import('./imageCompress.core');
  return core.compressImage(blob);
}

export async function compress(blob: Blob): Promise<CompressResult> {
  if (canUseWorker()) {
    try {
      return await compressInWorker(blob);
    } catch {
      workerBroken = true;
      worker?.terminate();
      worker = null;
    }
  }
  return compressOnMainThread(blob);
}
