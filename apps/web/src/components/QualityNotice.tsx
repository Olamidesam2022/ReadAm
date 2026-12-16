import { Camera, FileUp, ImageOff } from 'lucide-react';
import { useId, useRef } from 'react';
import { ACCEPT_ATTR } from '../lib/files';
import { useI18n } from '../lib/i18n';
import { Button } from './Button';

interface QualityNoticeProps {
  onRetake: (files: File[]) => void;
}

/** Shown with the results when the API says the photo was hard to read (readQuality is not "good"). */
export function QualityNotice({ onRetake }: QualityNoticeProps) {
  const { t } = useI18n();
  const titleId = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length > 0) onRetake(files);
  };

  return (
    <section aria-labelledby={titleId} role="status" className="rounded-card border border-medium-fg bg-medium-bg p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <ImageOff aria-hidden="true" className="size-6 shrink-0 text-medium-fg" />
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-semibold text-medium-fg">
            {t.quality.title}
          </h2>
          <p className="mt-1 text-ink">{t.quality.body}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button icon={<Camera aria-hidden="true" className="size-5" />} onClick={() => cameraRef.current?.click()}>
          {t.quality.retake}
        </Button>
        <Button variant="secondary" icon={<FileUp aria-hidden="true" className="size-5" />} onClick={() => fileRef.current?.click()}>
          {t.quality.upload}
        </Button>
      </div>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t.quality.retake}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files);
          event.target.value = '';
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_ATTR}
        multiple
        aria-label={t.quality.upload}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          take(event.target.files);
          event.target.value = '';
        }}
      />
    </section>
  );
}
