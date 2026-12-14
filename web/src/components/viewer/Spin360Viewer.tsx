import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '@royal-cars/ui';
import { resolveAssetUrl } from '../../lib/api';
import type { CarSpinFrame } from '../../lib/types';

export interface Spin360ViewerProps {
  frames: CarSpinFrame[];
  title: string;
  onFirstInteract?: () => void;
  reducedMotion?: boolean;
}

export const Spin360Viewer: React.FC<Spin360ViewerProps> = ({
  frames,
  title,
  onFirstInteract,
  reducedMotion = false,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [frameIndex, setFrameIndex] = React.useState(0);
  const [loadedCount, setLoadedCount] = React.useState(1);
  const [autoRotate, setAutoRotate] = React.useState(!reducedMotion);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  // Refs for drag/inertia without stale closures
  const frameFloatRef = React.useRef(0);
  const velocityRef = React.useRef(0);
  const draggingRef = React.useRef(false);
  const lastXRef = React.useRef(0);
  const lastYRef = React.useRef(0);
  const pinchDistRef = React.useRef<number | null>(null);
  const rafRef = React.useRef<number | null>(null);

  const total = frames.length;

  const getFrameSrc = React.useCallback(
    (frame: CarSpinFrame | undefined) => {
      if (!frame) return '';
      return resolveAssetUrl(isMobile ? frame.urlSmall : frame.url);
    },
    [isMobile]
  );

  React.useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  React.useEffect(() => {
    setFrameIndex(0);
    frameFloatRef.current = 0;
    velocityRef.current = 0;
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [frames]);

  // Progressive frame preloading: frame 0 renders immediately as LCP; remaining frames preload on interaction or idle
  const preloadingStartedRef = React.useRef(false);
  const cancelledRef = React.useRef(false);
  const startPreloadRest = React.useCallback(() => {
    if (preloadingStartedRef.current || total <= 1) return;
    preloadingStartedRef.current = true;
    const batchSize = 4;
    (async () => {
      let done = 1;
      for (let start = 1; start < total; start += batchSize) {
        if (cancelledRef.current) return;
        const slice = frames.slice(start, start + batchSize);
        await Promise.all(
          slice.map(
            (frame) =>
              new Promise<void>((resolve) => {
                const img = new Image();
                img.decoding = 'async';
                img.onload = () => resolve();
                img.onerror = () => resolve();
                img.src = getFrameSrc(frame);
              })
          )
        );
        done += slice.length;
        if (!cancelledRef.current) {
          setLoadedCount(Math.min(total, done));
        }
        await new Promise((r) => setTimeout(r, 25));
      }
    })();
  }, [frames, total, getFrameSrc]);

  React.useEffect(() => {
    cancelledRef.current = false;
    preloadingStartedRef.current = false;
    setLoadedCount(1);
    if (total <= 1) return;
    const idleTimer = window.setTimeout(() => {
      startPreloadRest();
    }, 4200);
    return () => {
      cancelledRef.current = true;
      window.clearTimeout(idleTimer);
    };
  }, [frames, total, startPreloadRest]);

  const setWrappedFrame = React.useCallback(
    (nextFloat: number) => {
      if (total === 0) return;
      const wrapped = ((nextFloat % total) + total) % total;
      frameFloatRef.current = wrapped;
      setFrameIndex(Math.floor(wrapped));
    },
    [total]
  );

  // Smooth inertia + optional auto-rotate loop
  React.useEffect(() => {
    if (total <= 1) return;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!draggingRef.current) {
        if (Math.abs(velocityRef.current) > 0.02) {
          setWrappedFrame(frameFloatRef.current + velocityRef.current * dt * 60);
          velocityRef.current *= Math.pow(0.9, dt * 60);
        } else if (autoRotate && !reducedMotion && zoom === 1) {
          // Gentle ~12s per full 360 revolution
          setWrappedFrame(frameFloatRef.current + (total / 12) * dt);
        }
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [total, autoRotate, reducedMotion, zoom, setWrappedFrame]);

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const stopInteraction = () => {
    draggingRef.current = false;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startPreloadRest();
    if ((e.target as HTMLElement).closest('button, input')) return;
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;
    velocityRef.current = 0;
    setAutoRotate(false);
    onFirstInteract?.();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || total <= 1) return;
    const dx = e.clientX - lastXRef.current;
    const dy = e.clientY - lastYRef.current;
    lastXRef.current = e.clientX;
    lastYRef.current = e.clientY;

    if (zoom > 1) {
      setPan((prev) => ({
        x: Math.max(-160, Math.min(160, prev.x + dx)),
        y: Math.max(-120, Math.min(120, prev.y + dy)),
      }));
      return;
    }

    const deltaFrames = -dx / 11;
    velocityRef.current = deltaFrames * 0.45;
    setWrappedFrame(frameFloatRef.current + deltaFrames);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      if (pinchDistRef.current !== null) {
        const ratio = dist / pinchDistRef.current;
        setZoom((z) => {
          const next = Math.max(1, Math.min(2.6, z * ratio));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
      pinchDistRef.current = dist;
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 2) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setZoom((z) => {
      const next = Math.max(1, Math.min(2.6, Number((z * factor).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      velocityRef.current = 0;
      setAutoRotate(false);
      onFirstInteract?.();
      setWrappedFrame(frameIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      velocityRef.current = 0;
      setAutoRotate(false);
      onFirstInteract?.();
      setWrappedFrame(frameIndex - 1);
    }
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback: ignore if fullscreen denied
    }
  };

  const activeFrame = frames[frameIndex] ?? frames[0];
  const progressPct = total > 0 ? Math.round((loadedCount / total) * 100) : 100;
  const angleDeg = total > 0 ? Math.round((frameIndex / total) * 360) : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={`Interactive 360 degree exterior view of ${title}. Use left and right arrows or drag to rotate.`}
      onPointerEnter={startPreloadRest}
      onFocus={startPreloadRest}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopInteraction}
      onPointerCancel={stopInteraction}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      className="relative h-full w-full select-none touch-none overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
    >
      {/* Active Frame Display */}
      {activeFrame && (
        <div
          className="h-full w-full flex items-center justify-center cursor-grab active:cursor-grabbing"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transition: draggingRef.current ? 'none' : 'transform 140ms ease-out',
          }}
        >
          <img
            src={resolveAssetUrl(activeFrame.urlSmall)}
            srcSet={`${resolveAssetUrl(activeFrame.urlSmall)} 800w, ${resolveAssetUrl(activeFrame.url)} 1600w`}
            sizes="(max-width: 1023px) 100vw, 620px"
            alt={`${title} 360° angle ${angleDeg}°`}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            draggable={false}
            className="max-h-full max-w-full w-full h-full object-contain pointer-events-none"
          />
        </div>
      )}

      {/* Progressive Preload Ring while loading remaining frames */}
      {loadedCount < total && (
        <div
          className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-pill bg-surface-card/90 backdrop-blur-sm border border-outline-variant px-2.5 py-1 text-[11px] font-semibold text-on-surface shadow-card"
          aria-live="polite"
        >
          <svg className="h-4 w-4 -rotate-90" viewBox="0 0 24 24" aria-hidden="true">
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="3"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              fill="none"
              stroke="#FFC83F"
              strokeWidth="3"
              strokeDasharray={56.5}
              strokeDashoffset={56.5 - (56.5 * progressPct) / 100}
            />
          </svg>
          <span>{progressPct}%</span>
        </div>
      )}

      {/* Top-Right Toolbar: Auto-Rotate, Zoom, Fullscreen */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAutoRotate((a) => !a)}
          aria-label={autoRotate ? 'Pause auto-rotate' : 'Start auto-rotate'}
          title={autoRotate ? 'Pause rotation' : 'Auto-rotate'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
        >
          {autoRotate ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            setZoom((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))
          }
          aria-label="Zoom in"
          title="Zoom in"
          className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </button>

        {zoom > 1 && (
          <>
            <button
              type="button"
              onClick={() => {
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.35).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                });
              }}
              aria-label="Zoom out"
              title="Zoom out"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom"
              title="Reset zoom"
              className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen 360 view'}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-surface-card/90 border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Left / Right Step Buttons */}
      <button
        type="button"
        onClick={() => {
          setAutoRotate(false);
          onFirstInteract?.();
          setWrappedFrame(frameIndex - 1);
        }}
        aria-label="Previous angle"
        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-black/45 text-white hover:bg-black/65 transition-colors"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => {
          setAutoRotate(false);
          onFirstInteract?.();
          setWrappedFrame(frameIndex + 1);
        }}
        aria-label="Next angle"
        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 inline-flex h-9 w-9 items-center justify-center rounded-pill bg-black/45 text-white hover:bg-black/65 transition-colors"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Bottom Scrubber Slider */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2 rounded-pill bg-surface-card/90 backdrop-blur-sm border border-outline-variant px-3 py-1.5 shadow-card">
        <span className="font-mono text-[11px] font-bold text-primary tabular-nums w-9">
          {angleDeg}°
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          value={frameIndex}
          aria-label="Rotate vehicle angle"
          onChange={(e) => {
            velocityRef.current = 0;
            setAutoRotate(false);
            onFirstInteract?.();
            setWrappedFrame(Number(e.target.value));
          }}
          className={cn(
            'w-24 sm:w-32 accent-[#002046] cursor-pointer h-1.5'
          )}
        />
      </div>
    </div>
  );
};
