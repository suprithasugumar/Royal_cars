import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../utils';

export type ButtonVariant =
  | 'primary'
  | 'gold'
  | 'outline'
  | 'danger-soft'
  | 'whatsapp'
  | 'ghost';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-container active:opacity-95 shadow-card',
  gold:
    'bg-secondary-container text-on-secondary-container hover:brightness-95 active:brightness-90 font-semibold shadow-card',
  outline:
    'bg-surface-card text-primary border border-outline-variant hover:bg-surface-container active:bg-surface-container/80',
  'danger-soft':
    'bg-error-container text-error hover:brightness-95 active:brightness-90',
  whatsapp:
    'bg-whatsapp text-white hover:brightness-95 active:brightness-90 shadow-card',
  ghost:
    'bg-transparent text-on-surface hover:bg-surface-container active:bg-surface-container/80',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5',
  md: 'h-11 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      onClick,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    const [ripples, setRipples] = React.useState<
      Array<{ id: number; x: number; y: number }>
    >([]);

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!isDisabled) {
        const rect = e.currentTarget.getBoundingClientRect();
        const id = Date.now() + Math.random();
        const x = rect.width ? e.clientX - rect.left : rect.width / 2;
        const y = rect.height ? e.clientY - rect.top : rect.height / 2;
        setRipples((prev) => [...prev.slice(-2), { id, x, y }]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((r) => r.id !== id));
        }, 550);
      }
      onClick?.(e);
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        onClick={handleClick}
        className={cn(
          'relative overflow-hidden inline-flex items-center justify-center rounded-btn font-sans font-medium transition-all duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
          'disabled:opacity-50 disabled:pointer-events-none select-none',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="inline-flex shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        <span>{children}</span>
        {!loading && rightIcon ? (
          <span className="inline-flex shrink-0" aria-hidden="true">
            {rightIcon}
          </span>
        ) : null}
        {ripples.map((rp) => (
          <span
            key={rp.id}
            aria-hidden="true"
            style={{
              left: rp.x - 16,
              top: rp.y - 16,
              width: 32,
              height: 32,
              animation: 'rc-ripple 520ms cubic-bezier(0.2, 0.8, 0.2, 1) forwards',
            }}
            className="pointer-events-none absolute rounded-pill bg-current opacity-30"
          />
        ))}
      </button>
    );
  }
);

Button.displayName = 'Button';
