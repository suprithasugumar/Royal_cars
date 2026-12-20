import React from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BUSINESS_INFO,
  Badge,
  Button,
  Card,
  cn,
  formatINR,
  formatKm,
  useToast,
} from '@royal-cars/ui';
import { fetchCarById, resolveAssetUrl } from '../lib/api';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatEmiHint,
  formatFuelLabel,
  formatMonthYear,
  isFutureDate,
} from '../lib/formatters';
import { useDocumentMeta } from '../lib/seo';
import { useShowroom } from './ShowroomContext';
import { CarViewer3D } from './viewer/CarViewer3D';

const LazyTestDriveBookingCard = React.lazy(
  () => import('./TestDriveBookingCard')
);

function isNewArrival(createdAt?: string): boolean {
  if (!createdAt) return false;
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return Date.now() - created <= 7 * 24 * 60 * 60 * 1000;
}

export interface CarDetailModalProps {
  carId: string | null;
  carListIds?: string[];
  onClose: () => void;
  onSelectCar: (id: string) => void;
  updateSeoMeta?: boolean;
}

export const CarDetailModal: React.FC<CarDetailModalProps> = ({
  carId,
  carListIds = [],
  onClose,
  onSelectCar,
  updateSeoMeta = true,
}) => {
  const { settings } = useShowroom();
  const { pushToast } = useToast();
  const reducedMotion = Boolean(useReducedMotion());
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const mobileCloseBtnRef = React.useRef<HTMLButtonElement>(null);
  const closeBtnRef = React.useRef<HTMLButtonElement>(null);
  const detailsScrollRef = React.useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['car', carId],
    queryFn: () => fetchCarById(carId!),
    enabled: Boolean(carId),
  });

  const car = data?.data;
  const similarCars = React.useMemo(() => {
    const fromApi = data?.similarCars ?? [];
    return fromApi.filter((c) => c.status === 'AVAILABLE');
  }, [data]);

  const currentIdx = carId ? carListIds.indexOf(carId) : -1;
  const prevCarId =
    currentIdx > 0 ? carListIds[currentIdx - 1] : null;
  const nextCarId =
    currentIdx >= 0 && currentIdx < carListIds.length - 1
      ? carListIds[currentIdx + 1]
      : null;

  React.useEffect(() => {
    detailsScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [carId]);

  // Body scroll lock + focus initialization while open
  React.useEffect(() => {
    if (!carId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const desktopBtn = closeBtnRef.current;
      const mobileBtn = mobileCloseBtnRef.current;
      if (desktopBtn && desktopBtn.offsetParent !== null) {
        desktopBtn.focus();
      } else if (mobileBtn && mobileBtn.offsetParent !== null) {
        mobileBtn.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [carId]);

  // Escape key & strict Tab focus trap inside modal
  React.useEffect(() => {
    if (!carId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [carId, onClose]);

  const coverPhotoUrl = resolveAssetUrl(car?.photos?.[0]?.url);

  const vehicleJsonLd = React.useMemo(() => {
    if (!car) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'Vehicle',
      name: car.title,
      brand: { '@type': 'Brand', name: car.brand },
      model: car.model,
      vehicleModelDate: String(car.year),
      mileageFromOdometer: {
        '@type': 'QuantitativeValue',
        value: car.kmDriven,
        unitCode: 'KMT',
      },
      fuelType: formatFuelLabel(car.fuelType),
      vehicleTransmission: car.transmission,
      image: coverPhotoUrl ? [coverPhotoUrl] : undefined,
      offers: {
        '@type': 'Offer',
        price: car.price,
        priceCurrency: 'INR',
        availability:
          car.status === 'AVAILABLE'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/SoldOut',
      },
    };
  }, [car, coverPhotoUrl]);

  useDocumentMeta({
    enabled: Boolean(updateSeoMeta),
    title:
      car
        ? `${car.title} (${formatINR(car.price)}) | Royal Cars Kolathur`
        : 'Vehicle Details | Royal Cars Kolathur',
    description:
      car
        ? `${car.title} · ${formatKm(car.kmDriven)} · ${formatFuelLabel(car.fuelType)} · T-Board commercial vehicle at ${BUSINESS_INFO.dealershipName}, ${BUSINESS_INFO.cityShort}.`
        : '',
    ogImage: coverPhotoUrl || undefined,
    ogType: car ? 'product' : 'website',
    jsonLd: vehicleJsonLd,
  });

  const handleShare = async () => {
    const url = window.location.href;
    const shareTitle = car ? `${car.title} — Royal Cars Kolathur` : 'Royal Cars';
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        pushToast({
          tone: 'success',
          title: 'Link copied',
          description: 'Car listing URL copied to clipboard.',
        });
      }
    } catch {
      // cancelled share
    }
  };

  if (!carId) return null;

  const isSold = car?.status === 'SOLD';
  const fcValidText = formatMonthYear(car?.fcValidTill);
  const permitValidText = formatMonthYear(car?.permitValidTill);
  const insuranceValidText = formatMonthYear(car?.insuranceValidTill);
  const fcIsValid = isFutureDate(car?.fcValidTill);
  const permitIsValid = isFutureDate(car?.permitValidTill);

  const specRows: Array<{
    label: string;
    value: string;
    validityStatus?: 'valid' | 'expired';
  }> = car
    ? [
        { label: 'Registration Year', value: String(car.year) },
        { label: 'Kilometers Driven', value: formatKm(car.kmDriven) },
        { label: 'Fuel Type', value: formatFuelLabel(car.fuelType) },
        { label: 'Transmission', value: car.transmission },
        { label: 'Ownership', value: `${car.owners} Owner` },
        {
          label: 'FC Valid Till',
          value: fcValidText
            ? fcIsValid
              ? `Valid till ${fcValidText}`
              : `Expired (${fcValidText})`
            : 'Expired / Renewal Due',
          validityStatus: fcIsValid ? 'valid' : 'expired',
        },
        {
          label: 'Permit Valid Till',
          value: permitValidText
            ? permitIsValid
              ? `Valid till ${permitValidText}`
              : `Expired (${permitValidText})`
            : 'Expired / Renewal Due',
          validityStatus: permitIsValid ? 'valid' : 'expired',
        },
        {
          label: 'Insurance',
          value: car.insuranceType
            ? insuranceValidText
              ? `${car.insuranceType} (till ${insuranceValidText})`
              : car.insuranceType
            : insuranceValidText
              ? `Valid till ${insuranceValidText}`
              : 'Available at Showroom',
        },
      ]
    : [];

  const telHref = buildTelHref(settings.phone);
  const whatsAppHref = car
    ? buildWhatsAppHref(
        settings.whatsappNumber,
        `Hi Royal Cars Kolathur, I'm interested in the ${car.title} (${car.registrationNumber}, ${formatINR(car.price)}). Please share more details.`
      )
    : buildWhatsAppHref(
        settings.whatsappNumber,
        `Hi Royal Cars Kolathur, I'd like details on this T-Board car.`
      );

  const panelInner = (
    <>
            {/* Top-Right & Navigation Controls Floating Header on Mobile / Clean Header on Top */}
            <div className="absolute top-3 left-3 right-3 z-30 pointer-events-none flex items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5">
                {prevCarId && (
                  <button
                    type="button"
                    onClick={() => onSelectCar(prevCarId)}
                    aria-label="Previous vehicle"
                    title="Previous vehicle"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-surface-card/90 backdrop-blur-sm border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
                {nextCarId && (
                  <button
                    type="button"
                    onClick={() => onSelectCar(nextCarId)}
                    aria-label="Next vehicle"
                    title="Next vehicle"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-surface-card/90 backdrop-blur-sm border border-outline-variant text-on-surface hover:bg-surface-container shadow-card"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 lg:hidden">
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share vehicle link"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-surface-card/90 backdrop-blur-sm border border-outline-variant text-on-surface shadow-card"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  ref={mobileCloseBtnRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close vehicle details"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-pill bg-[#002046] text-white shadow-card"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* LEFT (~58% desktop, 45vh mobile): 3-Tier Interactive Viewer */}
            <div className="h-[45dvh] shrink-0 lg:h-full lg:w-[58%] border-b lg:border-b-0 lg:border-r border-outline-variant">
              <CarViewer3D
                car={car}
                isLoading={isLoading}
                isError={isError}
                onRetry={() => void refetch()}
                reducedMotion={reducedMotion}
              />
            </div>

            {/* RIGHT (~42% desktop): Scrollable Details Panel */}
            <div className="flex-1 min-h-0 lg:w-[42%] flex flex-col bg-surface-card">
              {/* Desktop Top Action Strip */}
              <div className="hidden lg:flex items-center justify-between gap-2 px-5 py-3 border-b border-outline-variant shrink-0">
                <span className="font-mono text-xs font-semibold text-on-surface-variant">
                  {car ? car.registrationNumber : 'Loading vehicle...'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Share vehicle link"
                    title="Share link"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-outline-variant text-on-surface hover:bg-surface-container"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    ref={closeBtnRef}
                    type="button"
                    onClick={onClose}
                    aria-label="Close vehicle details"
                    title="Close (Esc)"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-outline-variant bg-surface-container text-on-surface hover:bg-error-container hover:text-error"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div
                ref={detailsScrollRef}
                className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 pb-24 lg:pb-6 flex flex-col gap-5"
              >
                {isLoading ? (
                  <div className="flex flex-col gap-3 animate-pulse">
                    <div className="h-6 w-36 rounded-pill bg-surface-container" />
                    <div className="h-8 w-4/5 rounded bg-surface-container" />
                    <div className="h-9 w-44 rounded bg-surface-container" />
                    <div className="h-52 w-full rounded-card bg-surface-container" />
                  </div>
                ) : isError || !car ? (
                  <Card padding="md" className="text-center flex flex-col items-center gap-3">
                    <h2
                      id="popup-car-title"
                      className="font-display text-lg font-extrabold text-on-surface"
                    >
                      Vehicle Not Found
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      This listing may have been removed or the URL is incorrect.
                    </p>
                    <Link to="/cars" onClick={onClose}>
                      <Button variant="primary" size="sm">
                        Browse Car Stock
                      </Button>
                    </Link>
                  </Card>
                ) : (
                  <>
                    {/* 1. Badges */}
                    <m.div
                      initial={updateSeoMeta || reducedMotion ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center gap-1.5 flex-wrap"
                    >
                      <Badge variant="t-board">T-Board</Badge>
                      <Badge variant={isSold ? 'sold' : 'available'}>
                        {isSold ? 'Sold' : 'Available'}
                      </Badge>
                      {car.featured && !isSold && (
                        <Badge variant="featured">Featured</Badge>
                      )}
                      {isNewArrival(car.createdAt) && !isSold && (
                        <span className="rc-badge-pulse inline-flex items-center gap-1 rounded-pill bg-[#FFC83F] border border-[#D4A017] px-2.5 py-1 text-[11px] font-bold text-[#002046]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          New Arrival
                        </span>
                      )}
                    </m.div>

                    {/* 2. Title + Price + EMI Hint + Mono Reg Number */}
                    <m.div
                      initial={updateSeoMeta || reducedMotion ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: 0.04 }}
                      className="flex flex-col gap-2"
                    >
                      <h2
                        id="popup-car-title"
                        className="font-display text-xl lg:text-2xl font-extrabold text-on-surface leading-tight"
                      >
                        {car.title}
                      </h2>

                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span
                          className={cn(
                            'font-display text-2xl lg:text-3xl font-extrabold tabular-nums',
                            isSold
                              ? 'line-through text-on-surface-variant'
                              : 'text-primary'
                          )}
                        >
                          {car.formattedPrice || formatINR(car.price)}
                        </span>
                        {!isSold && (
                          <span className="text-xs font-semibold text-success bg-success-container px-2.5 py-1 rounded-pill">
                            {formatEmiHint(car.price)}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="inline-flex items-center rounded-btn bg-surface-container border border-outline-variant px-2.5 py-1 font-mono text-xs font-semibold text-on-surface tracking-wider tabular-nums">
                          {car.registrationNumber}
                        </span>
                      </div>
                    </m.div>

                    {/* 3. Vehicle Specifications Table */}
                    <m.section
                      aria-label="Vehicle Specifications"
                      initial={updateSeoMeta || reducedMotion ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: 0.08 }}
                      className="flex flex-col gap-2"
                    >
                      <h3
                        id="specs-heading"
                        className="font-display text-sm font-extrabold text-on-surface uppercase tracking-wide"
                      >
                        Vehicle Specifications
                      </h3>
                      <div className="rounded-card border border-outline-variant overflow-hidden">
                        <dl className="divide-y divide-outline-variant/60">
                          {specRows.map((row, idx) => (
                            <div
                              key={row.label}
                              className={cn(
                                'px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm',
                                idx % 2 === 0
                                  ? 'bg-surface-container/60'
                                  : 'bg-surface-card'
                              )}
                            >
                              <dt className="font-medium text-on-surface-variant">
                                {row.label}
                              </dt>
                              <dd className="text-right font-semibold text-on-surface">
                                {row.validityStatus === 'valid' ? (
                                  <span className="inline-flex items-center gap-1 rounded-pill bg-success-container text-success px-2.5 py-0.5 text-xs font-semibold">
                                    <ShieldCheck
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    {row.value}
                                  </span>
                                ) : row.validityStatus === 'expired' ? (
                                  <span className="inline-flex items-center gap-1 rounded-pill bg-error-container text-error px-2.5 py-0.5 text-xs font-semibold">
                                    <AlertCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    {row.value}
                                  </span>
                                ) : (
                                  row.value
                                )}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </m.section>

                    {/* 4. Inspection & Description */}
                    <m.section
                      aria-label="Inspection and Description"
                      initial={updateSeoMeta || reducedMotion ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: 0.12 }}
                      className="flex flex-col gap-1.5"
                    >
                      <h3 className="font-display text-sm font-extrabold text-on-surface uppercase tracking-wide">
                        Inspection &amp; Description
                      </h3>
                      <p className="text-xs sm:text-sm text-on-surface leading-relaxed rounded-card border border-outline-variant bg-surface-container/40 p-3.5">
                        {car.description ||
                          'Verified by Royal Cars Kolathur with 120-point mechanical and commercial paper inspection.'}
                      </p>
                    </m.section>

                    {/* 5. Test Drive Booking OR Sold Notice */}
                    <m.section
                      aria-label={isSold ? 'Sold vehicle status' : 'Book a Test Drive'}
                      initial={updateSeoMeta || reducedMotion ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: 0.16 }}
                    >
                      {isSold ? (
                        <Card
                          padding="md"
                          className="border-sold-badge/30 bg-error-container/40 flex flex-col gap-2"
                        >
                          <h3 className="font-display text-base font-extrabold text-error">
                            This car has been sold
                          </h3>
                          <p className="text-xs text-on-surface leading-relaxed">
                            Explore similar verified T-Board stock below or
                            message {BUSINESS_INFO.contactPerson} on WhatsApp.
                          </p>
                        </Card>
                      ) : (
                        <React.Suspense
                          fallback={
                            <div className="h-64 rounded-card border border-outline-variant bg-surface-container/60 animate-pulse" />
                          }
                        >
                          <LazyTestDriveBookingCard car={car} />
                        </React.Suspense>
                      )}
                    </m.section>

                    {/* 6. Desktop Call Dealer & WhatsApp Buttons */}
                    <div className="hidden lg:grid grid-cols-2 gap-2.5">
                      <a href={telHref} className="w-full">
                        <Button
                          variant="primary"
                          size="lg"
                          fullWidth
                          leftIcon={<Phone className="h-4 w-4" />}
                        >
                          Call Dealer
                        </Button>
                      </a>
                      <a
                        href={whatsAppHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full"
                      >
                        <Button
                          variant="whatsapp"
                          size="lg"
                          fullWidth
                          leftIcon={<MessageCircle className="h-4 w-4" />}
                        >
                          WhatsApp
                        </Button>
                      </a>
                    </div>

                    {/* 7. Similar Available T-Board Stock */}
                    {similarCars.length > 0 && (
                      <section aria-label="Similar available cars" className="flex flex-col gap-2.5 pt-1">
                        <h3 className="font-display text-sm font-extrabold text-on-surface uppercase tracking-wide">
                          {isSold ? 'Similar Available T-Board Cars' : 'Similar Stock'}
                        </h3>
                        <div className="grid grid-cols-2 gap-2.5">
                          {similarCars.slice(0, 4).map((sim) => (
                            <button
                              key={sim.id}
                              type="button"
                              onClick={() => onSelectCar(sim.id)}
                              className="text-left rounded-card border border-outline-variant bg-surface-container/40 hover:bg-surface-container overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
                            >
                              <div className="relative aspect-[4/3] w-full bg-surface-container overflow-hidden">
                                {sim.photos[0] && (
                                  <>
                                    <img
                                      src={resolveAssetUrl(sim.photos[0].url)}
                                      alt=""
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-lg opacity-25"
                                    />
                                    <img
                                      src={resolveAssetUrl(sim.photos[0].url)}
                                      alt={sim.title}
                                      className="relative z-[1] h-full w-full object-contain"
                                    />
                                  </>
                                )}
                              </div>
                              <div className="p-2 flex flex-col gap-0.5">
                                <p className="font-display text-xs font-bold text-on-surface line-clamp-1">
                                  {sim.title}
                                </p>
                                <p className="font-display text-xs font-extrabold text-primary tabular-nums">
                                  {sim.formattedPrice || formatINR(sim.price)}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>

              {/* Sticky Bottom Call/WhatsApp Bar (<1024px) */}
              {car && (
                <div className="lg:hidden sticky bottom-0 left-0 right-0 z-30 border-t border-outline-variant bg-surface-card/95 backdrop-blur-md px-4 py-2.5 rc-safe-bottom">
                  <div className="grid grid-cols-2 gap-2.5">
                    <a href={telHref} className="w-full">
                      <Button
                        variant="primary"
                        fullWidth
                        size="lg"
                        leftIcon={<Phone className="h-4 w-4" />}
                      >
                        Call Dealer
                      </Button>
                    </a>
                    <a
                      href={whatsAppHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full"
                    >
                      <Button
                        variant="whatsapp"
                        fullWidth
                        size="lg"
                        leftIcon={<MessageCircle className="h-4 w-4" />}
                      >
                        WhatsApp
                      </Button>
                    </a>
                  </div>
                </div>
              )}
            </div>
    </>
  );

  const modalNode = updateSeoMeta ? (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/70 lg:p-5"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-car-title"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative flex flex-col lg:flex-row w-full bg-surface-card text-on-surface border border-outline-variant shadow-toast overflow-hidden',
          'h-[100dvh] lg:h-[85dvh] lg:max-h-[85dvh] lg:w-[min(1100px,94vw)] lg:rounded-card'
        )}
      >
        {panelInner}
      </div>
    </div>
  ) : (
    <AnimatePresence>
      {carId && (
        <m.div
          key="car-popup-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.1 : 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/65 backdrop-blur-sm lg:p-5"
        >
          <m.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="popup-car-title"
            onClick={(e) => e.stopPropagation()}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 24 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 18 }
            }
            transition={{ duration: reducedMotion ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative flex flex-col lg:flex-row w-full bg-surface-card text-on-surface border border-outline-variant shadow-toast overflow-hidden',
              'h-[100dvh] lg:h-[85dvh] lg:max-h-[85dvh] lg:w-[min(1100px,94vw)] lg:rounded-card'
            )}
          >
            {panelInner}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalNode, document.body);
};
