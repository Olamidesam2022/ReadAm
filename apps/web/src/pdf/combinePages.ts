import { compress } from '../lib/imageCompress';

/**
 * Several page photos as one PDF (/api/analyze takes one file). Pages are sized at half the
 * photo's pixels in points because the API renders PDFs at scale 2, so nothing loses resolution.
 */

const BACKEND_RENDER_SCALE = 2;

export type CombineResult = { ok: true; blob: Blob } | { ok: false; reason: 'decode' | 'size' };

async function jpegBytes(blob: Blob): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  const result = await compress(blob);
  if (!result.ok) return null;
  const scale = Math.min(1, 2000 / Math.max(result.originalWidth, result.originalHeight));
  return {
    bytes: new Uint8Array(await result.blob.arrayBuffer()),
    width: Math.max(1, Math.round(result.originalWidth * scale)),
    height: Math.max(1, Math.round(result.originalHeight * scale)),
  };
}

export async function combinePages(images: readonly Blob[], maxBytes: number): Promise<CombineResult> {
  const pages = [];
  for (const image of images) {
    const page = await jpegBytes(image);
    if (!page) return { ok: false, reason: 'decode' };
    pages.push(page);
  }
  // Rough check before building: the PDF is the JPEGs plus a few KB.
  if (pages.reduce((sum, page) => sum + page.bytes.length, 0) > maxBytes) return { ok: false, reason: 'size' };

  const { jsPDF } = await import('jspdf');
  let pdf: InstanceType<typeof jsPDF> | null = null;
  for (const page of pages) {
    const size: [number, number] = [page.width / BACKEND_RENDER_SCALE, page.height / BACKEND_RENDER_SCALE];
    const orientation = size[0] > size[1] ? 'landscape' : 'portrait';
    if (!pdf) pdf = new jsPDF({ unit: 'pt', format: size, orientation, compress: true });
    else pdf.addPage(size, orientation);
    pdf.addImage(page.bytes, 'JPEG', 0, 0, size[0], size[1], undefined, 'NONE');
  }
  if (!pdf) return { ok: false, reason: 'decode' };
  // No names or dates in the file's properties.
  pdf.setProperties({ title: 'Document', creator: 'ReadAm' });
  const blob = pdf.output('blob');
  return blob.size > maxBytes ? { ok: false, reason: 'size' } : { ok: true, blob };
}
