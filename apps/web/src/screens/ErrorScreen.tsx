import { Camera, Clock, FileQuestion, FileUp, Hourglass, ImageOff, RefreshCw, ServerCrash, WifiOff, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DocType } from '../api/schemas';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { formatCountdown } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { FlowError, FlowErrorKind } from '../state/flow';

interface ErrorScreenProps {
  error: FlowError;
  docType: DocType | null;
  online: boolean;
  onRetry: () => void;
  onCancel: () => void;
  onChangeDocType: () => void;
  onChangeFile: () => void;
  onRetakeFile: (file: File) => void;
  onStartOver: () => void;
  /** Replaces the standard text for some errors, e.g. when there are several files. */
  bodies?: Partial<Record<FlowErrorKind, string>>;
}

function useRetryCountdown(error: FlowError): number {
  const deadline = error.retryAfterSec ? error.at + error.retryAfterSec * 1000 : 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  return deadline ? Math.max(0, (deadline - now) / 1000) : 0;
}

/** "3:45 PM", in the reader's own clock format. */
function clockTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ErrorScreen(props: ErrorScreenProps) {
  const { error, docType, online, onRetry, onCancel, onChangeDocType, onChangeFile, onRetakeFile, onStartOver } = props;
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const waitSeconds = useRetryCountdown(error);

  useEffect(() => {
    headingRef.current?.focus();
  }, [error.kind]);

  let Icon: LucideIcon;
  let title: string;
  let body: string;
  let extra: ReactNode = null;
  let actions: ReactNode;

  switch (error.kind) {
    case 'unreadable':
      Icon = ImageOff;
      title = t.errors.unreadable.title;
      body = t.errors.unreadable.body;
      extra = (
        <Notice tone="info" className="mt-4 text-left">
          {t.errors.unreadable.tip}
        </Notice>
      );
      actions = (
        <>
          <Button icon={<Camera aria-hidden="true" className="size-5" />} onClick={() => cameraRef.current?.click()}>
            {t.errors.unreadable.action}
          </Button>
          <Button variant="secondary" onClick={onChangeFile}>
            {t.errors.unreadable.secondary}
          </Button>
        </>
      );
      break;
    case 'wrong_doc':
      Icon = FileQuestion;
      title = docType === 'sale' ? t.errors.wrongDoc.titleSale : t.errors.wrongDoc.titleTenancy;
      body = t.errors.wrongDoc.body;
      actions = (
        <>
          <Button onClick={onChangeDocType}>{t.errors.wrongDoc.changeType}</Button>
          <Button variant="secondary" icon={<FileUp aria-hidden="true" className="size-5" />} onClick={onChangeFile}>
            {t.errors.wrongDoc.changeFile}
          </Button>
        </>
      );
      break;
    case 'rate_limited': {
      Icon = Hourglass;
      title = t.errors.rateLimited.title;
      body = t.errors.rateLimited.body;
      const waiting = waitSeconds > 0;
      const retryAt = error.retryAfterSec ? clockTime(error.at + error.retryAfterSec * 1000) : null;
      extra = (
        <div className="mt-3 space-y-1 text-sm font-medium text-muted">
          <p className="font-semibold text-ink">{retryAt ? t.errorDetail.retryAt(retryAt) : t.errorDetail.retryLater}</p>
          {waiting ? <p aria-live="polite">{t.errors.rateLimited.wait(formatCountdown(waitSeconds))}</p> : null}
          {error.limit ? <p>{t.errorDetail.limit(error.limit)}</p> : null}
        </div>
      );
      actions = (
        <Button onClick={onRetry} disabled={waiting || !online} icon={<RefreshCw aria-hidden="true" className="size-5" />}>
          {t.errors.rateLimited.action}
        </Button>
      );
      break;
    }
    case 'server':
      Icon = ServerCrash;
      title = t.errors.server.title;
      body = t.errors.server.body;
      extra = error.requestId ? (
        <div className="mx-auto mt-4 max-w-md rounded bg-sand px-4 py-3 text-sm">
          <p className="break-all font-semibold tabular-nums text-ink">{t.errorDetail.reference(error.requestId)}</p>
          <p className="mt-1 text-muted">{t.errorDetail.referenceHelp}</p>
        </div>
      ) : null;
      actions = (
        <Button onClick={onRetry} disabled={!online} icon={<RefreshCw aria-hidden="true" className="size-5" />}>
          {t.errors.server.action}
        </Button>
      );
      break;
    case 'expired':
      Icon = Clock;
      title = t.errors.expired.title;
      body = t.errors.expired.body;
      actions = (
        <Button onClick={onStartOver} icon={<FileUp aria-hidden="true" className="size-5" />}>
          {t.errors.expired.action}
        </Button>
      );
      break;
    case 'timeout':
      Icon = Hourglass;
      title = t.errors.timeout.title;
      body = t.errors.timeout.body;
      actions = (
        <>
          <Button onClick={onRetry} disabled={!online} icon={<RefreshCw aria-hidden="true" className="size-5" />}>
            {t.errors.timeout.retry}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            {t.errors.timeout.cancel}
          </Button>
        </>
      );
      break;
    case 'network':
      Icon = WifiOff;
      title = t.errors.network.title;
      body = t.errors.network.body;
      actions = (
        <Button onClick={onRetry} disabled={!online} icon={<RefreshCw aria-hidden="true" className="size-5" />}>
          {t.errors.network.action}
        </Button>
      );
      break;
  }

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-10 sm:pt-16">
      <div className="card px-5 py-8 text-center sm:px-10">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-high-bg text-high-fg">
          <Icon aria-hidden="true" className="size-7" />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-xl font-semibold">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-muted">{props.bodies?.[error.kind] ?? body}</p>
        {extra}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>
      </div>

      {error.kind === 'unreadable' ? (
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label={t.errors.unreadable.action}
          className="hidden"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onRetakeFile(file);
          }}
        />
      ) : null}
    </div>
  );
}
