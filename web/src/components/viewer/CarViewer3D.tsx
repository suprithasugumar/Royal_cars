import React from 'react';
import { Box, Hand, Images, RotateCw } from 'lucide-react';
import { cn } from '@royal-cars/ui';
import type { Car } from '../../lib/types';
import { PhotoOrbitCarousel } from './PhotoOrbitCarousel';
import { Spin360Viewer } from './Spin360Viewer';

const LazyGlbModelViewer = React.lazy(() => import('./GlbModelViewer'));

export type ViewerTier = 'model' | 'spin' | 'photos';

export interface CarViewer3DProps {
  car: Car | null | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  reducedMotion?: boolean;
}

export const CarViewer3D: React.FC<CarViewer3DProps> = ({
  car,
  isLoading,
  isError,
  onRetry,
  reducedMotion = false,
}) => {
  const hasModel = Boolean(car?.modelGlbUrl);
  const spinFrames = car?.spinFrames ?? [];
  const hasSpin = spinFrames.length > 0;
  const photos = car?.photos ?? [];

  const [webglDisabled, setWebglDisabled] = React.useState(false);

  const defaultTier: ViewerTier = React.useMemo(() => {
    if (hasModel && !webglDisabled) return 'model';
    if (hasSpin) return 'spin';
    return 'photos';
  }, [hasModel, webglDisabled, hasSpin]);

  const [activeTier, setActiveTier] = React.useState<ViewerTier>(defaultTier);
  const [hasInteracted, setHasInteracted] = React.useState(false);

  React.useEffect(() => {
    setActiveTier(defaultTier);
    setHasInteracted(false);
  }, [car?.id, defaultTier]);

  const markInteracted = React.useCallback(() => {
    setHasInteracted(true);
  }, []);

  const handleWebGLFallback = React.useCallback(() => {
    setWebglDisabled(true);
    setActiveTier(hasSpin ? 'spin' : 'photos');
  }, [hasSpin]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-surface-container via-surface to-own-board-bg/70 dark:from-[#0E1424] dark:via-[#12192E] dark:to-[#0A0F1C]">
      {/* Subtle Studio Floor Reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 bottom-6 h-12 rounded-[100%] bg-primary/10 dark:bg-white/10 blur-xl"
      />

      {isLoading ? (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-6">
          <div className="w-4/5 max-w-md aspect-[4/3] rounded-card bg-surface-container rc-shimmer border border-outline-variant" />
          <span className="text-xs font-medium text-on-surface-variant">
            Preparing vehicle viewer...
          </span>
        </div>
      ) : isError || !car ? (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="font-display text-base font-bold text-error">
            Unable to load vehicle media
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-btn bg-primary text-on-primary px-4 py-2 text-xs font-semibold"
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <>
          {activeTier === 'model' && car.modelGlbUrl && !webglDisabled ? (
            <React.Suspense
              fallback={
                <div className="h-full w-full flex items-center justify-center text-xs font-semibold text-on-surface-variant">
                  Loading 3D engine...
                </div>
              }
            >
              <LazyGlbModelViewer
                modelUrl={car.modelGlbUrl}
                title={car.title}
                onWebGLFallback={handleWebGLFallback}
                onFirstInteract={markInteracted}
                reducedMotion={reducedMotion}
              />
            </React.Suspense>
          ) : activeTier === 'spin' && hasSpin ? (
            <Spin360Viewer
              frames={spinFrames}
              title={car.title}
              onFirstInteract={markInteracted}
              reducedMotion={reducedMotion}
            />
          ) : (
            <PhotoOrbitCarousel
              photos={photos}
              title={car.title}
              onFirstInteract={markInteracted}
            />
          )}

          {/* Animated "Drag to rotate" Hint Pill (disappears after first interaction) */}
          {!hasInteracted && (
            <div
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-14 lg:top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 rounded-pill bg-[#002046]/90 text-white px-3 py-1.5 text-[11px] font-semibold shadow-card whitespace-nowrap',
                !reducedMotion && 'rc-hint-nudge'
              )}
            >
              <Hand className="h-3.5 w-3.5 text-[#FFC83F]" />
              <span>
                {activeTier === 'photos' ? 'Swipe or drag photos' : 'Drag to rotate'}
              </span>
            </div>
          )}

          {/* Bottom-Left Tier Toggle Pill */}
          <div
            role="group"
            aria-label="Viewer mode"
            className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1 rounded-pill bg-surface-card/95 backdrop-blur-sm border border-outline-variant p-1 shadow-card"
          >
            {hasSpin && (
              <button
                type="button"
                onClick={() => setActiveTier('spin')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-bold transition-colors',
                  activeTier === 'spin'
                    ? 'bg-[#002046] text-[#FFC83F]'
                    : 'text-on-surface-variant hover:text-on-surface'
                )}
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>360° View</span>
              </button>
            )}

            {hasModel && !webglDisabled && (
              <button
                type="button"
                onClick={() => setActiveTier('model')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-bold transition-colors',
                  activeTier === 'model'
                    ? 'bg-[#002046] text-[#FFC83F]'
                    : 'text-on-surface-variant hover:text-on-surface'
                )}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D Model</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTier('photos')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-bold transition-colors',
                activeTier === 'photos'
                  ? 'bg-[#002046] text-[#FFC83F]'
                  : 'text-on-surface-variant hover:text-on-surface'
              )}
            >
              <Images className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Photos</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
