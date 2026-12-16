import { ArrowRight, WifiOff } from 'lucide-react';
import { useEffect, useRef, type Dispatch, type ReactNode } from 'react';
import { Button } from '../components/Button';
import { DOC_TYPE_ERROR_ID, DocTypePicker } from '../components/DocTypePicker';
import { Dropzone, FILE_ERROR_ID, type DropzoneHandle } from '../components/Dropzone';
import { PrivacyPopover } from '../components/PrivacyPopover';
import { useI18n } from '../lib/i18n';
import { riseDelay, RISE_STEP_MS } from '../lib/motion';
import type { FlowAction, FlowState } from '../state/flow';

interface UploadScreenProps {
  state: FlowState;
  dispatch: Dispatch<FlowAction>;
  online: boolean;
  onFiles: (files: File[], append: boolean) => void;
  onRemovePage: (pageId: string) => void;
  onCancel: () => void;
  modeSwitch: ReactNode;
}

export function UploadScreen({ state, dispatch, online, onFiles, onRemovePage, onCancel, modeSwitch }: UploadScreenProps) {
  const { t } = useI18n();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const docTypeRef = useRef<HTMLInputElement>(null);
  const dropzoneRef = useRef<DropzoneHandle>(null);
  const analyseRef = useRef<HTMLButtonElement>(null);

  const uploading = state.phase === 'uploading';
  const ready = state.phase === 'ready';

  const { focusTarget } = state;
  useEffect(() => {
    if (!focusTarget) return;
    switch (focusTarget) {
      case 'docType':
        docTypeRef.current?.focus();
        break;
      case 'dropzone':
        dropzoneRef.current?.focus();
        break;
      case 'analyse':
        analyseRef.current?.focus();
        break;
      case 'headline':
        headingRef.current?.focus();
        break;
    }
    dispatch({ type: 'FOCUS_HANDLED' });
  }, [focusTarget, dispatch]);

  const errorIds = [state.docTypeError ? DOC_TYPE_ERROR_ID : null, state.fileError ? FILE_ERROR_ID : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="mx-auto w-full max-w-upload px-4 pb-10 pt-6 sm:pt-10">
      <h1 ref={headingRef} tabIndex={-1} className="rise-in text-xl font-semibold sm:text-2xl" style={riseDelay(RISE_STEP_MS)}>
        {t.headline}
      </h1>
      <p className="rise-in mt-2 text-base text-muted" style={riseDelay(2 * RISE_STEP_MS)}>
        {t.intro}
      </p>
      <div className="rise-in mt-6" style={riseDelay(3 * RISE_STEP_MS)}>
        {modeSwitch}
      </div>

      <form
        noValidate
        className="mt-8 space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (!online || uploading) return;
          dispatch({ type: 'SUBMIT', now: Date.now() });
        }}
      >
        <div className="rise-in" style={riseDelay(4 * RISE_STEP_MS)}>
          <DocTypePicker
            ref={docTypeRef}
            value={state.docType}
            onChange={(docType) => dispatch({ type: 'SELECT_DOC_TYPE', docType })}
            showError={state.docTypeError}
            disabled={uploading}
          />
        </div>

        <div className="rise-in" style={riseDelay(5 * RISE_STEP_MS)}>
          <Dropzone
            ref={dropzoneRef}
            file={state.file}
            preparing={state.preparingFile}
            error={state.fileError}
            uploading={uploading}
            uploadProgress={state.uploadProgress}
            disabled={uploading}
            onFile={(file) => onFiles([file], false)}
            onFiles={onFiles}
            pages={state.pages}
            onRemovePage={onRemovePage}
            onRemove={() => dispatch({ type: 'FILE_REMOVED' })}
            onCameraDenied={() => dispatch({ type: 'FILE_REJECTED', code: 'camera' })}
            onCancelUpload={onCancel}
          />
          <div className="mt-3">
            <PrivacyPopover />
          </div>
        </div>

        <div className="rise-in" style={riseDelay(6 * RISE_STEP_MS)}>
          <Button
            ref={analyseRef}
            type="submit"
            fullWidth
            loading={uploading}
            disabled={!online}
            softDisabled={!ready}
            aria-describedby={!online ? 'offline-help' : errorIds || undefined}
            icon={<ArrowRight aria-hidden="true" className="size-5" />}
            className="flex-row-reverse sm:w-auto sm:min-w-[16rem]"
          >
            {uploading ? t.analysing : t.analyse}
          </Button>
          {!online ? (
            <p id="offline-help" className="mt-2 flex items-center gap-2 text-sm text-muted">
              <WifiOff aria-hidden="true" className="size-4 shrink-0" />
              {t.offlineHelp}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
