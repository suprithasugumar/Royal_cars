import React from 'react';
import { Link } from 'react-router-dom';
import { m, useInView, useReducedMotion } from 'framer-motion';
import {
  Award,
  Car as CarIcon,
  ChevronLeft,
  ChevronRight,
  Radio,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { Card, cn, formatINR } from '@royal-cars/ui';
import type { BrandItem, Car } from '../lib/types';
import { useCarPopup } from './CarPopupContext';

/* ============================================================================
 * 1) Staggered Word Reveal Heading
 * ========================================================================== */
export const WordRevealHeading: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const words = text.split(' ');

  if (reducedMotion) {
    return <h1 className={className}>{text}</h1>;
  }

  return (
    <h1 className={className} aria-label={text}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            style={{ animationDelay: `${idx * 40}ms` }}
            className="rc-word-rise inline-block"
          >
            {word}
          </span>
          {idx < words.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </h1>
  );
};

/* ============================================================================
 * 2) Animated Scroll-Triggered Counters
 * ========================================================================== */
const CounterNumber: React.FC<{
  target: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
}> = ({ target, decimals = 0, prefix = '', suffix = '' }) => {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reducedMotion = Boolean(useReducedMotion());
  const [val, setVal] = React.useState(reducedMotion ? target : 0);

  React.useEffect(() => {
    if (!inView || reducedMotion) {
      if (reducedMotion) setVal(target);
      return;
    }
    const start = performance.now();
    const duration = 950;
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reducedMotion, target]);

  const formatted =
    decimals > 0
      ? val.toFixed(decimals)
      : Math.round(val).toLocaleString('en-IN');

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export const TrustStatsCounters: React.FC = () => {
  const items = [
    { label: 'Cab Owners Served', target: 1400, suffix: '+', icon: Users },
    { label: 'Point Mechanical Checks', target: 120, suffix: '-pt', icon: ShieldCheck },
    { label: 'Trusted In Kolathur Since', target: 2014, suffix: '', icon: Award },
    { label: 'Google Customer Rating', target: 4.4, decimals: 1, suffix: '★', icon: Star },
  ];

  return (
    <section className="rc-container" aria-label="Showroom milestones">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.label}
              padding="md"
              className="flex items-center gap-3 border-outline-variant/80"
            >
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-gold-tint text-secondary"
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg sm:text-xl font-extrabold text-primary leading-tight">
                  <CounterNumber
                    target={item.target}
                    decimals={item.decimals}
                    suffix={item.suffix}
                  />
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-on-surface-variant truncate">
                  {item.label}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
};

/* ============================================================================
 * 3) "Just Added" Live API Ticker
 * ========================================================================== */
export const JustAddedTicker: React.FC<{ cars: Car[] }> = ({ cars }) => {
  const { openCarPopup } = useCarPopup();
  const reducedMotion = Boolean(useReducedMotion());
  const [index, setIndex] = React.useState(0);

  const items = React.useMemo(() => cars.slice(0, 6), [cars]);

  React.useEffect(() => {
    if (items.length <= 1 || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [items.length, reducedMotion]);

  if (items.length === 0) {
    return (
      <div
        className="bg-surface-card border-b border-outline-variant min-h-[37px]"
        aria-hidden="true"
      />
    );
  }
  const active = items[index] ?? items[0];

  return (
    <div className="bg-surface-card border-b border-outline-variant">
      <div className="rc-container py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-pill bg-success-container text-success px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0">
            <Radio className="h-3 w-3 motion-safe:animate-pulse" aria-hidden="true" />
            Just Added
          </span>
          <button
            type="button"
            onClick={() => openCarPopup(active.id, items.map((c) => c.id))}
            className="text-xs font-semibold text-on-surface hover:text-primary truncate text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded"
          >
            New: {active.title} ({active.registrationNumber}) &middot;{' '}
            <span className="font-display font-bold text-primary">
              {active.formattedPrice || formatINR(active.price)}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => openCarPopup(active.id, items.map((c) => c.id))}
          className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline shrink-0"
        >
          <span>Inspect 360°</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4) Scrolling Brand Marquee Strip
 * ========================================================================== */
export const BrandMarquee: React.FC<{ brands: BrandItem[] }> = ({ brands }) => {
  const reducedMotion = Boolean(useReducedMotion());
  if (brands.length === 0 || reducedMotion) return null;

  const track = [...brands, ...brands];

  return (
    <div
      className="rc-marquee-group overflow-hidden rounded-card border border-outline-variant bg-surface-card py-2.5 shadow-card"
      aria-label="Brands in stock marquee"
    >
      <div className="rc-animate-marquee flex w-max items-center gap-4 px-2">
        {track.map((b, idx) => (
          <Link
            key={`${b.brand}-${idx}`}
            to={`/cars?brand=${encodeURIComponent(b.brand)}`}
            className="inline-flex items-center gap-2 rounded-pill border border-outline-variant bg-surface-container/60 hover:bg-own-board-bg px-3.5 py-1.5 text-xs font-bold text-on-surface transition-colors whitespace-nowrap"
          >
            <CarIcon className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>{b.brand}</span>
            <span className="rounded-pill bg-surface-card px-1.5 py-0.5 text-[10px] font-mono text-on-surface-variant">
              {b.count}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
 * 5) Speedometer-style SVG Gauge for "120-Point Check"
 * ========================================================================== */
export const InspectionGaugeCard: React.FC = () => {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reducedMotion = Boolean(useReducedMotion());

  return (
    <div
      ref={ref}
      className="rounded-card border border-outline-variant bg-surface-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-card"
    >
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-28 shrink-0 flex items-end justify-center">
          <svg viewBox="0 0 120 72" className="w-full h-full overflow-visible" aria-hidden="true">
            <path
              d="M 12 62 A 48 48 0 0 1 108 62"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.16"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <m.path
              d="M 12 62 A 48 48 0 0 1 108 62"
              fill="none"
              stroke="#FFC83F"
              strokeWidth="10"
              strokeLinecap="round"
              initial={{ pathLength: reducedMotion ? 1 : 0 }}
              animate={{ pathLength: inView || reducedMotion ? 1 : 0 }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
            />
          </svg>
          <span className="absolute bottom-1 font-display text-lg font-extrabold text-primary tabular-nums">
            120/120
          </span>
        </div>

        <div>
          <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-secondary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Showroom Certified Quality
          </p>
          <p className="font-display text-base font-extrabold text-on-surface mt-0.5">
            120-Point Commercial Inspection Score
          </p>
          <p className="text-xs text-on-surface-variant mt-0.5 max-w-xl">
            Every T-Board car passes engine compression, CNG endorsement, suspension,
            brake &amp; Tamil Nadu RTO permit verification before listing.
          </p>
        </div>
      </div>

      <Link
        to="/cars"
        className="text-xs font-bold text-primary hover:underline whitespace-nowrap shrink-0"
      >
        Explore Inspected Stock &rarr;
      </Link>
    </div>
  );
};

/* ============================================================================
 * 6) Auto-Playing Testimonials Carousel (pause on hover & swipe)
 * ========================================================================== */
export interface TestimonialItem {
  name: string;
  location: string;
  quote: string;
}

export const TestimonialsCarousel: React.FC<{ items: TestimonialItem[] }> = ({
  items,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const [active, setActive] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const touchStartX = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (paused || reducedMotion || items.length <= 1) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % items.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion, items.length]);

  const goPrev = () =>
    setActive((prev) => (prev === 0 ? items.length - 1 : prev - 1));
  const goNext = () => setActive((prev) => (prev + 1) % items.length);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (dx > 40) goPrev();
        else if (dx < -40) goNext();
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((review, idx) => {
          const highlighted = idx === active;
          return (
            <Card
              key={review.name}
              padding="md"
              className={cn(
                'flex flex-col justify-between gap-3 transition-all duration-300',
                highlighted && 'border-secondary-container ring-1 ring-secondary-container/50 shadow-card-hover'
              )}
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-0.5" role="img" aria-label="5 out of 5 stars">
                  {[0, 1, 2, 3, 4].map((starIdx) => (
                    <Star
                      key={starIdx}
                      className="h-4 w-4 fill-[#FFC83F] text-[#D4A017]"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm text-on-surface leading-relaxed">
                  &ldquo;{review.quote}&rdquo;
                </p>
              </div>
              <div className="pt-2 border-t border-outline-variant/60">
                <p className="font-display text-xs font-bold text-on-surface">
                  {review.name}
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  {review.location}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Carousel Controls */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous review"
          className="inline-flex h-10 w-10 items-center justify-center rounded-pill border border-outline-variant bg-surface-card text-on-surface hover:bg-surface-container"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="flex items-center gap-1">
          {items.map((r, idx) => (
            <button
              key={r.name}
              type="button"
              onClick={() => setActive(idx)}
              aria-label={`Show review ${idx + 1}`}
              aria-current={idx === active}
              className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center px-1 rounded-pill hover:bg-surface-container/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
            >
              <span
                className={cn(
                  'block h-2 rounded-pill transition-all',
                  idx === active ? 'w-6 bg-primary' : 'w-2 bg-outline-variant'
                )}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next review"
          className="inline-flex h-10 w-10 items-center justify-center rounded-pill border border-outline-variant bg-surface-card text-on-surface hover:bg-surface-container"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 7) Subtle Dashed Road-Line Divider
 * ========================================================================== */
export const RoadLineDivider: React.FC = () => (
  <div className="rc-container" aria-hidden="true">
    <div className="h-[2px] w-full bg-[repeating-linear-gradient(90deg,rgb(var(--rc-gold-accent)/0.45)_0_18px,transparent_18px_34px)] rounded-pill" />
  </div>
);
