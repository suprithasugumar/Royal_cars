import React from 'react';
import { Link } from 'react-router-dom';
import { cn, formatINR, formatKm, Badge, Card } from '@royal-cars/ui';
import { formatFuelLabel } from '../lib/formatters';
import { resolveAssetUrl, resolvePhotoSrcSet } from '../lib/api';
import type { Car } from '../lib/types';

export interface CarCardProps {
  car: Car;
  showFeaturedBadge?: boolean;
}

export const CarCard: React.FC<CarCardProps> = ({
  car,
  showFeaturedBadge = true,
}) => {
  const isSold = car.status === 'SOLD';
  const rawUrl = car.photos?.[0]?.url;
  const coverUrl = resolveAssetUrl(rawUrl);
  const coverSrcSet = resolvePhotoSrcSet(rawUrl);

  return (
    <Link
      to={`/cars/${car.id}`}
      className="block group rc-cq-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-card h-full"
    >
      <Card
        padding="none"
        interactive
        className="overflow-hidden h-full flex flex-col transition-transform duration-150 group-active:scale-[0.99]"
      >
        <div className="relative aspect-[4/3] w-full bg-surface-container overflow-hidden">
          {coverUrl ? (
            <img
              src={coverUrl}
              srcSet={coverSrcSet}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
              alt={`${car.title} — ${car.boardType === 'T_BOARD' ? 'T-Board' : 'Own Board'} used car at Royal Cars Kolathur`}
              loading="lazy"
              className={cn(
                'h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]',
                isSold && 'opacity-60 grayscale-[35%]'
              )}
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-xs text-on-surface-variant">
              Photo coming soon
            </div>
          )}

          {/* Top-left board / sold badges */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
            {isSold ? (
              <Badge variant="sold">Sold</Badge>
            ) : (
              <Badge variant={car.boardType === 'T_BOARD' ? 't-board' : 'own-board'}>
                {car.boardType === 'T_BOARD' ? 'T-Board' : 'Own Board'}
              </Badge>
            )}
          </div>

          {/* Top-right featured badge */}
          {!isSold && showFeaturedBadge && car.featured && (
            <div className="absolute top-3 right-3">
              <Badge variant="featured">Featured</Badge>
            </div>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display rc-cq-title font-bold text-on-surface leading-snug line-clamp-1">
                {car.title}
              </h3>
              {isSold && (
                <Badge variant="sold" size="sm" className="shrink-0">
                  Sold
                </Badge>
              )}
            </div>

            <div className="flex items-baseline gap-2">
              <span
                className={cn(
                  'font-display rc-cq-price font-extrabold tracking-tight tabular-nums',
                  isSold
                    ? 'line-through text-on-surface-variant'
                    : 'text-primary'
                )}
              >
                {car.formattedPrice || formatINR(car.price)}
              </span>
              {isSold && (
                <span className="text-xs font-medium text-sold-badge">
                  Sold Out
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-on-surface-variant font-medium">
            {car.year} &middot; {formatKm(car.kmDriven)} &middot;{' '}
            {formatFuelLabel(car.fuelType)}
          </p>
        </div>
      </Card>
    </Link>
  );
};
