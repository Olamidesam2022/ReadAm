import { cn } from '../lib/cn';

// The ReadAm mark: a white R whose leg is a gold check, on a dark green rounded square.
// Same shapes and colours as public/logo-mark.svg; keep the two in step.
const GREEN = '#1f4d3a';
const GOLD = '#e9b949';
const WHITE = '#ffffff';

interface LogoMarkProps {
  /** Width and height in pixels. */
  size?: number;
  /**
   * Only when the mark stands alone, with no "ReadAm" text beside it: it is then announced as an image
   * with this name. Without it, the mark is hidden from screen readers.
   */
  label?: string;
  className?: string;
}

export function LogoMark({ size = 32, label, className }: LogoMarkProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} focusable="false" className={cn('shrink-0', className)} {...a11y}>
      <rect width="100" height="100" rx="22" fill={GREEN} />
      <path
        d="M32 80 V22 H54 Q72 22 72 39 Q72 56 54 56 H32"
        fill="none"
        stroke={WHITE}
        strokeWidth="10"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <polyline points="46,58 62,78 86,44" fill="none" stroke={GOLD} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
