import React from 'react';
import { cn } from '../utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  mono?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      mono = false,
      leftIcon,
      rightIcon,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-medium text-on-surface tracking-tight"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              className="absolute left-3 text-on-surface-variant pointer-events-none inline-flex"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error) || undefined}
            className={cn(
              'w-full h-11 rounded-input bg-surface-container border border-outline-variant px-3 text-sm text-on-surface placeholder:text-outline transition-colors',
              'focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/25',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              mono && 'font-mono tabular-nums tracking-wide',
              leftIcon && 'pl-9',
              rightIcon && 'pr-9',
              error && 'border-error focus:border-error focus:ring-error/25',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <span
              className="absolute right-3 text-on-surface-variant inline-flex"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          )}
        </div>
        {error ? (
          <p className="text-xs text-error font-medium" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-xs text-on-surface-variant">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
