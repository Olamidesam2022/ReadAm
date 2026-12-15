export const MAX_EDGE = 2000;
export const JPEG_QUALITY = 0.85;
export const TARGET_BYTES = 2 * 1024 * 1024;
const QUALITY_STEPS = [JPEG_QUALITY, 0.75, 0.65, 0.55];

export interface CompressOk {
  ok: true;
  blob: Blob;
  originalWidth: number;
  originalHeight: number;
}

export interface CompressFail {
  ok: false;
  reason: 'decode' | 'encode';
}

export type CompressResult = CompressOk | CompressFail;

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function decodeWithBitmap(blob: Blob): Promise<Decoded> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await createImageBitmap(blob);
  }
  return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
}

async function decodeWithImageElement(blob: Blob): Promise<Decoded> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function encode(canvas: AnyCanvas, quality: number): Promise<Blob | null> {
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type: 'image/jpeg', quality }).catch(() => null);
  }
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', quality));
}

export async function compressImage(blob: Blob): Promise<CompressResult> {
  let decoded: Decoded;
  try {
    decoded =
      typeof createImageBitmap === 'function' ? await decodeWithBitmap(blob) : await decodeWithImageElement(blob);
  } catch {
    return { ok: false, reason: 'decode' };
  }

  const { width, height } = decoded;
  if (!width || !height) {
    decoded.close();
    return { ok: false, reason: 'decode' };
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = makeCanvas(targetW, targetH);
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!ctx) {
    decoded.close();
    return { ok: false, reason: 'encode' };
  }
  // White background so transparent PNGs do not turn black as JPEG.
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(decoded.source, 0, 0, targetW, targetH);
  decoded.close();

  let best: Blob | null = null;
  for (const quality of QUALITY_STEPS) {
    const out = await encode(canvas, quality);
    if (!out) continue;
    best = out;
    if (out.size <= TARGET_BYTES) break;
  }
  if (!best) return { ok: false, reason: 'encode' };
  return { ok: true, blob: best, originalWidth: width, originalHeight: height };
}
