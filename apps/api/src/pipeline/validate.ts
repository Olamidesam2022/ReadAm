import type { pdf } from 'pdf-to-img';
import { z } from 'zod';
import { AppError, MESSAGES } from '../errors.js';
import { loadFileTypeFromBuffer, loadPdf } from '../lazy.js';
import { DocType, LangSchema } from '../schemas/fields.js';

/**
 * Step 1, validate (backend tab section 3). Stops at the first failure, in this order:
 * file present and non-empty, real type by magic bytes, size, PDF page count, docType and lang.
 * (The rate limit runs earlier, as middleware.)
 */

export const MAX_FILE_MB = 10;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const MAX_PDF_PAGES = 4;

export type FileKind = 'jpeg' | 'png' | 'heic' | 'pdf';
export type ValidatedFile = { kind: FileKind; buffer: Buffer; pageCount: number };

const MIME_TO_KIND: Record<string, FileKind> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'image/heic-sequence': 'heic',
  'image/heif-sequence': 'heic',
  'application/pdf': 'pdf',
};

export async function countPdfPages(buffer: Buffer): Promise<number> {
  let doc: Awaited<ReturnType<typeof pdf>> | undefined;
  try {
    // pdfjs takes ownership of the array it gets, so give it a copy.
    const loadPdfDocument = await loadPdf();
    doc = await loadPdfDocument(new Uint8Array(buffer), { docInitParams: { verbosity: 0 } });
    return doc.length;
  } catch (cause) {
    // Corrupt, encrypted or not really a PDF.
    throw new AppError('BAD_FILE_TYPE', { cause });
  } finally {
    await doc?.destroy().catch(() => undefined);
  }
}

export async function validateFile(file: { buffer: Buffer; size: number } | undefined): Promise<ValidatedFile> {
  if (!file || !file.buffer || file.size === 0 || file.buffer.length === 0) {
    throw new AppError('BAD_FILE_TYPE');
  }

  const fileTypeFromBuffer = await loadFileTypeFromBuffer();
  const detected = await fileTypeFromBuffer(file.buffer);
  const kind = detected ? MIME_TO_KIND[detected.mime] : undefined;
  if (!kind) throw new AppError('BAD_FILE_TYPE');

  if (file.buffer.length > MAX_FILE_BYTES) {
    throw new AppError('FILE_TOO_LARGE', { message: MESSAGES.fileOver10Mb });
  }

  let pageCount = 1;
  if (kind === 'pdf') {
    pageCount = await countPdfPages(file.buffer);
    if (pageCount < 1) throw new AppError('BAD_FILE_TYPE');
    if (pageCount > MAX_PDF_PAGES) throw new AppError('FILE_TOO_LARGE', { message: MESSAGES.tooManyPages });
  }

  return { kind, buffer: file.buffer, pageCount };
}

const AnalyzeFields = z.object({ docType: DocType, lang: LangSchema });
export type AnalyzeFields = z.infer<typeof AnalyzeFields>;

export function validateAnalyzeFields(body: unknown): AnalyzeFields {
  const parsed = AnalyzeFields.safeParse(body ?? {});
  if (!parsed.success) throw new AppError('BAD_REQUEST');
  return parsed.data;
}
