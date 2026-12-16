import { AlertCircle, ArrowRight, Plus, Trash2, WifiOff } from 'lucide-react';
import { createRef, useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { Button } from '../components/Button';
import { WaitNotice } from '../components/WaitNotice';
import { Dropzone, type DropzoneHandle } from '../components/Dropzone';
import { Notice } from '../components/Notice';
import { PrivacyPopover } from '../components/PrivacyPopover';
import type { DocType } from '../api/schemas';
import { cn } from '../lib/cn';
import { DOC_TYPES } from '../lib/docTypes';
import { formatBytes } from '../lib/format';
import { useI18n, type Strings } from '../lib/i18n';
import { riseDelay, RISE_STEP_MS } from '../lib/motion';
import {
  canSubmit,
  findDuplicate,
  isEmpty,
  isFilled,
  MAX_SLOTS,
  MAX_TOTAL_BYTES,
  MIN_SLOTS,
  slotProgress,
  totalBytes,
  type Slot,
  type SlotError,
} from '../state/compareFlow';
import type { CompareFlow } from '../state/useCompareFlow';

export function slotErrorText(error: SlotError, t: Strings): string {
  switch (error) {
    case 'size':
    case 'unreadable':
    case 'wrong_doc':
    case 'failed':
      return t.compare.slotErrors[error];
    default:
      return t.fileErrors[error];
  }
}

interface SlotCardProps {
  slot: Slot;
  number: number;
  flow: CompareFlow;
  uploading: boolean;
  canRemove: boolean;
  typeRef: RefObject<HTMLSelectElement>;
  dropzoneRef: RefObject<DropzoneHandle>;
}

function SlotCard({ slot, number, flow, uploading, canRemove, typeRef, dropzoneRef }: SlotCardProps) {
  const { t } = useI18n();
  const c = t.compare;
  const { state, dispatch, onFile } = flow;
  const id = useId();
  const titleId = `${id}-title`;
  const incomplete = state.showMissing && !isFilled(slot) && (!isEmpty(slot) || number <= MIN_SLOTS);
  const typeError = incomplete && slot.docType === null;
  const error: SlotError | null = slot.error ?? (incomplete && slot.file === null && !slot.preparing ? 'missing' : null);

  return (
    <li className="card p-4 sm:p-5">
      <div className="flex min-h-touch items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-semibold">
          {c.slotTitle(number)}
        </h2>
        {canRemove ? (
          <Button
            variant="ghost"
            className="-mr-2 !px-2"
            disabled={uploading}
            icon={<Trash2 aria-hidden="true" className="size-5" />}
            aria-label={c.removeSlot(number)}
            onClick={() => dispatch({ type: 'SLOT_REMOVE', slotId: slot.id })}
          >
            {c.remove}
          </Button>
        ) : null}
      </div>

      <div className="mt-3">
        <label htmlFor={`${id}-type`} className="mb-2 block text-base font-semibold">
          <span className="sr-only">{c.slotTitle(number)}: </span>
          {c.typeLabel}
        </label>
        <select
          ref={typeRef}
          id={`${id}-type`}
          value={slot.docType ?? ''}
          disabled={uploading}
          aria-invalid={typeError || undefined}
          aria-describedby={typeError ? `${id}-type-error` : undefined}
          onChange={(event) => dispatch({ type: 'SLOT_TYPE', slotId: slot.id, docType: event.target.value as DocType })}
          className={cn(
            'min-h-touch w-full rounded border bg-surface px-3 text-ink focus-ring disabled:cursor-not-allowed disabled:bg-sand disabled:text-muted',
            typeError ? 'border-high-fg' : 'border-line-strong',
          )}
        >
          <option value="" disabled>
            {c.typePlaceholder}
          </option>
          {DOC_TYPES.map(({ type }) => (
            <option key={type} value={type}>
              {t.docTypes[type].title}
            </option>
          ))}
        </select>
        {typeError ? (
          <p id={`${id}-type-error`} className="mt-2 flex items-start gap-2 text-sm font-medium text-high-fg">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {c.typeError}
          </p>
        ) : null}
      </div>

      <div className="mt-5">
        <Dropzone
          ref={dropzoneRef}
          idPrefix={id}
          headingLevel="h3"
          groupLabelId={titleId}
          formats={c.formats}
          file={slot.file}
          preparing={slot.preparing}
          error={error}
          errorText={error ? slotErrorText(error, t) : undefined}
          uploading={uploading}
          uploadProgress={uploading ? slotProgress(state, slot.id) : 0}
          showWaitNotice={false}
          disabled={uploading}
          onFile={(file) => onFile(slot.id, file)}
          onRemove={() => dispatch({ type: 'SLOT_FILE_REMOVED', slotId: slot.id })}
          onCameraDenied={() => dispatch({ type: 'SLOT_REJECTED', slotId: slot.id, code: 'camera' })}
        />
      </div>
    </li>
  );
}

interface CompareUploadScreenProps {
  flow: CompareFlow;
  online: boolean;
  modeSwitch: ReactNode;
  onCancel: () => void;
}

export function CompareUploadScreen({ flow, online, modeSwitch, onCancel }: CompareUploadScreenProps) {
  const { t } = useI18n();
  const c = t.compare;
  const { state, dispatch } = flow;
  const { slots, focus } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const hintId = useId();

  const slotRefs = useRef(new Map<number, { type: RefObject<HTMLSelectElement>; dropzone: RefObject<DropzoneHandle> }>());
  const refsFor = (slotId: number) => {
    const existing = slotRefs.current.get(slotId);
    if (existing) return existing;
    const created = { type: createRef<HTMLSelectElement>(), dropzone: createRef<DropzoneHandle>() };
    slotRefs.current.set(slotId, created);
    return created;
  };

  useEffect(() => {
    if (!focus) return;
    if (focus.target === 'headline') headingRef.current?.focus();
    else if (focus.target === 'submit') submitRef.current?.focus();
    else if ('slotId' in focus) {
      const refs = slotRefs.current.get(focus.slotId);
      if (focus.target === 'slot') refs?.dropzone.current?.focus();
      else refs?.type.current?.focus();
    }
    dispatch({ type: 'FOCUS_HANDLED' });
  }, [focus, dispatch]);

  const uploading = state.phase === 'uploading';
  const ready = canSubmit(state);
  const duplicate = findDuplicate(slots);
  const total = totalBytes(slots);
  const tooBig = total > MAX_TOTAL_BYTES;
  const formError = tooBig ? 'total_size' : state.formError;
  const enough = slots.filter(isFilled).length >= MIN_SLOTS;
  const unfinished = slots.some((slot) => !isFilled(slot) && !isEmpty(slot));
  const hint = !enough ? c.hint : unfinished && state.showMissing ? c.incomplete : null;

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-6 sm:pt-10">
      <h1 ref={headingRef} tabIndex={-1} className="rise-in text-xl font-semibold sm:text-2xl" style={riseDelay(RISE_STEP_MS)}>
        {c.headline}
      </h1>
      <p className="rise-in mt-2 text-base text-muted" style={riseDelay(2 * RISE_STEP_MS)}>
        {c.intro}
      </p>
      <div className="rise-in mt-6" style={riseDelay(3 * RISE_STEP_MS)}>
        {modeSwitch}
      </div>

      <form
        noValidate
        className="rise-in mt-8"
        style={riseDelay(4 * RISE_STEP_MS)}
        onSubmit={(event) => {
          event.preventDefault();
          if (online && !uploading) dispatch({ type: 'SUBMIT' });
        }}
      >
        <ol className="space-y-4">
          {slots.map((slot, index) => {
            const refs = refsFor(slot.id);
            return (
              <SlotCard
                key={slot.id}
                slot={slot}
                number={index + 1}
                flow={flow}
                uploading={uploading}
                canRemove={slots.length > MIN_SLOTS || !isEmpty(slot)}
                typeRef={refs.type}
                dropzoneRef={refs.dropzone}
              />
            );
          })}
        </ol>

        <div className="mt-4">
          {slots.length < MAX_SLOTS ? (
            <Button
              variant="secondary"
              fullWidth
              disabled={uploading}
              icon={<Plus aria-hidden="true" className="size-5" />}
              onClick={() => dispatch({ type: 'SLOT_ADD' })}
            >
              {c.addSlot}
            </Button>
          ) : (
            <p className="text-sm text-muted">{c.maxSlots}</p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <PrivacyPopover />
          {total > 0 ? (
            <p className={cn('text-sm', tooBig ? 'font-semibold text-high-fg' : 'text-muted')}>{c.totalSize(formatBytes(total, t))}</p>
          ) : null}
        </div>

        <div className="mt-4 space-y-3">
          {duplicate ? (
            <Notice tone="warning" role="status">
              {c.duplicate(duplicate[0], duplicate[1])}
            </Notice>
          ) : null}
          {formError ? (
            <Notice tone="error" role="alert">
              {c.formErrors[formError]}
            </Notice>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            ref={submitRef}
            type="submit"
            loading={uploading}
            disabled={!online}
            softDisabled={!ready}
            aria-describedby={hint || !online ? hintId : undefined}
            icon={<ArrowRight aria-hidden="true" className="size-5" />}
            className="flex-row-reverse sm:min-w-[16rem]"
          >
            {uploading ? c.submitting : c.submit}
          </Button>
          {uploading ? (
            <Button variant="ghost" onClick={onCancel}>
              {c.cancelUpload}
            </Button>
          ) : null}
        </div>
        {uploading ? <WaitNotice uploading className="mt-3" /> : null}
        {!online ? (
          <p id={hintId} className="mt-2 flex items-center gap-2 text-sm text-muted">
            <WifiOff aria-hidden="true" className="size-4 shrink-0" />
            {t.offlineHelp}
          </p>
        ) : hint && !uploading ? (
          <p id={hintId} role="status" className="mt-2 text-sm text-muted">
            {hint}
          </p>
        ) : null}
      </form>
    </div>
  );
}
