import React from 'react';
import { cn } from '../utils';
import { Card } from './Card';

export type StatCardTone = 'default' | 'primary' | 'success' | 'gold' | 'danger';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  className?: string;
}

const toneIconClasses: Record<StatCardTone, string> = {
  default: 'bg-surface-container text-on-surface-variant',
  primary: 'bg-own-board-bg text-own-board-fg',
  success: 'bg-success-container text-success',
  gold: 'bg-gold-tint text-secondary',
  danger: 'bg-error-container text-error',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  className,
}) => {
  return (
    <Card padding="md" className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-on-surface-variant leading-snug">
          {label}
        </span>
        {icon && (
          <span
            className={cn(
              'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-btn',
              toneIconClasses[tone]
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
      </div>
      <div className="font-display text-2xl font-extrabold tracking-tight text-on-surface tabular-nums">
        {value}
      </div>
      {subtitle && (
        <span className="text-[11px] text-on-surface-variant">{subtitle}</span>
      )}
    </Card>
  );
};
