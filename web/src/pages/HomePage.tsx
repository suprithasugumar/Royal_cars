import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { m, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Car as CarIcon,
  ChevronRight,
  Handshake,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { BUSINESS_INFO, Button, Card, Select } from '@royal-cars/ui';
import { CarCard } from '../components/CarCard';
import {
  BrandMarquee,
  InspectionGaugeCard,
  JustAddedTicker,
  RoadLineDivider,
  TestimonialsCarousel,
  TrustStatsCounters,
  WordRevealHeading,
} from '../components/HomeDynamics';
import { useShowroom } from '../components/ShowroomContext';
import { BrandGridSkeleton, CarCardSkeleton } from '../components/Skeletons';
import { fetchBrands, fetchCars, resolveAssetUrl } from '../lib/api';
import { useDocumentMeta } from '../lib/seo';

const BUDGET_OPTIONS = [
  { label: 'All Budgets', value: '' },
  { label: 'Under ₹6L', value: 'under-6l' },
  { label: '₹6L–₹10L', value: '6l-10l' },
  { label: 'Above ₹10L', value: 'above-10l' },
];

const FUEL_OPTIONS = [
  { label: 'All Fuel Types', value: '' },
  { label: 'Petrol', value: 'Petrol' },
  { label: 'Diesel', value: 'Diesel' },
  { label: 'CNG', value: 'CNG' },
  { label: 'Diesel + CNG', value: 'Diesel+CNG' },
  { label: 'Petrol + CNG', value: 'Petrol+CNG' },
  { label: 'Electric', value: 'Electric' },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: 'T-Board FC & Permit Ready',
    description:
      'Active Tamil Nadu state permit, valid Fitness Certificate, and verified commercial endorsements.',
    icon: ShieldCheck,
  },
  {
    title: '120-Point Mechanical Check',
    description:
      'Engine, suspension, AC cooling, and odometer authenticity inspected at our Kolathur bay.',
    icon: Wrench,
  },
  {
    title: 'Same-Day Finance & RC',
    description:
      'Fast loan approvals and RTO ownership transfer handled end-to-end across Chennai.',
    icon: BadgeCheck,
  },
  {
    title: 'Zero Hidden Commission',
    description:
      'Direct showroom pricing with upfront documentation and zero surprise brokerage fees.',
    icon: Handshake,
  },
];

const TESTIMONIALS = [
  {
    name: 'Saravanan M.',
    location: 'Kolathur, Chennai · 2021 Dzire Tour S',
    quote:
      'Picked up a clean T-Board Dzire Tour S with fresh FC and permit in a single day. No hidden charges and transparent paperwork.',
  },
  {
    name: 'Deepa Sundaram',
    location: 'Kolathur, Chennai · 2022 Hyundai Aura SX CNG',
    quote:
      'Very polite team in Senthil Nagar. They verified all FC & permit papers upfront and completed T-Board RC transfer smoothly within days.',
  },
  {
    name: 'Prakash Rajendran',
    location: 'Perambur, Chennai · 2021 Ertiga Tour M',
    quote:
      'Bought my second Ertiga CNG cab from Royal Cars. Genuine odometer reading and fast finance approval with low down payment.',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { settings } = useShowroom();
  const reducedMotion = Boolean(useReducedMotion());

  const [brand, setBrand] = React.useState('');
  const [budget, setBudget] = React.useState('');
  const [fuel, setFuel] = React.useState('');

  const { data: brands = [], isLoading: brandsLoading } = useQuery({
    queryKey: ['brands'],
    queryFn: fetchBrands,
    staleTime: 60 * 1000,
  });

  const { data: featuredRes, isLoading: featuredLoading } = useQuery({
    queryKey: ['cars', 'featured'],
    queryFn: () => fetchCars({ featured: true, status: 'AVAILABLE', limit: 8 }),
    staleTime: 60 * 1000,
  });

  const { data: recentTickerRes } = useQuery({
    queryKey: ['cars', 'just-added-ticker'],
    queryFn: () => fetchCars({ status: 'AVAILABLE', sort: 'newest', limit: 6 }),
    staleTime: 60 * 1000,
  });

  const autoDealerJsonLd = React.useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'AutoDealer',
      name: settings.dealershipName,
      telephone: `+91${settings.phone.replace(/[^\d]/g, '').slice(-10)}`,
      hasMap: settings.mapUrl,
      address: {
        '@type': 'PostalAddress',
        streetAddress: BUSINESS_INFO.streetAddress,
        addressLocality: BUSINESS_INFO.addressLocality,
        addressRegion: BUSINESS_INFO.addressRegion,
        postalCode: BUSINESS_INFO.postalCode,
        addressCountry: BUSINESS_INFO.addressCountry,
      },
      openingHours: settings.openingHours,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: BUSINESS_INFO.ratingValue,
        reviewCount: BUSINESS_INFO.ratingCount,
      },
    }),
    [settings]
  );

  useDocumentMeta({
    title: `${settings.dealershipName} | ${BUSINESS_INFO.tagline}`,
    description: `Browse verified T-Board yellow-plate commercial cars at ${settings.dealershipName}, ${settings.address}. Active FC & permit ready.`,
    jsonLd: autoDealerJsonLd,
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (brand) params.set('brand', brand);
    if (fuel) params.set('fuel', fuel);
    if (budget === 'under-6l') {
      params.set('budgetMax', '600000');
    } else if (budget === '6l-10l') {
      params.set('budgetMin', '600000');
      params.set('budgetMax', '1000000');
    } else if (budget === 'above-10l') {
      params.set('budgetMin', '1000000');
    }
    const qs = params.toString();
    navigate(`/cars${qs ? `?${qs}` : ''}`);
  };

  const featuredCars = featuredRes?.data ?? [];
  const tickerCars = recentTickerRes?.data ?? featuredCars;
  const heroCarImage = resolveAssetUrl(
    featuredCars[0]?.photos?.[0]?.url || '/seed-images/dzire-tour-s.svg'
  );

  const brandSelectOptions = [
    { label: 'All Brands', value: '' },
    ...brands.map((b) => ({
      label: `${b.brand} (${b.count})`,
      value: b.brand,
    })),
  ];

  return (
    <div className="flex flex-col gap-10 md:gap-12 pb-6">
      {/* Live "Just Added" Stock Activity Strip */}
      <JustAddedTicker cars={tickerCars} />

      {/* Hero + Responsive Search Card */}
      <section aria-label="Showroom introduction">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#002046] via-[#042859] to-[#001836] text-white pt-8 pb-12 md:py-12 xl:py-14">
          {/* Slow-moving gold ambient light streaks (compositor-only CSS keyframes) */}
          {!reducedMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(255,200,63,0.22) 0%, transparent 68%)',
                }}
                className="rc-glow-drift absolute -top-24 -left-16 h-64 w-[520px]"
              />
              <div
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(255,200,63,0.16) 0%, transparent 68%)',
                  animationDelay: '-7s',
                }}
                className="rc-glow-drift absolute -bottom-24 right-0 h-56 w-[440px]"
              />
            </div>
          )}

          <div className="rc-container relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Left Copy & CTAs */}
            <div className="md:col-span-7 xl:col-span-6 flex flex-col items-start">
              <span className="inline-flex items-center rounded-pill bg-[#FFC83F] px-3.5 py-1 text-xs font-bold text-[#261A00] tracking-tight mb-4">
                {BUSINESS_INFO.tagline}
              </span>

              <WordRevealHeading
                text="Quality T-Board Cars You Can Put on the Road Today"
                className="font-display text-hero-fluid font-extrabold text-white"
              />

              <p className="mt-3 text-body-fluid text-white/80 max-w-xl">
                Handpicked yellow-board T-Board sedans and MUVs with active FC
                &amp; permit at transparent prices in {BUSINESS_INFO.streetAddress},{' '}
                {BUSINESS_INFO.addressLocality}.
              </p>

              <div
                className={
                  reducedMotion
                    ? 'mt-6 flex flex-col sm:flex-row gap-3 w-full sm:w-auto'
                    : 'mt-6 flex flex-col sm:flex-row gap-3 w-full sm:w-auto rc-hero-float'
                }
              >
                <Link to="/cars" className="w-full sm:w-auto group">
                  <Button
                    variant="gold"
                    fullWidth
                    size="lg"
                    rightIcon={
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    }
                    className="sm:px-6"
                  >
                    Browse Inventory
                  </Button>
                </Link>
                <Link to="/sell" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    fullWidth
                    size="lg"
                    className="bg-transparent border-white/40 text-white hover:bg-white/10 sm:px-6"
                  >
                    Sell Your Car
                  </Button>
                </Link>
              </div>
            </div>

            {/* Tablet/Laptop Right Column Search Card (768px - 1279px) */}
            <div className="hidden md:block xl:hidden md:col-span-5">
              <Card padding="md" className="shadow-toast">
                <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3">
                  <p className="font-display text-sm font-bold text-on-surface">
                    Find Your Next Vehicle
                  </p>
                  <Select
                    label="Brand"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    options={brandSelectOptions}
                  />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <Select
                      label="Budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      options={BUDGET_OPTIONS}
                    />
                    <Select
                      label="Fuel Type"
                      value={fuel}
                      onChange={(e) => setFuel(e.target.value)}
                      options={FUEL_OPTIONS}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    size="lg"
                    leftIcon={<Search className="h-4 w-4" />}
                  >
                    Search Cars
                  </Button>
                </form>
              </Card>
            </div>

            {/* Desktop Large Hero Image Panel with Driving Entrance (≥1280px) */}
            <div
              className={
                reducedMotion
                  ? 'hidden xl:block xl:col-span-6'
                  : 'hidden xl:block xl:col-span-6 rc-hero-drive'
              }
            >
              <div className="relative aspect-[4/3] w-full rounded-card overflow-hidden border border-white/15 shadow-toast bg-[#0D2B59]">
                <img
                  src={heroCarImage}
                  alt="Royal Cars Kolathur featured showroom vehicle"
                  width={800}
                  height={600}
                  fetchPriority="high"
                  className="h-full w-full object-cover object-top"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#002046] via-[#002046]/35 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-[#002046]/90 backdrop-blur-sm px-5 py-4 border-t border-white/15 flex items-end justify-between gap-4">
                  <div>
                    <span className="inline-flex rounded-pill bg-[#FFC83F] px-2.5 py-0.5 text-[11px] font-bold text-[#261A00] mb-1.5">
                      120-Point Inspected
                    </span>
                    <p className="font-display text-lg font-extrabold text-white">
                      {BUSINESS_INFO.streetAddress}, {BUSINESS_INFO.addressLocality}
                    </p>
                    <p className="text-xs text-white/80">
                      {settings.openingHours} · Same-day RC &amp; Finance
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Stacked Search Card (<768px) & Desktop Horizontal Search Bar (≥1280px) */}
        <div className="rc-container -mt-6 md:hidden xl:block xl:-mt-8 relative z-10">
          <Card padding="md" className="shadow-card-hover">
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 xl:grid-cols-4 gap-3 items-end"
            >
              <Select
                label="Brand"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                options={brandSelectOptions}
              />

              <div className="grid grid-cols-2 xl:contents gap-3">
                <Select
                  label="Budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  options={BUDGET_OPTIONS}
                />
                <Select
                  label="Fuel Type"
                  value={fuel}
                  onChange={(e) => setFuel(e.target.value)}
                  options={FUEL_OPTIONS}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                size="lg"
                leftIcon={<Search className="h-4 w-4" />}
                className="h-11"
              >
                Search Cars
              </Button>
            </form>
          </Card>
        </div>
      </section>

      {/* Trust Milestones Animated Counters */}
      <TrustStatsCounters />

      {/* Featured Cars in Kolathur */}
      <section className="rc-container flex flex-col gap-4" aria-labelledby="featured-heading">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              id="featured-heading"
              className="font-display text-section-fluid font-extrabold text-on-surface"
            >
              Featured T-Board Cars in Kolathur
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
              FC &amp; permit ready yellow-board vehicles inspected for immediate fleet deployment.
            </p>
          </div>
          <Link
            to="/cars"
            className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-semibold text-primary hover:underline min-h-[44px] px-1 shrink-0"
          >
            <span>View All</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {featuredLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5">
            <CarCardSkeleton />
            <CarCardSkeleton />
            <CarCardSkeleton />
            <CarCardSkeleton />
          </div>
        ) : featuredCars.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5">
            {featuredCars.map((car, idx) => (
              <m.div
                key={car.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.05, 0.25) }}
                className="h-full"
              >
                <CarCard
                  car={car}
                  contextIds={featuredCars.map((c) => c.id)}
                  priority={idx < 2}
                />
              </m.div>
            ))}
          </div>
        ) : (
          <Card padding="md" className="text-center text-sm text-on-surface-variant">
            No featured cars right now.{' '}
            <Link to="/cars" className="font-semibold text-primary underline">
              Browse all stock
            </Link>
          </Card>
        )}
      </section>

      {/* Popular Brands We Stock */}
      <section className="rc-container flex flex-col gap-4" aria-labelledby="brands-heading">
        <h2
          id="brands-heading"
          className="font-display text-section-fluid font-extrabold text-on-surface"
        >
          Popular Brands We Stock
        </h2>

        {brandsLoading ? (
          <BrandGridSkeleton />
        ) : (
          <div className="flex flex-col gap-3">
            <BrandMarquee brands={brands} />
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {brands.map((item) => (
                <Link
                  key={item.brand}
                  to={`/cars?brand=${encodeURIComponent(item.brand)}`}
                  className="group rounded-card border border-outline-variant bg-surface-card p-3.5 shadow-card hover:shadow-card-hover transition-shadow flex items-center justify-between gap-2 min-h-[68px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-own-board-bg text-primary"
                      aria-hidden="true"
                    >
                      <CarIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-on-surface truncate">
                        {item.brand}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">
                        {item.count} {item.count === 1 ? 'car' : 'cars'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 text-outline shrink-0 group-hover:translate-x-0.5 transition-transform"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <RoadLineDivider />

      {/* Why Choose Royal Cars */}
      <section className="rc-container flex flex-col gap-4" aria-labelledby="why-heading">
        <h2
          id="why-heading"
          className="font-display text-section-fluid font-extrabold text-on-surface"
        >
          Why Choose Royal Cars
        </h2>

        <InspectionGaugeCard />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {WHY_CHOOSE_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <m.div
                key={item.title}
                initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.26, delay: idx * 0.06 }}
              >
                <Card padding="md" className="flex flex-col gap-2.5 h-full">
                  <m.span
                    initial={reducedMotion ? undefined : { scale: 0.7 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: 'spring', stiffness: 320, damping: 18, delay: idx * 0.06 }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-btn bg-gold-tint text-secondary"
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </m.span>
                  <h3 className="font-display text-base font-bold text-on-surface">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                    {item.description}
                  </p>
                </Card>
              </m.div>
            );
          })}
        </div>
      </section>

      <RoadLineDivider />

      {/* What Chennai Buyers Say (Auto-Playing Carousel) */}
      <section className="rc-container flex flex-col gap-4" aria-labelledby="reviews-heading">
        <h2
          id="reviews-heading"
          className="font-display text-section-fluid font-extrabold text-on-surface"
        >
          What Chennai Buyers Say
        </h2>

        <TestimonialsCarousel items={TESTIMONIALS} />
      </section>

      {/* Navy CTA Card */}
      <section className="rc-container" aria-label="Sell your car">
        <div className="rounded-card bg-[#002046] text-white p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5 shadow-card">
          <div className="flex flex-col gap-2 max-w-xl">
            <span className="inline-flex self-start rounded-pill bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#FFC83F]">
              Instant Kolathur Valuation
            </span>
            <h2 className="font-display text-section-fluid font-extrabold leading-snug">
              Want to Sell Your T-Board Car?
            </h2>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              We purchase T-Board yellow-plate cars across Chennai with 30-minute
              evaluation, instant payout, and complete RTO permit transfer.
            </p>
          </div>
          <Link to="/sell" className="w-full md:w-auto shrink-0">
            <Button
              variant="gold"
              fullWidth
              size="lg"
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="md:px-6"
            >
              Get Instant Quote
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
};
