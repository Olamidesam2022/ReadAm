import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export type Tone = 'info' | 'warning' | 'success' | 'error';

const toneStyles: Record<Tone, string> = {
  info: 'bg-low-bg text-low-fg',
  warning: 'bg-medium-bg text-medium-fg',
  success: 'bg-success-bg text-success-fg',
  error: 'bg-high-bg text-high-fg',
};

const toneIcons: Record<Tone, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  error: XCircle,
};

interface NoticeProps {
  tone: Tone;
  children: ReactNode;
  className?: string;
  role?: 'status' | 'alert';
}

export function Notice({ tone, children, className, role }: NoticeProps) {
  const Icon = toneIcons[tone];
  return (
    <div role={role} className={cn('flex items-start gap-3 rounded px-4 py-3 text-sm font-medium', toneStyles[tone], className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
