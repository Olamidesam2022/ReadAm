import { compressImage, type CompressResult } from './imageCompress.core';

interface WorkerRequest {
  id: number;
  blob: Blob;
}

type WorkerResponse = { id: number } & CompressResult;

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

scope.onmessage = (event) => {
  const { id, blob } = event.data;
  compressImage(blob)
    .then((result) => scope.postMessage({ id, ...result }))
    .catch(() => scope.postMessage({ id, ok: false, reason: 'decode' }));
};
