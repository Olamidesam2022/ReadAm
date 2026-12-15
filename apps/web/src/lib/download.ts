import { devFlags } from './devFlags';

/** Saves a file made in the browser. Throws if the browser refuses. */
export function downloadBlob(blob: Blob, fileName: string): void {
  if (devFlags.scenario === 'DOWNLOAD_FAIL') throw new Error('Simulated download failure');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start reading the file before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
