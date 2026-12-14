import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

interface SegmentedControlProps<T extends string> {
  legend: string;
  hideLegend?: boolean;
  name: string;
  options: ReadonlyArray<{ value: T; label: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** A row of radio buttons drawn as one control. Arrow keys work as in any radio group. */
export function SegmentedControl<T extends string>({ legend, hideLegend, name, options, value, onChange, disabled }: SegmentedControlProps<T>) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className={hideLegend ? 'sr-only' : 'mb-2 text-sm font-semibold'}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                'inline-flex min-h-touch flex-1 cursor-pointer select-none items-center justify-center rounded border px-3 py-2 text-center text-sm font-medium transition-colors',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                selected ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-sand',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
