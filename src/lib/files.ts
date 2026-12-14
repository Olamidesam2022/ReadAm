import { compress } from './imageCompress';

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const MAX_RAW_IMAGE_BYTES = MAX_UPLOAD_BYTES; // before compression
export const MAX_PDF_PAGES = 10;
const MIN_LONG_EDGE = 600;
const MIN_SHORT_EDGE = 300;

export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.pdf,.heic,.heif,image/jpeg,image/png,application/pdf,image/heic,image/heif';

export type FileErrorCode = 'type' | 'size' | 'pages' | 'corrupt' | 'camera' | 'small' | 'missing';
export type FileKind = 'image' | 'pdf' | 'heic';

export interface PreparedFile {
  id: string;
  name: string;
  uploadName: string;
  kind: FileKind;
  blob: Blob;
  originalSize: number;
  previewUrl: string | null;
}

export type PrepareResult = { ok: true; file: PreparedFile } | { ok: false, code: FileErrorCode };

function extension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function detectKind(file: File): FileKind | null {
  const type = file.type.toLowerCase();
  const ext = extension(file.name);
  if (type === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (type === 'image/heic' || type === 'image/heif' || ext === 'heic' || ext === 'heif') return 'heic';
  if (type === 'image/jpeg' || type === 'image/png' || ['jpg', 'jpeg', 'png'].includes(ext)) return 'image';
  return null;
}

async function readHead(file: Blob, bytes: number): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, bytes).arrayBuffer());
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

// Heuristic page count without a PDF library. Returns null when unsure; the server checks again.
// Edited or re-saved PDFs append new revisions that repeat old objects, so raw matches over-count:
// prefer the root page tree's /Count from the latest revision, else count unique page object numbers.
export function countPdfPagesInText(text: string): number | null {
  let rootCount: number | null = null;
  const pageObjectIds = new Set<string>();

  for (const match of text.matchAll(/(\d+)\s+\d+\s+obj\b([\s\S]*?)\bendobj\b/g)) {
    const id = match[1] ?? '';
    const dict = (match[2] ?? '').split(/\bstream\b/)[0] ?? '';
    if (/\/Type\s*\/Pages(?![a-zA-Z])/.test(dict)) {
      const count = /\/Count\s+(\d+)/.exec(dict);
      if (count && !/\/Parent\b/.test(dict)) rootCount = Number(count[1]);
    } else if (/\/Type\s*\/Page(?![a-zA-Z])/.test(dict)) {
      pageObjectIds.add(id);
    }
  }

  if (rootCount !== null && rootCount > 0) return rootCount;
  return pageObjectIds.size > 0 ? pageObjectIds.size : null;
}

export async function countPdfPages(file: Blob): Promise<number | null> {
  return countPdfPagesInText(new TextDecoder('latin1').decode(await file.arrayBuffer()));
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function jpgName(name: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name || 'document'}.jpg`;
}

export async function prepareFile(file: File, maxBytes = MAX_UPLOAD_BYTES): Promise<PrepareResult> {
  const kind = detectKind(file);
  if (!kind) return { ok: false, code: 'type' };
  if (file.size === 0) return { ok: false, code: 'corrupt' };

  if (kind === 'pdf') {
    if (file.size > maxBytes) return { ok: false, code: 'size' };
    const head = await readHead(file, 1024);
    if (!ascii(head, 0, head.length).includes('%PDF-')) return { ok: false, code: 'corrupt' };
    const pages = await countPdfPages(file);
    if (pages !== null && pages > MAX_PDF_PAGES) return { ok: false, code: 'pages' };
    return {
      ok: true,
      file: { id: makeId(), name: file.name, uploadName: file.name, kind, blob: file, originalSize: file.size, previewUrl: null },
    };
  }

  if (kind === 'heic') {
    // Most browsers cannot decode HEIC, so it is sent as it is.
    if (file.size > maxBytes) return { ok: false, code: 'size' };
    const head = await readHead(file, 12);
    if (head.length < 12 || ascii(head, 4, 8) !== 'ftyp') return { ok: false, code: 'corrupt' };
    return {
      ok: true,
      file: {
        id: makeId(),
        name: file.name,
        uploadName: file.name,
        kind,
        blob: file,
        originalSize: file.size,
        previewUrl: URL.createObjectURL(file),
      },
    };
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) return { ok: false, code: 'size' };
  const result = await compress(file);
  if (!result.ok) return { ok: false, code: 'corrupt' };

  const longEdge = Math.max(result.originalWidth, result.originalHeight);
  const shortEdge = Math.min(result.originalWidth, result.originalHeight);
  if (longEdge < MIN_LONG_EDGE || shortEdge < MIN_SHORT_EDGE) return { ok: false, code: 'small' };

  // Keep the original if it was already a small JPEG that compression made bigger.
  const useOriginal = file.type === 'image/jpeg' && file.size <= result.blob.size && longEdge <= 2000;
  const blob = useOriginal ? file : result.blob;
  if (blob.size > maxBytes) return { ok: false, code: 'size' };

  return {
    ok: true,
    file: {
      id: makeId(),
      name: file.name,
      uploadName: useOriginal ? file.name : jpgName(file.name),
      kind,
      blob,
      originalSize: file.size,
      previewUrl: URL.createObjectURL(blob),
    },
  };
}
