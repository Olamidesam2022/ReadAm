import { AppError } from '../errors.js';
import { loadHeicConvert, loadPdf, loadSharp } from '../lazy.js';
import type { ValidatedFile } from './validate.js';

/**
 * Step 2, normalise (backend tab section 4): HEIC and PDF pages become JPEG, EXIF rotation is applied,
 * and the long edge is capped at 2000 px at JPEG quality 85. Page order is kept. Nothing touches disk.
 */

export const MAX_EDGE_PX = 2000;
export const JPEG_QUALITY = 85;
const PDF_RENDER_SCALE = 2; // about 144 dpi, readable for the model and under the 2000 px cap for A4

async function toJpeg(input: Buffer): Promise<Buffer> {
  const sharp = await loadSharp();
  return sharp(input, { failOn: 'error' })
    .rotate() // applies the EXIF orientation, then drops it
    .flatten({ background: '#ffffff' }) // transparent PNGs become white, not black
    .resize({ width: MAX_EDGE_PX, height: MAX_EDGE_PX, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
}

/**
 * Variance of the Laplacian on a greyscale copy: low values mean few sharp edges, so a blurry photo.
 * The kernel output is offset by 128 so negative responses are not clipped to zero.
 */
export async function blurScore(jpeg: Buffer): Promise<number> {
  const sharp = await loadSharp();
  const stats = await sharp(jpeg)
    .greyscale()
    .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
    .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0], offset: 128 })
    .stats();
  const stdev = stats.channels[0]?.stdev ?? 0;
  return stdev * stdev;
}

export async function normalise(file: ValidatedFile, options: { blurThreshold: number }): Promise<Buffer[]> {
  try {
    if (file.kind === 'pdf') {
      const pages: Buffer[] = [];
      const pdf = await loadPdf();
      const doc = await pdf(new Uint8Array(file.buffer), { scale: PDF_RENDER_SCALE, docInitParams: { verbosity: 0 } });
      try {
        for await (const png of doc) pages.push(await toJpeg(png));
      } finally {
        await doc.destroy().catch(() => undefined);
      }
      return pages;
    }

    const source =
      file.kind === 'heic'
        ? Buffer.from(await (await loadHeicConvert())({ buffer: new Uint8Array(file.buffer), format: 'JPEG', quality: 0.92 }))
        : file.buffer;
    const jpeg = await toJpeg(source);

    if (options.blurThreshold > 0 && (await blurScore(jpeg)) < options.blurThreshold) {
      throw new AppError('UNREADABLE_IMAGE');
    }
    return [jpeg];
  } catch (err) {
    if (err instanceof AppError) throw err;
    // The magic bytes looked right but the content could not be decoded: a corrupt file.
    throw new AppError('BAD_FILE_TYPE', { cause: err });
  }
}
