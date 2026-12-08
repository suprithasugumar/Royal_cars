import React from 'react';
import { cn } from '../utils';
import type { BottomNavItem } from './BottomNav';

export interface DesktopNavProps {
  items: BottomNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  variant?: 'sidebar' | 'top';
  header?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/**
 * Desktop counterpart to BottomNav (shown on md+ screens as Sidebar or TopNav).
 */
export const DesktopNav: React.FC<DesktopNavProps> = ({
  items,
  activeId,
  onSelect,
  variant = 'sidebar',
  header,
  footer,
  className,
}) => {
  if (variant === 'top') {
    return (
      <nav
        aria-label="Desktop Navigation"
        className={cn('hidden md:flex items-center gap-1', className)}
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.onClick?.();
                onSelect?.(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-2 rounded-btn px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                isActive
                  ? 'bg-own-board-bg text-primary'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="rounded-pill bg-secondary-container px-1.5 py-0.5 font-display text-[10px] font-bold text-on-secondary-container tabular-nums">
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <aside
      aria-label="Sidebar Navigation"
      className={cn(
        'hidden md:flex flex-col justify-between w-64 shrink-0 border-r border-outline-variant bg-surface-card p-4 min-h-[100dvh]',
        className
      )}
    >
      <div className="flex flex-col gap-5">
        {header}
        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onClick?.();
                  onSelect?.(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-btn px-3.5 py-2.5 text-sm font-semibold transition-colors min-h-[44px]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                  isActive
                    ? 'bg-own-board-bg text-primary'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                )}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="rounded-pill bg-secondary-container px-2 py-0.5 font-display text-[11px] font-bold text-on-secondary-container tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
      {footer}
    </aside>
  );
};
