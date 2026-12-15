import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../lib/i18n';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
  options: ToastOptions;
}

interface ToastOptions {
  /** Stays until it is dismissed. */
  sticky?: boolean;
  action?: { label: string; onClick: () => void };
  /** Called when the reader closes it, not when it runs out of time. */
  onDismiss?: () => void;
}

interface ToastApi {
  /** Returns a function that removes the toast. */
  show: (tone: ToastTone, message: string, options?: ToastOptions) => () => void;
}

const ToastContext = createContext<ToastApi>({ show: () => () => undefined });

type AddHost = (element: HTMLElement) => () => void;

const ToastHostContext = createContext<AddHost>(() => () => undefined);

/** Lets an open modal dialog show toasts inside itself. Returns a function that undoes it. */
export function useToastHost(): AddHost {
  return useContext(ToastHostContext);
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

const DURATION: Record<ToastTone, number> = { success: 4000, info: 5000, error: 7000 };

const toneStyles: Record<ToastTone, string> = {
  success: 'bg-success-bg text-success-fg',
  error: 'bg-high-bg text-high-fg',
  info: 'bg-surface text-ink',
};

const toneIcons: Record<ToastTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

function ToastView({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const { t } = useI18n();
  const Icon = toneIcons[toast.tone];
  const { sticky, action, onDismiss: onClosed } = toast.options;
  useEffect(() => {
    if (sticky) return undefined;
    const timer = window.setTimeout(() => onDismiss(toast.id), DURATION[toast.tone]);
    return () => window.clearTimeout(timer);
  }, [toast, sticky, onDismiss]);

  return (
    <div className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded border border-line py-2 pl-4 pr-1 ${toneStyles[toast.tone]}`}>
      <Icon aria-hidden="true" className="mt-2.5 size-5 shrink-0" />
      <p className="min-w-0 flex-1 py-2 text-sm font-medium">{toast.message}</p>
      {action ? (
        <button
          type="button"
          onClick={() => {
            onDismiss(toast.id);
            action.onClick();
          }}
          className="inline-flex min-h-touch shrink-0 items-center rounded px-2 text-sm font-semibold text-primary underline underline-offset-4 hover:bg-sand active:bg-line focus-ring"
        >
          {action.label}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => {
          onDismiss(toast.id);
          onClosed?.();
        }}
        aria-label={t.toastDismiss}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded hover:bg-sand active:bg-line focus-ring"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hosts, setHosts] = useState<HTMLElement[]>([]);
  const nextId = useRef(1);

  const addHost = useCallback<AddHost>((element) => {
    setHosts((list) => [...list, element]);
    return () => setHosts((list) => list.filter((item) => item !== element));
  }, []);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((item) => item.id !== id)), []);

  const show = useCallback(
    (tone: ToastTone, message: string, options: ToastOptions = {}) => {
      const id = nextId.current++;
      setToasts((list) => {
        const others = list.filter((item) => item.message !== message);
        const passing = others.filter((item) => !item.options.sticky).slice(-2);
        return [...others.filter((item) => item.options.sticky), ...passing, { id, tone, message, options }];
      });
      return () => dismiss(id);
    },
    [dismiss],
  );

  const api = useMemo(() => ({ show }), [show]);
  const polite = toasts.filter((item) => item.tone !== 'error');
  const assertive = toasts.filter((item) => item.tone === 'error');

  const view = (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2 px-4">
      {/* Live regions stay mounted so screen readers announce new toasts. */}
      <div role="status" aria-live="polite" className="flex w-full flex-col items-center gap-2">
        {polite.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
      <div role="alert" aria-live="assertive" className="flex w-full flex-col items-center gap-2">
        {assertive.map((toast) => (
          <ToastView key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </div>
  );
  const host = hosts[hosts.length - 1];

  return (
    <ToastContext.Provider value={api}>
      <ToastHostContext.Provider value={addHost}>
        {children}
        {host ? createPortal(view, host) : view}
      </ToastHostContext.Provider>
    </ToastContext.Provider>
  );
}
