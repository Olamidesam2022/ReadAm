import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn';

interface Tab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

interface TabsProps {
  label: string;
  tabs: readonly Tab[];
  active: number;
  onActiveChange: (index: number) => void;
}

/** Arrow keys, Home and End move between tabs, as screen reader users expect. */
export function Tabs({ label, tabs, active, onActiveChange }: TabsProps) {
  const baseId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selected = Math.min(active, tabs.length - 1);

  const onKeyDown = (event: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? selected === last ? 0 : selected + 1
        : event.key === 'ArrowLeft'
          ? selected === 0 ? last : selected - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onActiveChange(next);
    refs.current[next]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap gap-2">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${index}`}
            aria-selected={index === selected}
            aria-controls={`${baseId}-panel-${index}`}
            tabIndex={index === selected ? 0 : -1}
            onClick={() => onActiveChange(index)}
            className={cn(
              'min-h-touch rounded border px-4 py-2 text-left text-sm font-medium focus-ring',
              index === selected
                ? 'border-primary bg-primary text-white'
                : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-sand active:bg-line',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${index}`}
          aria-labelledby={`${baseId}-tab-${index}`}
          tabIndex={0}
          hidden={index !== selected}
          className="mt-4 rounded-card focus-ring"
        >
          {tab.content}
        </div>
      ))}
    </>
  );
}
