/**
 * Heavy dependencies (native image code, pdf.js, the HEIC decoder, the Gemini SDK) are loaded on
 * first use instead of at startup, so the server binds its port within seconds on a small instance.
 * server.ts warms them up in the background right after listen(), so the first upload is not slow.
 */

import type convertHeic from 'heic-convert';

let sharpModule: Promise<typeof import('sharp')> | undefined;
let pdfModule: Promise<typeof import('pdf-to-img')> | undefined;
let heicModule: Promise<{ default: typeof convertHeic }> | undefined;
let fileTypeModule: Promise<typeof import('file-type')> | undefined;

export const loadSharp = async () => (await (sharpModule ??= import('sharp'))).default;
export const loadPdf = async () => (await (pdfModule ??= import('pdf-to-img'))).pdf;
export const loadHeicConvert = async () => (await (heicModule ??= import('heic-convert') as Promise<{ default: typeof convertHeic }>)).default;
export const loadFileTypeFromBuffer = async () => (await (fileTypeModule ??= import('file-type'))).fileTypeFromBuffer;

/** Loads every heavy module once. Resolves to the names that failed to load (empty when all loaded). */
export async function warmUp(): Promise<string[]> {
  const loaders = { sharp: loadSharp, 'pdf-to-img': loadPdf, 'heic-convert': loadHeicConvert, 'file-type': loadFileTypeFromBuffer };
  const results = await Promise.allSettled(Object.values(loaders).map((load) => load()));
  return Object.keys(loaders).filter((_, i) => results[i]?.status === 'rejected');
}
