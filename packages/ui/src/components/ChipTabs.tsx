import React from 'react';
import { cn } from '../utils';

export interface ChipTabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

export interface ChipTabsProps<T extends string = string> {
  items: ChipTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  ariaLabel?: string;
}

export function ChipTabs<T extends string = string>({
  items,
  value,
  onChange,
  className,
  ariaLabel = 'Filter options',
}: ChipTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex items-center gap-2 overflow-x-auto rc-scrollbar-none py-1',
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors shrink-0',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
              isActive
                ? 'bg-primary text-on-primary border border-primary'
                : 'bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface'
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={cn(
                  'inline-flex items-center justify-center rounded-pill px-1.5 py-0.5 text-[10px] font-display font-bold tabular-nums leading-none',
                  isActive
                    ? 'bg-on-primary/20 text-on-primary'
                    : 'bg-surface-card text-on-surface'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
