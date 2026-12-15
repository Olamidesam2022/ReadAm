import { AlertCircle, Camera, FileUp, ImagePlus, Loader2, Upload, X } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type DragEvent } from 'react';
import { ACCEPT_ATTR, canBePage, type FileErrorCode, type PreparedFile } from '../lib/files';
import { MAX_PAGES } from '../lib/limits';
import { cn } from '../lib/cn';
import { formatBytes } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { SlotError } from '../state/compareFlow';
import { Button } from './Button';
import { FileThumb } from './FileThumb';
import { ProgressBar } from './ProgressBar';
import { WaitNotice } from './WaitNotice';

export const FILE_ERROR_ID = 'file-error';

type CameraPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

// Read ahead of time so the click handler stays synchronous: browsers only open pickers inside a user gesture.
function useCameraPermission(): CameraPermission {
  const [state, setState] = useState<CameraPermission>('unknown');
  useEffect(() => {
    let status: PermissionStatus | null = null;
    let cancelled = false;
    const update = () => {
      if (status && !cancelled) setState(status.state as CameraPermission);
    };
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((result) => {
        status = result;
        update();
        result.addEventListener('change', update);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      status?.removeEventListener('change', update);
    };
  }, []);
  return state;
}

export interface DropzoneHandle {
  focus: () => void;
  openCamera: () => void;
}

interface DropzoneProps {
  file: PreparedFile | null;
  preparing: boolean;
  error: FileErrorCode | SlotError | null;
  uploading: boolean;
  uploadProgress: number;
  disabled: boolean;
  onFile: (file: File) => void;
  onRemove: () => void;
  onCameraDenied: () => void;
  /** Left out when the screen has its own cancel button. */
  onCancelUpload?: () => void;
  /** Must be different for each dropzone on the page. */
  idPrefix?: string;
  headingLevel?: 'h2' | 'h3';
  /** Id of a heading to read before this one, such as "Document 2". */
  groupLabelId?: string;
  formats?: string;
  /** Replaces the standard message for `error`. */
  errorText?: string;
  /** Explain a slow upload under the progress bar. Off where the screen explains it once for every file. */
  showWaitNotice?: boolean;
  /** Page photos sent as one PDF. When set, `onFiles` is used instead of `onFile`. */
  pages?: PreparedFile[];
  onFiles?: (files: File[], append: boolean) => void;
  onRemovePage?: (id: string) => void;
}

export const Dropzone = forwardRef<DropzoneHandle, DropzoneProps>(function Dropzone(
  {
    file,
    preparing,
    error,
    uploading,
    uploadProgress,
    disabled,
    onFile,
    onRemove,
    onCameraDenied,
    onCancelUpload,
    idPrefix = 'file',
    headingLevel: Heading = 'h2',
    groupLabelId,
    formats,
    errorText,
    showWaitNotice = true,
    pages = [],
    onFiles,
    onRemovePage,
  },
  ref,
) {
  const { t } = useI18n();
  const errorId = `${idPrefix}-error`;
  const formatsId = `${idPrefix}-formats`;
  const headingId = `${idPrefix}-heading`;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonRef = useRef<HTMLButtonElement>(null);
  const [dragDepth, setDragDepth] = useState(0);
  /** Set just before a picker opens to add a page, so its answer is added rather than replacing. */
  const appendRef = useRef(false);
  const multiPage = onFiles !== undefined;
  const canAddPage = multiPage && pages.length > 0 && pages.length < MAX_PAGES && pages.every(canBePage);
  const cameraPermission = useCameraPermission();
  const dragOver = dragDepth > 0 && !disabled;

  const openFilePicker = (append = false) => {
    appendRef.current = append;
    fileInputRef.current?.click();
  };

  const openCamera = (append = false) => {
    if (cameraPermission === 'denied') {
      onCameraDenied();
      openFilePicker(append);
      return;
    }
    appendRef.current = append;
    cameraInputRef.current?.click();
  };

  useImperativeHandle(ref, () => ({
    focus: () => (removeButtonRef.current ?? uploadButtonRef.current)?.focus(),
    openCamera: () => openCamera(false),
  }));

  useEffect(() => {
    const prevent = (event: globalThis.DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  const take = (list: FileList | null, append = false) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    if (onFiles) onFiles(files, append);
    else if (files[0]) onFile(files[0]);
  };

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDragDepth((depth) => depth + 1);
  };
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    setDragDepth((depth) => Math.max(0, depth - 1));
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragDepth(0);
    if (!disabled) take(event.dataTransfer.files, canAddPage);
  };

  const describedBy = [error ? errorId : null, formatsId].filter(Boolean).join(' ');

  let body;
  if (uploading && file) {
    body = (
      <div className="w-full">
        <div className="flex items-center gap-3">
          <FileThumb file={file} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-sm text-muted">
              {t.uploading} {uploadProgress}%
            </p>
          </div>
        </div>
        <div className="mt-3">
          <ProgressBar value={uploadProgress} label={t.uploading} />
        </div>
        {showWaitNotice ? <WaitNotice uploading className="mt-3" /> : null}
        {onCancelUpload ? (
          <div className="mt-2 flex justify-end">
            <Button variant="ghost" onClick={onCancelUpload}>
              {t.cancelUpload}
            </Button>
          </div>
        ) : null}
      </div>
    );
  } else if (preparing) {
    body = (
      <p className="flex items-center gap-3 py-4 text-muted" role="status">
        <Loader2 aria-hidden="true" className="size-5 text-primary motion-safe:animate-spin" />
        {pages.length > 0 && multiPage ? t.pages.combining : t.preparingFile}
      </p>
    );
  } else if (file && multiPage && pages.length > 1) {
    body = (
      <div className="w-full">
        <p className="font-medium">
          {t.pages.count(pages.length)} · {formatBytes(file.blob.size, t)}
        </p>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {pages.map((page, index) => (
            <li key={page.id} className="flex items-center gap-3">
              <FileThumb file={page} size="lg" />
              <span className="min-w-0 flex-1 font-medium">{t.pages.pageLabel(index + 1)}</span>
              <button
                ref={index === 0 ? removeButtonRef : undefined}
                type="button"
                onClick={() => onRemovePage?.(page.id)}
                disabled={disabled}
                aria-label={t.pages.removePage(index + 1)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface hover:bg-sand active:bg-line disabled:cursor-not-allowed disabled:opacity-60 focus-ring"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ol>
      </div>
    );
  } else if (file) {
    const compressed = file.blob.size < file.originalSize;
    body = (
      <div className="flex w-full items-center gap-3">
        <FileThumb file={file} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium" title={file.name}>
            {file.name}
          </p>
          <p className="text-sm text-muted">
            {formatBytes(file.blob.size, t)}
            {compressed ? ` (${t.compressedFrom(formatBytes(file.originalSize, t))})` : ''}
          </p>
        </div>
        <button
          ref={removeButtonRef}
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={t.removeFile(file.name)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded border border-line bg-surface hover:border-line-strong hover:bg-sand active:bg-line disabled:cursor-not-allowed disabled:opacity-60 focus-ring"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    );
  } else {
    body = (
      <div className="flex w-full flex-col items-center text-center">
        <span
          className={cn(
            'inline-flex size-12 items-center justify-center rounded-full',
            dragOver ? 'bg-primary text-white' : 'bg-success-bg text-success-fg',
          )}
        >
          <Upload aria-hidden="true" className="size-6" />
        </span>
        <p className="mt-3 font-medium" aria-live="polite">
          {dragOver ? t.dropHere : t.dropzoneHint}
        </p>
        <div className={cn('mt-4 flex w-full flex-col gap-2 sm:w-auto sm:flex-row', dragOver && 'invisible')}>
          <Button
            variant="primary"
            icon={<Camera aria-hidden="true" className="size-5" />}
            onClick={() => openCamera(false)}
            disabled={disabled}
            aria-describedby={describedBy}
          >
            {t.takePhoto}
          </Button>
          <Button
            ref={uploadButtonRef}
            variant="secondary"
            icon={<FileUp aria-hidden="true" className="size-5" />}
            onClick={() => openFilePicker(false)}
            disabled={disabled}
            aria-describedby={describedBy}
          >
            {t.uploadFile}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby={groupLabelId ? `${groupLabelId} ${headingId}` : headingId}>
      <Heading id={headingId} className="mb-3 text-base font-semibold">
        {t.fileLegend}
      </Heading>
      {/* Not focusable on purpose: keyboard users use the buttons inside (no nested interactive elements). */}
      <div
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onClick={(event) => {
          if (!file && !preparing && !disabled && event.target === event.currentTarget) openFilePicker();
        }}
        className={cn(
          'flex min-h-[11rem] items-center rounded-card border-2 border-dashed p-4 transition-colors sm:p-6',
          dragOver
            ? 'border-primary bg-success-bg'
            : error
              ? 'border-high-fg bg-surface'
              : file
                ? 'border-solid border-line bg-surface'
                : 'cursor-pointer border-line-strong bg-surface hover:border-primary',
        )}
      >
        {body}
      </div>
      {canAddPage && !uploading && !preparing ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="text-sm font-medium">{t.pages.addPage}:</span>
          <Button variant="secondary" icon={<Camera aria-hidden="true" className="size-5" />} onClick={() => openCamera(true)} disabled={disabled}>
            {t.takePhoto}
          </Button>
          <Button variant="secondary" icon={<ImagePlus aria-hidden="true" className="size-5" />} onClick={() => openFilePicker(true)} disabled={disabled}>
            {t.uploadFile}
          </Button>
        </div>
      ) : null}
      <p id={formatsId} className="mt-2 text-sm text-muted">
        {formats ?? t.fileFormats}
        {multiPage ? <span className="block">{t.pages.hint}</span> : null}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 flex items-start gap-2 text-sm font-medium text-high-fg">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {errorText ?? t.fileErrors[error as FileErrorCode]}
        </p>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        aria-label={t.uploadFile}
        multiple={multiPage}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files, appendRef.current);
          appendRef.current = false;
          event.target.value = ''; // allow picking the same file again
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t.takePhoto}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files, appendRef.current);
          appendRef.current = false;
          event.target.value = '';
        }}
      />
    </section>
  );
});
