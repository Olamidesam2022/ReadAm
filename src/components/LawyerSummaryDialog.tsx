import { Download, Printer, Share2, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react';
import type { AnalyzeResponse } from '../api/schemas';
import { downloadBlob } from '../lib/download';
import { useI18n } from '../lib/i18n';
import { PrintSummary } from '../pdf/PrintSummary';
import { buildSummaryDoc, NOTES_MAX, summaryFileName, type SummaryDoc } from '../pdf/summaryDoc';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { useToast } from './Toast';

const loadPdf = () => import('../pdf/buildPdf');

function canShareFiles(): boolean {
  try {
    const probe = new File(['x'], 'probe.pdf', { type: 'application/pdf' });
    return typeof navigator.share === 'function' && (navigator.canShare?.({ files: [probe] }) ?? false);
  } catch {
    return false;
  }
}

interface LawyerSummaryDialogProps {
  open: boolean;
  onClose: () => void;
  view: AnalyzeResponse;
}

export function LawyerSummaryDialog({ open, onClose, view }: LawyerSummaryDialogProps) {
  const titleId = useId();
  const introId = useId();
  const firstRef = useRef<HTMLTextAreaElement>(null);
  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} describedBy={introId} initialFocusRef={firstRef}>
      {/* Mounted only while open, so the notes and the name are thrown away on close. */}
      <DialogBody view={view} onClose={onClose} titleId={titleId} introId={introId} firstRef={firstRef} />
    </Dialog>
  );
}

interface DialogBodyProps {
  view: AnalyzeResponse;
  onClose: () => void;
  titleId: string;
  introId: string;
  firstRef: RefObject<HTMLTextAreaElement>;
}

function DialogBody({ view, onClose, titleId, introId, firstRef }: DialogBodyProps) {
  const { t } = useI18n();
  const toast = useToast();
  const fieldId = useId();
  const [notes, setNotes] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const [printing, setPrinting] = useState<SummaryDoc | null>(null);
  const [shareable] = useState(canShareFiles);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    // Ready before the button is pressed: sharing must start soon after the tap.
    loadPdf()
      .then((module) => module.loadFonts())
      .catch(() => undefined);
    return () => {
      mounted.current = false;
    };
  }, []);

  const content = () => buildSummaryDoc(view, t, { notes, name });
  const makePdf = async () => (await loadPdf()).buildPdf(content());
  const onPrinted = useCallback(() => setPrinting(null), []);

  const onDownload = async () => {
    setBusy('download');
    try {
      const blob = await makePdf();
      if (!mounted.current) return; // closed while it was being made
      downloadBlob(blob, summaryFileName());
      onClose();
      toast.show('success', t.pdf.success);
    } catch {
      toast.show('error', t.pdf.failure);
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const onShare = async () => {
    setBusy('share');
    let file: File;
    try {
      file = new File([await makePdf()], summaryFileName(), { type: 'application/pdf' });
    } catch {
      toast.show('error', t.pdf.failure);
      if (mounted.current) setBusy(null);
      return;
    }
    try {
      if (mounted.current) await navigator.share({ files: [file], title: t.copy.heading });
    } catch (err) {
      // AbortError only means the reader closed the share sheet.
      if (!(err instanceof DOMException && err.name === 'AbortError')) toast.show('error', t.pdf.shareFailed);
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const inputStyle = 'w-full rounded border border-line-strong bg-surface px-3 focus-ring';
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="pt-2 text-xl font-semibold">
          {t.pdf.title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p id={introId} className="mt-1 text-sm text-muted">
        {t.pdf.intro}
      </p>

      <form
        className="mt-4 space-y-4"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void onDownload();
        }}
      >
        <div>
          <label htmlFor={`${fieldId}-notes`} className="mb-2 block text-sm font-semibold">
            {t.pdf.notesLabel}
          </label>
          <textarea
            ref={firstRef}
            id={`${fieldId}-notes`}
            rows={4}
            maxLength={NOTES_MAX}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            aria-describedby={`${fieldId}-count`}
            className={`${inputStyle} resize-y py-2`}
          />
          <p id={`${fieldId}-count`} className="mt-1 text-sm text-muted">
            {t.pdf.notesCount(notes.length, NOTES_MAX)}
          </p>
        </div>
        <div>
          <label htmlFor={`${fieldId}-name`} className="mb-2 block text-sm font-semibold">
            {t.pdf.nameLabel}
          </label>
          <input
            id={`${fieldId}-name`}
            type="text"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${inputStyle} min-h-touch`}
          />
        </div>
        <p className="text-sm text-muted">{t.pdf.discard}</p>
        <Button type="submit" fullWidth loading={busy === 'download'} disabled={busy === 'share'} icon={<Download aria-hidden="true" className="size-5" />}>
          {busy === 'download' ? t.pdf.generating : t.pdf.download}
        </Button>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            disabled={busy !== null}
            icon={<Printer aria-hidden="true" className="size-5" />}
            onClick={() => setPrinting(content())}
          >
            {t.pdf.print}
          </Button>
          {shareable ? (
            <Button
              variant="secondary"
              className="flex-1"
              loading={busy === 'share'}
              disabled={busy === 'download'}
              icon={<Share2 aria-hidden="true" className="size-5" />}
              onClick={() => void onShare()}
            >
              {t.pdf.share}
            </Button>
          ) : null}
        </div>
      </form>
      {printing ? <PrintSummary content={printing} onDone={onPrinted} /> : null}
    </>
  );
}
