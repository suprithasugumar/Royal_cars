import React from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from '@royal-cars/ui';
import { resolveAssetUrl, resolvePhotoSrcSet } from '../../lib/api';
import type { CarPhoto } from '../../lib/types';

export interface PhotoOrbitCarouselProps {
  photos: CarPhoto[];
  title: string;
  onFirstInteract?: () => void;
}

export const PhotoOrbitCarousel: React.FC<PhotoOrbitCarouselProps> = ({
  photos,
  title,
  onFirstInteract,
}) => {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const dragStartXRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [photos]);

  React.useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const total = photos.length;
  const goPrev = React.useCallback(() => {
    if (total <= 1) return;
    onFirstInteract?.();
    setActiveIndex((prev) => (prev === 0 ? total - 1 : prev - 1));
  }, [total, onFirstInteract]);

  const goNext = React.useCallback(() => {
    if (total <= 1) return;
    onFirstInteract?.();
    setActiveIndex((prev) => (prev === total - 1 ? 0 : prev + 1));
  }, [total, onFirstInteract]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (dx > 36) goPrev();
    else if (dx < -36) goNext();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  const toggleFullscreen = async () => {
    if (!hostRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await hostRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  if (total === 0) {
    return (
      <div className="h-full w-full flex items-center justify-center text-sm text-on-surface-variant">
        No photos uploaded yet
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      tabIndex={0}
      role="region"
      aria-label={`Photos gallery for ${title}`}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="relative h-full w-full flex flex-col justify-between select-none touch-pan-y overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
    >
      {/* Coverflow CSS 3D Perspective Stage */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden px-6 py-4 cursor-grab active:cursor-grabbing"
        style={{ perspective: '1100px' }}
      >
        {photos.map((photo, idx) => {
          let offset = idx - activeIndex;
          if (total > 2) {
            if (offset > total / 2) offset -= total;
            if (offset < -total / 2) offset += total;
          }
          const absOffset = Math.abs(offset);
          const isVisible = absOffset <= 1 || idx === activeIndex;
          if (!isVisible) return null;

          const rotateY = offset * -24;
          const translateX = offset * 58;
          const translateZ = absOffset === 0 ? 0 : -110;
          const scale = absOffset === 0 ? 1 : 0.82;
          const opacity = absOffset === 0 ? 1 : 0.48;

          return (
            <div
              key={photo.id}
              onClick={() => {
                if (idx !== activeIndex) {
                  onFirstInteract?.();
                  setActiveIndex(idx);
                }
              }}
              style={{
                transform: `translate3d(${translateX}%, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                opacity,
                zIndex: 10 - absOffset,
              }}
              className={cn(
                'absolute inset-y-4 w-[84%] max-w-[540px] rounded-card overflow-hidden border border-outline-variant bg-surface-container/90 shadow-card-hover transition-all duration-300 ease-out flex items-center justify-center',
                idx !== activeIndex && 'cursor-pointer'
              )}
            >
              <img
                src={resolveAssetUrl(photo.url)}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-25"
              />
              <img
                src={resolveAssetUrl(photo.url)}
                srcSet={resolvePhotoSrcSet(photo.url)}
                sizes="(max-width: 1023px) 85vw, 540px"
                alt={`${title} photo ${idx + 1} of ${total}`}
                draggable={false}
                className="relative z-[1] h-full w-full object-contain pointer-events-none"
              />
            </div>
          );
        })}

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen photos'}
          className="absolute top-3 right-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnails */}
      {total > 1 && (
        <div className="px-4 pb-12 lg:pb-3 flex items-center justify-end gap-1.5 overflow-x-auto rc-scrollbar-none">
          {photos.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onFirstInteract?.();
                setActiveIndex(idx);
              }}
              aria-label={`View photo ${idx + 1}`}
              aria-current={idx === activeIndex}
              className={cn(
                'relative shrink-0 w-14 aspect-[4/3] rounded-btn overflow-hidden border transition-all',
                idx === activeIndex
                  ? 'border-primary ring-2 ring-primary-container/50 scale-105'
                  : 'border-outline-variant opacity-70 hover:opacity-100'
              )}
            >
              <img
                src={resolveAssetUrl(p.url)}
                srcSet={resolvePhotoSrcSet(p.url)}
                sizes="64px"
                alt={`${title} thumb ${idx + 1}`}
                className="h-full w-full object-contain bg-surface-container"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
