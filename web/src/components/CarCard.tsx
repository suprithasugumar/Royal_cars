import React from 'react';
import { Link } from 'react-router-dom';
import { m, useReducedMotion } from 'framer-motion';
import { Box, RotateCw, Sparkles } from 'lucide-react';
import { cn, formatINR, formatKm, Badge, Card } from '@royal-cars/ui';
import { formatFuelLabel } from '../lib/formatters';
import { resolveAssetUrl, resolvePhotoSrcSet } from '../lib/api';
import type { Car } from '../lib/types';
import { useCarPopup } from './CarPopupContext';

export interface CarCardProps {
  car: Car;
  showFeaturedBadge?: boolean;
  contextIds?: string[];
  priority?: boolean;
}

function isWithinLast7Days(createdAt?: string): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return !Number.isNaN(t) && Date.now() - t <= 7 * 24 * 60 * 60 * 1000;
}

export const CarCard: React.FC<CarCardProps> = ({
  car,
  showFeaturedBadge = true,
  contextIds,
  priority = false,
}) => {
  const { openCarPopup } = useCarPopup();
  const reducedMotion = Boolean(useReducedMotion());
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0 });

  const isSold = car.status === 'SOLD';
  const rawUrl = car.photos?.[0]?.url;
  const coverUrl = resolveAssetUrl(rawUrl);
  const coverSrcSet = resolvePhotoSrcSet(rawUrl);
  const newArrival = !isSold && isWithinLast7Days(car.createdAt);
  const has360 = (car.spinFrameCount ?? 0) > 0;
  const has3dModel = Boolean(car.modelGlbUrl);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Allow Ctrl/Cmd/Shift/Middle-click to open in new tab cleanly
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    openCarPopup(car.id, contextIds);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || window.innerWidth < 1024) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 5).toFixed(2)),
      ry: Number((x * 5).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    if (tilt.rx !== 0 || tilt.ry !== 0) {
      setTilt({ rx: 0, ry: 0 });
    }
  };

  return (
    <m.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={
        reducedMotion
          ? undefined
          : {
              rotateX: tilt.rx,
              rotateY: tilt.ry,
              y: tilt.rx !== 0 || tilt.ry !== 0 ? -4 : 0,
            }
      }
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      style={reducedMotion ? undefined : { transformPerspective: 900 }}
      className="h-full"
    >
      <Link
        to={`/cars/${car.id}`}
        onClick={handleLinkClick}
        className="block group rc-cq-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-card h-full"
      >
        <Card
          padding="none"
          interactive
          className="overflow-hidden h-full flex flex-col transition-shadow duration-200 hover:shadow-card-hover group-active:scale-[0.99]"
        >
          <div className="relative aspect-[4/3] w-full bg-surface-container overflow-hidden">
            {coverUrl ? (
              <>
                <img
                  src={coverUrl}
                  alt=""
                  aria-hidden="true"
                  loading={priority ? 'eager' : 'lazy'}
                  decoding="async"
                  className={cn(
                    'pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-30',
                    isSold && 'opacity-15 grayscale-[35%]'
                  )}
                />
                <img
                  src={coverUrl}
                  srcSet={coverSrcSet}
                  sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                  alt={`${car.title} — T-Board commercial car at Royal Cars Kolathur`}
                  loading={priority ? 'eager' : 'lazy'}
                  decoding="async"
                  fetchPriority={priority ? 'high' : 'auto'}
                  className={cn(
                    'relative z-[1] h-full w-full object-contain transition-transform duration-300 group-hover:scale-105',
                    isSold && 'opacity-60 grayscale-[35%]'
                  )}
                />
              </>
            ) : (
              <div className="h-full w-full flex items-center justify-center text-xs text-on-surface-variant">
                Photo coming soon
              </div>
            )}

            {/* Top-left board / sold badges */}
            <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
              {isSold ? (
                <m.span
                  initial={reducedMotion ? undefined : { scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex"
                >
                  <Badge variant="sold">Sold</Badge>
                </m.span>
              ) : (
                <Badge variant="t-board">T-Board</Badge>
              )}
              {newArrival && (
                <span className="rc-badge-pulse inline-flex items-center gap-1 rounded-pill bg-[#002046] text-[#FFC83F] border border-[#FFC83F]/70 px-2 py-0.5 text-[10px] font-bold tracking-wide shadow-sm">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  New Arrival
                </span>
              )}
            </div>

            {/* Top-right featured badge */}
            {!isSold && showFeaturedBadge && car.featured && (
              <div className="absolute top-3 right-3 z-10">
                <Badge variant="featured">Featured</Badge>
              </div>
            )}

            {/* Bottom-right 360° / 3D indicator */}
            {(has3dModel || has360) && (
              <div className="absolute bottom-2.5 right-2.5 z-10">
                <span className="inline-flex items-center gap-1 rounded-pill bg-[#002046]/85 backdrop-blur-sm text-white px-2.5 py-1 text-[10px] font-bold shadow-card">
                  {has3dModel ? (
                    <>
                      <Box className="h-3 w-3 text-[#FFC83F]" aria-hidden="true" />
                      <span>3D View</span>
                    </>
                  ) : (
                    <>
                      <RotateCw className="h-3 w-3 text-[#FFC83F]" aria-hidden="true" />
                      <span>360° Spin</span>
                    </>
                  )}
                </span>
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
                  <span className="text-xs font-semibold text-error">
                    Sold Out
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-on-surface-variant font-medium truncate">
              {car.year} &middot; {formatKm(car.kmDriven)} &middot;{' '}
              {formatFuelLabel(car.fuelType)}
            </p>
          </div>
        </Card>
      </Link>
    </m.div>
  );
};
