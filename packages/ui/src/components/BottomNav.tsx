import React from 'react';
import { cn } from '../utils';

export interface BottomNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
  onClick?: () => void;
}

export interface BottomNavProps {
  items: BottomNavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  /** Hide BottomNav on md+ viewports where desktop Sidebar/TopNav is shown. Defaults to true. */
  mobileOnly?: boolean;
  className?: string;
  renderItem?: (
    item: BottomNavItem,
    isActive: boolean,
    content: React.ReactNode
  ) => React.ReactNode;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  items,
  activeId,
  onSelect,
  mobileOnly = true,
  className,
  renderItem,
}) => {
  return (
    <nav
      aria-label="Primary Navigation"
      className={cn(
        'fixed bottom-0 left-0 right-0 z-40 border-t border-outline-variant bg-surface-card/95 backdrop-blur-md rc-safe-bottom',
        mobileOnly && 'md:hidden',
        className
      )}
    >
      <div className="mx-auto w-full max-w-web flex items-stretch justify-around h-16 px-2">
        {items.map((item) => {
          const isActive = item.id === activeId;
          const inner = (
            <span className="relative flex flex-col items-center justify-center gap-1 py-1.5 px-2 w-full">
              <span
                className={cn(
                  'relative inline-flex items-center justify-center rounded-pill px-3 py-1 transition-colors',
                  isActive
                    ? 'bg-own-board-bg text-primary'
                    : 'text-on-surface-variant'
                )}
              >
                {item.icon}
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-pill bg-secondary-container text-on-secondary-container font-display text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badgeCount > 99 ? '99+' : item.badgeCount}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'text-[11px] leading-none tracking-tight',
                  isActive
                    ? 'font-semibold text-primary'
                    : 'font-medium text-on-surface-variant'
                )}
              >
                {item.label}
              </span>
            </span>
          );

          if (renderItem) {
            return (
              <React.Fragment key={item.id}>
                {renderItem(item, isActive, inner)}
              </React.Fragment>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.onClick?.();
                onSelect?.(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className="flex-1 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-btn"
            >
              {inner}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
