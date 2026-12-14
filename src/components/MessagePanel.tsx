import { Copy, ExternalLink, RefreshCw, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { getApi } from '../api';
import { toApiError } from '../api/errors';
import type { DocType, Flag, Lang, MessageChannel, MessageRecipient, MessageTone } from '../api/schemas';
import { copyText } from '../lib/clipboard';
import { scaled } from '../lib/devFlags';
import { useI18n } from '../lib/i18n';
import { messageHref, SMS_LIMIT, smsParts } from '../lib/messageLinks';
import { useOnline } from '../lib/useOnline';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Notice } from './Notice';
import { SegmentedControl } from './SegmentedControl';
import { SeverityChip } from './SeverityChip';
import { SkeletonText } from './Skeleton';
import { useToast } from './Toast';

interface Options {
  flagIds: readonly string[];
  recipient: MessageRecipient;
  channel: MessageChannel;
  tone: MessageTone;
  lang: Lang;
}

type Status = 'loading' | 'ready' | 'error' | 'rate_limited' | 'offline' | 'expired' | 'none';

interface Draft {
  subject: string;
  body: string;
}

const RECIPIENTS: MessageRecipient[] = ['landlord', 'seller', 'agent', 'other'];
const CHANNELS: MessageChannel[] = ['whatsapp', 'sms', 'email'];
const TONES: MessageTone[] = ['polite', 'firm'];
const LANGS: Lang[] = ['en', 'pcm'];

/** Waits for the reader to finish clicking through options before asking again. */
const SETTLE_MS = 250;
const TIMEOUT_MS = 30_000;

interface MessagePanelProps {
  open: boolean;
  onClose: () => void;
  requestId: string;
  docType: DocType;
  /** The flags this message can be about. */
  flags: readonly Flag[];
  lang: Lang;
  onStartOver: () => void;
}

export function MessagePanel({ open, onClose, ...rest }: MessagePanelProps) {
  const titleId = useId();
  const introId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} describedBy={introId} initialFocusRef={closeRef} variant="panel">
      <PanelBody {...rest} onClose={onClose} titleId={titleId} introId={introId} closeRef={closeRef} />
    </Dialog>
  );
}

interface PanelBodyProps extends Omit<MessagePanelProps, 'open'> {
  titleId: string;
  introId: string;
  closeRef: RefObject<HTMLButtonElement>;
}

function PanelBody({ requestId, docType, flags, lang, onStartOver, onClose, titleId, introId, closeRef }: PanelBodyProps) {
  const { t } = useI18n();
  const m = t.message;
  const toast = useToast();
  const online = useOnline();
  const fieldId = useId();

  const [options, setOptions] = useState<Options>(() => ({
    flagIds: flags.map((flag) => flag.id),
    recipient: docType === 'tenancy' ? 'landlord' : 'seller',
    channel: 'whatsapp',
    tone: 'polite',
    lang,
  }));
  const [status, setStatus] = useState<Status>('loading');
  /** What the API wrote, to tell if the reader has changed it. */
  const [written, setWritten] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft>({ subject: '', body: '' });
  const [pending, setPending] = useState<Options | null>(null);
  const [attempt, setAttempt] = useState(0);

  const edited = written !== null && (draft.body !== written.body || draft.subject !== written.subject);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const lastControl = useRef<HTMLElement | null>(null);
  const firstRequest = useRef(true);
  const onlineRef = useRef(online);
  onlineRef.current = online;

  useEffect(() => {
    if (options.flagIds.length === 0) {
      setStatus('none');
      return undefined;
    }
    if (!onlineRef.current) {
      setStatus('offline');
      return undefined;
    }
    setStatus('loading');
    const controller = new AbortController();
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
      setStatus('error');
    }, scaled(TIMEOUT_MS));
    const start = window.setTimeout(
      () => {
        firstRequest.current = false;
        getApi()
          .then((api) => api.message({ requestId, ...options, flagIds: [...options.flagIds] }, controller.signal))
          .then((data) => {
            if (controller.signal.aborted) return;
            const next = { subject: data.subject ?? '', body: data.body };
            setWritten(next);
            setDraft(next);
            setStatus('ready');
          })
          .catch((err: unknown) => {
            if (controller.signal.aborted || timedOut) return;
            const { failure } = toApiError(err);
            if (failure.kind === 'expired') setStatus('expired');
            else if (failure.kind === 'rate_limited') setStatus('rate_limited');
            else setStatus(failure.kind === 'network' && !navigator.onLine ? 'offline' : 'error');
          })
          .finally(() => window.clearTimeout(timeout));
      },
      firstRequest.current ? 0 : SETTLE_MS,
    );
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [options, attempt, requestId]);

  // Losing the connection must not touch a finished draft, so only a blocked request starts again.
  useEffect(() => {
    if (online && status === 'offline') setAttempt((n) => n + 1);
  }, [online, status]);

  useEffect(() => {
    if (pending) keepRef.current?.focus();
  }, [pending]);

  const change = (patch: Partial<Options>) => {
    const next = { ...options, ...patch };
    if (edited) {
      lastControl.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setPending(next);
    } else {
      setStatus('loading'); // In the same render, so the old draft can never be opened in the new app.
      setOptions(next);
    }
  };

  const answer = (replace: boolean) => {
    if (replace && pending) {
      setStatus('loading');
      setOptions(pending);
      setWritten(null);
    }
    setPending(null);
    if (replace) lastControl.current?.focus();
    else bodyRef.current?.focus();
  };

  const onCopy = async () => {
    const text = options.channel === 'email' && draft.subject ? `${draft.subject}\n\n${draft.body}` : draft.body;
    if (await copyText(text)) toast.show('success', m.copied);
    else toast.show('error', m.copyFailed);
  };

  const parts = smsParts(draft.body);
  const loading = status === 'loading';
  const showSkeleton = loading && draft.body === '';
  const showEditor = !showSkeleton && (status === 'ready' || loading);
  const usable = status === 'ready' && pending === null && draft.body.trim() !== '';
  const locked = pending !== null;

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="pt-2 text-xl font-semibold">
          {m.title}
        </h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p id={introId} className="mt-1 text-sm text-muted">
        {m.intro}
      </p>

      <div className="mt-4 space-y-5">
        {flags.length === 1 && flags[0] ? (
          <div className="rounded border border-line bg-canvas px-4 py-3">
            <p className="text-sm font-semibold">{m.about}</p>
            <p className="mt-1">{flags[0].title}</p>
          </div>
        ) : (
          <fieldset disabled={locked}>
            <legend className="mb-2 text-sm font-semibold">{m.includeLegend}</legend>
            <ul className="divide-y divide-line rounded border border-line">
              {flags.map((flag) => {
                const checked = options.flagIds.includes(flag.id);
                return (
                  <li key={flag.id}>
                    <label className="flex min-h-touch cursor-pointer items-start gap-3 px-3 py-2 hover:bg-sand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          change({
                            flagIds: flags.map((f) => f.id).filter((id) => (id === flag.id ? !checked : options.flagIds.includes(id))),
                          })
                        }
                        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary focus:outline-none"
                      />
                      <span className="min-w-0 flex-1">{flag.title}</span>
                      <SeverityChip severity={flag.severity} />
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        <SegmentedControl
          legend={m.recipientLegend}
          name={`${fieldId}-recipient`}
          options={RECIPIENTS.map((value) => ({ value, label: m.recipients[value] }))}
          value={options.recipient}
          onChange={(recipient) => change({ recipient })}
          disabled={locked}
        />
        <SegmentedControl
          legend={m.channelLegend}
          name={`${fieldId}-channel`}
          options={CHANNELS.map((value) => ({ value, label: m.channels[value] }))}
          value={options.channel}
          onChange={(channel) => change({ channel })}
          disabled={locked}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <SegmentedControl
            legend={m.toneLegend}
            name={`${fieldId}-tone`}
            options={TONES.map((value) => ({ value, label: m.tones[value] }))}
            value={options.tone}
            onChange={(tone) => change({ tone })}
            disabled={locked}
          />
          <SegmentedControl
            legend={m.langLegend}
            name={`${fieldId}-lang`}
            options={LANGS.map((value) => ({ value, label: t.langName[value] }))}
            value={options.lang}
            onChange={(next) => change({ lang: next })}
            disabled={locked}
          />
        </div>

        {pending ? (
          <div role="group" aria-labelledby={`${fieldId}-replace`} className="rounded border border-medium-fg bg-medium-bg p-4">
            <p id={`${fieldId}-replace`} className="font-semibold text-medium-fg">
              {m.replaceTitle}
            </p>
            <p id={`${fieldId}-replace-body`} className="mt-1 text-sm">
              {m.replaceBody}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button ref={keepRef} aria-describedby={`${fieldId}-replace ${fieldId}-replace-body`} onClick={() => answer(false)}>
                {m.keep}
              </Button>
              <Button variant="secondary" onClick={() => answer(true)}>
                {m.replace}
              </Button>
            </div>
          </div>
        ) : null}

        <p role="status" className="sr-only">
          {loading ? (showSkeleton ? m.writing : m.rewriting) : status === 'ready' ? m.ready : ''}
        </p>

        {showSkeleton ? (
          <div className="rounded border border-line p-4">
            <p aria-hidden="true" className="mb-3 text-sm text-muted">
              {m.writing}
            </p>
            <SkeletonText lines={6} />
          </div>
        ) : null}

        {showEditor ? (
          <div aria-busy={loading || undefined} className="space-y-4">
            {options.channel === 'email' ? (
              <div>
                <label htmlFor={`${fieldId}-subject`} className="mb-2 block text-sm font-semibold">
                  {m.subject}
                </label>
                <input
                  id={`${fieldId}-subject`}
                  type="text"
                  value={draft.subject}
                  readOnly={loading}
                  autoComplete="off"
                  onChange={(event) => setDraft((d) => ({ ...d, subject: event.target.value }))}
                  className="min-h-touch w-full rounded border border-line-strong bg-surface px-3 read-only:bg-sand read-only:text-muted focus-ring"
                />
              </div>
            ) : null}
            <div>
              <label htmlFor={`${fieldId}-body`} className="mb-2 block text-sm font-semibold">
                {m.body}
              </label>
              <textarea
                ref={bodyRef}
                id={`${fieldId}-body`}
                rows={options.channel === 'sms' ? 6 : 10}
                value={draft.body}
                readOnly={loading}
                autoComplete="off"
                aria-describedby={options.channel === 'sms' ? `${fieldId}-count` : undefined}
                onChange={(event) => setDraft((d) => ({ ...d, body: event.target.value }))}
                className="w-full resize-y rounded border border-line-strong bg-surface p-3 read-only:bg-sand read-only:text-muted focus-ring"
              />
              <div className="mt-1 flex flex-wrap justify-between gap-2 text-sm text-muted">
                {options.channel === 'sms' ? (
                  <p id={`${fieldId}-count`} data-sms-count="">
                    {m.characters(draft.body.length)}
                    {draft.body.length > SMS_LIMIT ? <span className="font-semibold text-medium-fg"> · {m.smsParts(parts)}</span> : null}
                  </p>
                ) : null}
                {loading ? <p aria-hidden="true">{m.rewriting}</p> : null}
              </div>
            </div>
          </div>
        ) : null}

        {status === 'none' ? <Notice tone="info">{m.noneSelected}</Notice> : null}
        {status === 'offline' ? (
          <Notice tone="warning" role="status">
            {m.offline}
          </Notice>
        ) : null}
        {status === 'error' || status === 'rate_limited' ? (
          <div className="space-y-3">
            <Notice tone="error" role="alert">
              {status === 'rate_limited' ? t.errors.rateLimited.body : m.error}
            </Notice>
            <Button variant="secondary" icon={<RefreshCw aria-hidden="true" className="size-5" />} onClick={() => setAttempt((n) => n + 1)}>
              {m.retry}
            </Button>
          </div>
        ) : null}
        {status === 'expired' ? (
          <div className="space-y-3">
            <Notice tone="error" role="alert">
              {t.errors.expired.body}
            </Notice>
            <Button
              onClick={() => {
                onClose();
                onStartOver();
              }}
            >
              {t.errors.expired.action}
            </Button>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row">
          <Button variant="secondary" disabled={!usable} icon={<Copy aria-hidden="true" className="size-5" />} onClick={onCopy}>
            {m.copy}
          </Button>
          {usable ? (
            <a
              href={messageHref(options.channel, draft.subject, draft.body)}
              target={options.channel === 'whatsapp' ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="inline-flex min-h-touch items-center justify-center gap-2 rounded bg-primary px-4 py-2 font-medium text-white hover:bg-primary-hover active:bg-primary-pressed focus-ring"
            >
              <ExternalLink aria-hidden="true" className="size-5" />
              {m.open[options.channel]}
              {options.channel === 'whatsapp' ? <span className="sr-only"> ({t.guide.newTab})</span> : null}
            </a>
          ) : (
            <Button disabled icon={<ExternalLink aria-hidden="true" className="size-5" />}>
              {m.open[options.channel]}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted">{m.privacy}</p>
      </div>
    </>
  );
}
