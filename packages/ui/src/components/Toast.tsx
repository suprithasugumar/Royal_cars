import React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '../utils';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastData {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

const toneClasses: Record<ToastTone, string> = {
  info: 'bg-surface-card border-outline-variant text-on-surface',
  success: 'bg-success-container border-success/30 text-success',
  warning: 'bg-warning-container border-warning/30 text-warning',
  error: 'bg-error-container border-error/30 text-error',
};

const ToneIcon: Record<ToastTone, React.ReactNode> = {
  info: <Info className="h-4 w-4 shrink-0" aria-hidden="true" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />,
  warning: <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />,
  error: <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />,
};

export interface ToastItemProps {
  toast: ToastData;
  onDismiss: (id: string) => void;
}

export const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  const tone = toast.tone ?? 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-auto rc-toast-in flex items-start gap-2.5 rounded-card border p-3 shadow-toast w-full',
        toneClasses[tone]
      )}
    >
      <span className="mt-0.5">{ToneIcon[tone]}</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold leading-snug">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs opacity-90 leading-relaxed">{toast.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded-btn p-1 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

interface ToastContextValue {
  pushToast: (toast: Omit<ToastData, 'id'>) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = React.useState<ToastData[]>([]);

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = React.useCallback(
    (toast: Omit<ToastData, 'id'>) => {
      const id = `rc-toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = toast.durationMs ?? 4000;
      setToasts((prev) => [...prev, { ...toast, id }]);
      if (durationMs > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
      return id;
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div className="pointer-events-none fixed bottom-20 md:bottom-6 left-0 right-0 z-50 px-4 rc-safe-bottom">
        <div className="mx-auto w-full max-w-web flex flex-col items-stretch md:items-end gap-2">
          <div className="w-full md:max-w-sm flex flex-col gap-2">
            {toasts.map((toast) => (
              <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
            ))}
          </div>
        </div>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
