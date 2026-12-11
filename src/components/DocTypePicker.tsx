import { AlertCircle, CheckCircle2, Circle, House, Landmark } from 'lucide-react';
import { forwardRef } from 'react';
import type { DocType } from '../api/schemas';
import { cn } from '../lib/cn';
import { useI18n } from '../lib/i18n';

interface DocTypePickerProps {
  value: DocType | null;
  onChange: (docType: DocType) => void;
  showError: boolean;
  disabled?: boolean;
}

const TYPES: Array<{ type: DocType; Icon: typeof House }> = [
  { type: 'tenancy', Icon: House },
  { type: 'sale', Icon: Landmark },
];

export const DOC_TYPE_ERROR_ID = 'doc-type-error';

export const DocTypePicker = forwardRef<HTMLInputElement, DocTypePickerProps>(function DocTypePicker(
  { value, onChange, showError, disabled },
  firstInputRef,
) {
  const { t } = useI18n();
  return (
    <fieldset aria-describedby={showError ? DOC_TYPE_ERROR_ID : undefined} disabled={disabled}>
      <legend className="mb-3 text-base font-semibold">{t.docTypeLegend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {TYPES.map(({ type, Icon }, index) => {
          const selected = value === type;
          return (
            <label
              key={type}
              className={cn(
                'relative flex min-h-touch cursor-pointer items-start gap-3 rounded-card border bg-surface p-4 transition-colors',
                'hover:border-line-strong',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                selected && 'border-primary bg-success-bg hover:border-primary',
                !selected && (showError ? 'border-high-fg' : 'border-line'),
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                ref={index === 0 ? firstInputRef : undefined}
                type="radio"
                name="docType"
                value={type}
                checked={selected}
                onChange={() => onChange(type)}
                aria-invalid={showError || undefined}
                className="sr-only"
              />
              <span
                className={cn(
                  'inline-flex size-10 shrink-0 items-center justify-center rounded',
                  selected ? 'bg-primary text-white' : 'bg-sand text-primary',
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t.docTypes[type].title}</span>
                <span className={cn('block text-sm', selected ? 'text-ink' : 'text-muted')}>{t.docTypes[type].description}</span>
              </span>
              {selected ? (
                <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
              ) : (
                <Circle aria-hidden="true" className="size-5 shrink-0 text-line-strong" />
              )}
            </label>
          );
        })}
      </div>
      {showError ? (
        <p id={DOC_TYPE_ERROR_ID} className="mt-2 flex items-center gap-2 text-sm font-medium text-high-fg">
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          {t.docTypeError}
        </p>
      ) : null}
    </fieldset>
  );
});
