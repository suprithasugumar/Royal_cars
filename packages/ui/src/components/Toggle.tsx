import React from 'react';
import { cn } from '../utils';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  ariaLabel?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  ariaLabel,
  description,
  disabled = false,
  id,
  className,
}) => {
  const generatedId = React.useId();
  const switchId = id ?? generatedId;

  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn(
            'flex flex-col gap-0.5 cursor-pointer select-none',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          {label && <span className="text-sm font-medium text-on-surface">{label}</span>}
          {description && <span className="text-xs text-on-surface-variant">{description}</span>}
        </label>
      )}
        <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={!label ? ariaLabel ?? 'Toggle switch' : ariaLabel}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-pill border transition-colors duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          checked
            ? 'bg-primary border-primary'
            : 'bg-surface-container border-outline-variant'
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-4 w-4 rounded-pill transition-transform duration-150 shadow-sm',
            checked
              ? 'translate-x-5 bg-on-primary'
              : 'translate-x-1 bg-outline'
          )}
        />
      </button>
    </div>
  );
};
