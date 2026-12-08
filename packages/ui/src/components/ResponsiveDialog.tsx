import React from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils';

export interface ResponsiveDialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  ariaLabel?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  className?: string;
}

/**
 * Renders as a bottom sheet on mobile (<768px) and a centered modal dialog on tablet/desktop (md+).
 */
export const ResponsiveDialog: React.FC<ResponsiveDialogProps> = ({
  open,
  onClose,
  title,
  ariaLabel,
  children,
  maxWidthClass = 'md:max-w-lg',
  className,
}) => {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title ?? 'Dialog'}
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
      />
      <div
        className={cn(
          'relative z-10 w-full bg-surface-card border border-outline-variant shadow-toast',
          'rounded-t-[16px] md:rounded-card max-h-[90dvh] overflow-y-auto p-5 rc-safe-bottom',
          maxWidthClass,
          className
        )}
      >
        {title && (
          <div className="flex items-center justify-between pb-3 border-b border-outline-variant mb-4">
            <h2 className="font-display text-lg font-extrabold text-on-surface">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex h-11 w-11 items-center justify-center rounded-btn text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
