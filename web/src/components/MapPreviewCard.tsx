import React from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { BUSINESS_INFO, Button, cn } from '@royal-cars/ui';
import { buildGoogleMapsHref } from '../lib/formatters';

export interface MapPreviewCardProps {
  mapUrl?: string;
  buttonLabel?: string;
  variant?: 'footer' | 'surface';
  tall?: boolean;
  className?: string;
}

export const MapPreviewCard: React.FC<MapPreviewCardProps> = ({
  mapUrl,
  buttonLabel = 'Open Map',
  variant = 'footer',
  tall = false,
  className,
}) => {
  const mapsUrl = buildGoogleMapsHref(mapUrl);
  const isFooter = variant === 'footer';

  return (
    <div
      className={cn(
        'rounded-card border overflow-hidden',
        isFooter
          ? 'bg-white/10 border-white/15 text-white'
          : 'bg-surface-card border-outline-variant text-on-surface shadow-card',
        className
      )}
    >
      {tall && !isFooter && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block relative h-40 md:h-52 w-full bg-own-board-bg border-b border-outline-variant overflow-hidden flex items-center justify-center group"
        >
          {/* Clean stylized Kolathur street grid */}
          <svg
            className="absolute inset-0 h-full w-full opacity-35"
            aria-hidden="true"
            viewBox="0 0 400 200"
            preserveAspectRatio="none"
          >
            <path
              d="M0 45 H400 M0 110 H400 M0 165 H400 M65 0 V200 M195 0 V200 M315 0 V200"
              stroke="currentColor"
              strokeWidth="2"
              className="text-primary"
            />
            <path
              d="M20 185 L380 25"
              stroke="#FFC83F"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <div className="relative z-10 flex flex-col items-center gap-1.5 text-center px-4">
            <span className="relative inline-flex h-12 w-12 items-center justify-center rounded-pill bg-[#002046] text-[#FFC83F] shadow-toast group-hover:scale-105 transition-transform">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-pill bg-[#FFC83F]/40 motion-safe:animate-ping"
              />
              <MapPin className="h-6 w-6 relative z-10" aria-hidden="true" />
            </span>
            <span className="rounded-pill bg-surface-card/95 border border-outline-variant px-3 py-1 text-xs font-bold text-on-surface shadow-card">
              {BUSINESS_INFO.dealershipName} · {BUSINESS_INFO.streetAddress},{' '}
              {BUSINESS_INFO.addressLocality}
            </span>
          </div>
        </a>
      )}

      <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={cn(
              'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn',
              isFooter
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-own-board-bg text-primary'
            )}
            aria-hidden="true"
          >
            {isFooter && (
              <span className="pointer-events-none absolute inset-0 rounded-btn bg-[#FFC83F]/45 motion-safe:animate-ping" />
            )}
            <MapPin className="h-5 w-5 relative z-10" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold leading-snug">
              {BUSINESS_INFO.cityShort}
            </p>
            <p
              className={cn(
                'text-xs leading-snug',
                isFooter ? 'text-white/75' : 'text-on-surface-variant'
              )}
            >
              {BUSINESS_INFO.streetAddress} · {BUSINESS_INFO.postalCode}
            </p>
          </div>
        </div>

        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
        >
          <Button
            variant={isFooter ? 'gold' : 'primary'}
            size="sm"
            rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
            className="min-h-[44px]"
          >
            {buttonLabel}
          </Button>
        </a>
      </div>
    </div>
  );
};
