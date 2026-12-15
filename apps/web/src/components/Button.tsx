import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  /**
   * Looks disabled and is announced as disabled, but stays focusable and
   * clickable, so pressing it can explain what is missing.
   */
  softDisabled?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const base =
  'inline-flex min-h-touch select-none items-center justify-center gap-2 rounded px-4 py-2 text-base font-medium transition-colors focus-ring';

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover active:bg-primary-pressed',
  secondary: 'border border-line bg-surface text-ink hover:border-line-strong hover:bg-sand active:bg-line',
  ghost: 'text-primary underline-offset-4 hover:bg-sand hover:underline active:bg-line',
};

const disabledStyles: Record<Variant, string> = {
  primary: 'cursor-not-allowed border border-line bg-sand text-muted hover:bg-sand active:bg-sand',
  secondary: 'cursor-not-allowed bg-sand text-muted hover:border-line hover:bg-sand active:bg-sand',
  ghost: 'cursor-not-allowed text-muted hover:bg-transparent hover:no-underline active:bg-transparent',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', loading = false, softDisabled = false, icon, fullWidth, className, children, disabled, onClick, type, ...rest },
  ref,
) {
  const inactive = disabled || softDisabled || loading;
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      disabled={disabled}
      aria-disabled={softDisabled || loading ? true : undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={cn(base, inactive ? disabledStyles[variant] : variants[variant], fullWidth && 'w-full', className)}
      {...rest}
    >
      {loading ? <Loader2 aria-hidden="true" className="size-5 motion-safe:animate-spin" /> : icon}
      {children}
    </button>
  );
});
