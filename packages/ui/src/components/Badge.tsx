import React from 'react';
import { Star } from 'lucide-react';
import { cn } from '../utils';

export type BadgeVariant =
  | 'available'
  | 'sold'
  | 'featured'
  | 't-board'
  | 'own-board'
  | 'new'
  | 'contacted';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant: BadgeVariant;
  size?: 'sm' | 'md';
}

const variantClasses: Record<BadgeVariant, string> = {
  available: 'bg-success-container text-success',
  sold: 'bg-sold-badge text-white',
  featured: 'bg-secondary-container text-on-secondary-container',
  't-board': 'bg-secondary-container text-on-secondary-container',
  'own-board': 'bg-own-board-bg text-own-board-fg',
  new: 'bg-gold-tint text-secondary border border-gold-accent/30',
  contacted: 'bg-contacted-bg text-contacted-fg',
};

const defaultLabels: Record<BadgeVariant, string> = {
  available: 'Available',
  sold: 'Sold',
  featured: 'Featured',
  't-board': 'T-Board',
  'own-board': 'Own Board',
  new: 'New',
  contacted: 'Contacted',
};

export const Badge: React.FC<BadgeProps> = ({
  variant,
  size = 'sm',
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-pill font-sans font-semibold leading-none whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {variant === 'featured' && (
        <Star className="h-3 w-3 fill-current shrink-0" aria-hidden="true" />
      )}
      {children ?? defaultLabels[variant]}
    </span>
  );
};
