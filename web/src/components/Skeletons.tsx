import React from 'react';
import { Card } from '@royal-cars/ui';

export const CarCardSkeleton: React.FC = () => (
  <Card padding="none" className="overflow-hidden">
    <div className="aspect-[4/3] w-full bg-surface-container rc-shimmer" />
    <div className="p-4 flex flex-col gap-2">
      <div className="h-5 w-3/4 rounded bg-surface-container rc-shimmer" />
      <div className="h-6 w-1/3 rounded bg-surface-container rc-shimmer" />
      <div className="h-3.5 w-1/2 rounded bg-surface-container rc-shimmer" />
    </div>
  </Card>
);

export const BrandGridSkeleton: React.FC = () => (
  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 animate-pulse">
    {[0, 1, 2, 3, 4, 5].map((idx) => (
      <div
        key={idx}
        className="h-16 rounded-card bg-surface-container border border-outline-variant"
      />
    ))}
  </div>
);

export const CarDetailSkeleton: React.FC = () => (
  <div className="rc-container min-h-[85dvh] py-6 animate-pulse">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="aspect-[4/3] w-full rounded-card bg-surface-container" />
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 w-24 rounded-btn bg-surface-container" />
          ))}
        </div>
        <div className="h-48 w-full rounded-card bg-surface-container" />
      </div>
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="h-6 w-32 rounded-pill bg-surface-container" />
        <div className="h-8 w-4/5 rounded bg-surface-container" />
        <div className="h-9 w-40 rounded bg-surface-container" />
        <div className="h-72 w-full rounded-card bg-surface-container" />
      </div>
    </div>
  </div>
);
