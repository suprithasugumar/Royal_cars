import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BUSINESS_INFO,
  Badge,
  Button,
  Card,
  Input,
  cn,
  formatINR,
  formatKm,
  useToast,
} from '@royal-cars/ui';
import { CarCard } from '../components/CarCard';
import { useShowroom } from '../components/ShowroomContext';
import { CarDetailSkeleton } from '../components/Skeletons';
import {
  fetchCarById,
  postEnquiry,
  resolveAssetUrl,
  resolvePhotoSrcSet,
} from '../lib/api';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatEmiHint,
  formatFuelLabel,
  formatMonthYear,
  isFutureDate,
} from '../lib/formatters';
import { useDocumentMeta } from '../lib/seo';
import {
  normalizeIndianPhone,
  testDriveFormSchema,
  type TestDriveFormValues,
} from '../lib/validation';

function getTomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );

  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export const CarDetailPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { settings, setWhatsAppCarName, setHasBottomBar } = useShowroom();
  const isDesktop = useIsDesktop();

  const [activePhotoIndex, setActivePhotoIndex] = React.useState(0);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [bookingConfirmed, setBookingConfirmed] = React.useState(false);
  const touchStartXRef = React.useRef<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['car', id],
    queryFn: () => fetchCarById(id),
    enabled: Boolean(id),
  });

  const car = data?.data;
  const similarCars = data?.similarCars ?? [];
  const photos = car?.photos ?? [];

  React.useEffect(() => {
    setActivePhotoIndex(0);
    setLightboxOpen(false);
    setBookingConfirmed(false);
  }, [id]);

  React.useEffect(() => {
    setHasBottomBar(Boolean(car));
    setWhatsAppCarName(
      car ? `${car.title} (${car.registrationNumber}, ${formatINR(car.price)})` : null
    );
    return () => {
      setHasBottomBar(false);
      setWhatsAppCarName(null);
    };
  }, [car, setHasBottomBar, setWhatsAppCarName]);

  const goPrevPhoto = React.useCallback(() => {
    if (photos.length <= 1) return;
    setActivePhotoIndex((prev) => (prev === 0 ? photos.length - 1 : prev - 1));
  }, [photos.length]);

  const goNextPhoto = React.useCallback(() => {
    if (photos.length <= 1) return;
    setActivePhotoIndex((prev) => (prev === photos.length - 1 ? 0 : prev + 1));
  }, [photos.length]);

  // Arrow keys for gallery + Escape for lightbox
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        goPrevPhoto();
      } else if (e.key === 'ArrowRight') {
        goNextPhoto();
      } else if (e.key === 'Escape' && lightboxOpen) {
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goPrevPhoto, goNextPhoto, lightboxOpen]);

  const coverPhotoUrl = resolveAssetUrl(car?.photos?.[0]?.url);

  const vehicleJsonLd = React.useMemo(() => {
    if (!car) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'Vehicle',
      name: car.title,
      brand: {
        '@type': 'Brand',
        name: car.brand,
      },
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
    title: car
      ? `${car.title} (${formatINR(car.price)}) | Royal Cars Kolathur`
      : 'Vehicle Details | Royal Cars Kolathur',
    description: car
      ? `${car.title} · ${formatKm(car.kmDriven)} · ${formatFuelLabel(car.fuelType)} · T-Board commercial vehicle at ${BUSINESS_INFO.dealershipName}, ${BUSINESS_INFO.cityShort}.`
      : `Inspect verified T-Board vehicle specifications and book a test drive at ${BUSINESS_INFO.dealershipName}, ${BUSINESS_INFO.cityShort}.`,
    ogImage: coverPhotoUrl || undefined,
    ogType: car ? 'product' : 'website',
    jsonLd: vehicleJsonLd,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TestDriveFormValues>({
    resolver: zodResolver(testDriveFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      preferredDate: getTomorrowIsoDate(),
    },
  });

  const testDriveMutation = useMutation({
    mutationFn: postEnquiry,
    onSuccess: () => {
      setBookingConfirmed(true);
      reset({ name: '', phone: '', preferredDate: getTomorrowIsoDate() });
      pushToast({
        tone: 'success',
        title: 'Test drive slot requested!',
        description: 'Our Kolathur showroom executive will call you shortly to confirm.',
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Could not submit request',
        description: err.message,
      });
    },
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
      // User cancelled native share sheet
    }
  };

  if (isLoading) {
    return <CarDetailSkeleton />;
  }

  if (isError || !car) {
    return (
      <div className="rc-container py-10">
        <Card padding="lg" className="max-w-lg mx-auto text-center flex flex-col items-center gap-3">
          <h1 className="font-display text-xl font-extrabold text-on-surface">
            Vehicle Not Found
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant">
            This car listing may have been removed or the URL is incorrect.
          </p>
          <Link to="/cars">
            <Button variant="primary">Browse Available Stock</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const isSold = car.status === 'SOLD';
  const fcValidText = formatMonthYear(car.fcValidTill);
  const permitValidText = formatMonthYear(car.permitValidTill);
  const insuranceValidText = formatMonthYear(car.insuranceValidTill);
  const fcIsValid = isFutureDate(car.fcValidTill);
  const permitIsValid = isFutureDate(car.permitValidTill);
  const hasValidFcOrPermit = fcIsValid || permitIsValid;

  type SpecRow = {
    label: string;
    value: string;
    validityStatus?: 'valid' | 'expired';
  };

  const specRows: SpecRow[] = [
    { label: 'Registration Year', value: String(car.year) },
    { label: 'Kilometers Driven', value: formatKm(car.kmDriven) },
    { label: 'Fuel Type', value: formatFuelLabel(car.fuelType) },
    { label: 'Transmission', value: car.transmission },
    { label: 'Board Type', value: 'T-Board (Yellow Plate)' },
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
  ];

  const telHref = buildTelHref(settings.phone);
  const whatsAppHref = buildWhatsAppHref(
    settings.whatsappNumber,
    `Hi Royal Cars Kolathur, I'm interested in the ${car.title} (${car.registrationNumber}, ${formatINR(car.price)}). Please share more details.`
  );

  const summaryHeaderBlock = (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center rounded-btn bg-surface-container border border-outline-variant px-2.5 py-1 font-mono text-xs font-semibold text-on-surface tracking-wider tabular-nums">
          {car.registrationNumber}
        </span>
        {car.featured && !isSold && <Badge variant="featured">Featured</Badge>}
      </div>

      <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-on-surface leading-tight">
        {car.title}
      </h1>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cn(
            'font-display text-3xl font-extrabold tabular-nums',
            isSold ? 'line-through text-on-surface-variant' : 'text-primary'
          )}
        >
          {car.formattedPrice || formatINR(car.price)}
        </span>
        {!isSold ? (
          <span className="text-xs font-semibold text-success bg-success-container px-2.5 py-1 rounded-pill">
            {formatEmiHint(car.price)}
          </span>
        ) : (
          <Badge variant="sold" size="md">
            Sold Out
          </Badge>
        )}
      </div>
    </div>
  );

  const bookingCardBlock = isSold ? (
    <Card
      padding="lg"
      className="border-sold-badge/30 bg-error-container/40 flex flex-col gap-3 items-start"
    >
      <h2 className="font-display text-lg font-extrabold text-error">
        This car has been sold
      </h2>
      <p className="text-xs sm:text-sm text-on-surface leading-relaxed">
        This vehicle is no longer available for test drives. Explore our latest
        verified stock in Kolathur or message us on WhatsApp for similar models
        arriving this week.
      </p>
      <Link to="/cars" className="w-full">
        <Button variant="primary" fullWidth>
          Browse Available Cars
        </Button>
      </Link>
    </Card>
  ) : (
    <Card padding="md" className="flex flex-col gap-3.5">
      <div>
        <h2 className="font-display text-lg font-extrabold text-on-surface">
          Book a Test Drive in Kolathur
        </h2>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Visit {BUSINESS_INFO.streetAddress}, {BUSINESS_INFO.addressLocality}{' '}
          to inspect and test drive this T-Board vehicle.
        </p>
      </div>

      {bookingConfirmed ? (
        <div className="rounded-card bg-success-container text-success p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Test Drive Request Received!</span>
          </div>
          <p className="text-xs leading-relaxed">
            Our Kolathur showroom team will call you shortly to confirm your
            slot for the {car.title}.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBookingConfirmed(false)}
            className="self-start mt-1"
          >
            Book Another Slot
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit((values) => {
            testDriveMutation.mutate({
              type: 'TEST_DRIVE',
              carId: car.id,
              name: values.name,
              phone: normalizeIndianPhone(values.phone),
              preferredDate: values.preferredDate,
              message: `Test drive request for ${car.title} (${car.registrationNumber})`,
            });
          })}
          className="flex flex-col gap-3"
          noValidate
        >
          <Input
            label="Your Name"
            placeholder="e.g. Karthik Subramanian"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="Mobile Number"
            type="tel"
            mono
            placeholder={BUSINESS_INFO.phoneDisplay}
            error={errors.phone?.message}
            {...register('phone')}
          />

          <Input
            label="Preferred Date"
            type="date"
            min={new Date().toISOString().split('T')[0]}
            leftIcon={<Calendar className="h-4 w-4" />}
            error={errors.preferredDate?.message}
            {...register('preferredDate')}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={testDriveMutation.isPending}
          >
            Confirm Test Drive Slot
          </Button>
        </form>
      )}
    </Card>
  );

  return (
    <div className="pb-24 lg:pb-8 flex flex-col gap-6">
      {/* Sub-header Back Bar */}
      <div className="rc-container pt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/cars'))}
          className="inline-flex items-center gap-1.5 min-h-[44px] pr-2 text-sm font-semibold text-on-surface hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-btn min-w-0"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{car.title}</span>
        </button>

        <Button
          variant="outline"
          size="sm"
          onClick={handleShare}
          leftIcon={<Share2 className="h-3.5 w-3.5" />}
          className="min-h-[44px] shrink-0"
        >
          Share
        </Button>
      </div>

      {/* Main Responsive Layout: Single-col <1024px, 60/40 Split >=1024px */}
      <div className="rc-container grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Column (~60%): Gallery, Specs, Description */}
        <div className="lg:col-span-7 flex flex-col gap-6 min-w-0">
          {/* Photo Gallery */}
          <section className="flex flex-col gap-2.5" aria-label="Vehicle photos">
            <div
              className="relative aspect-[4/3] w-full rounded-card overflow-hidden bg-surface-container border border-outline-variant group"
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null) return;
                const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                const delta = endX - touchStartXRef.current;
                touchStartXRef.current = null;
                if (delta > 40) goPrevPhoto();
                if (delta < -40) goNextPhoto();
              }}
            >
              {activePhoto ? (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open full-size photo lightbox"
                  className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container cursor-zoom-in"
                >
                  <img
                    src={resolveAssetUrl(activePhoto.url)}
                    srcSet={resolvePhotoSrcSet(activePhoto.url)}
                    sizes="(max-width: 1023px) 100vw, 60vw"
                    width={800}
                    height={600}
                    fetchPriority="high"
                    alt={`${car.title} photo ${activePhotoIndex + 1} of ${photos.length}`}
                    className={cn(
                      'h-full w-full object-cover',
                      isSold && 'opacity-65 grayscale-[30%]'
                    )}
                  />
                </button>
              ) : (
                <div className="h-full w-full flex items-center justify-center text-sm text-on-surface-variant">
                  No photos available
                </div>
              )}

              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
                {isSold ? (
                  <Badge variant="sold" size="md">
                    Sold
                  </Badge>
                ) : (
                  <>
                    <Badge variant="t-board" size="md">
                      T-Board
                    </Badge>
                    {hasValidFcOrPermit && (
                      <Badge variant="available" size="md">
                        FC &amp; Permit Ready
                      </Badge>
                    )}
                  </>
                )}
              </div>

              {activePhoto && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Zoom image"
                  className="hidden md:inline-flex absolute bottom-3 right-3 h-9 w-9 items-center justify-center rounded-pill bg-black/55 text-white opacity-80 group-hover:opacity-100 transition-opacity hover:bg-black/75"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={goPrevPhoto}
                    className="absolute left-2 top-1/2 -translate-y-1/2 h-11 w-11 rounded-pill bg-black/50 text-white flex items-center justify-center hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={goNextPhoto}
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-11 w-11 rounded-pill bg-black/50 text-white flex items-center justify-center hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {photos.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto rc-scrollbar-none py-0.5">
                {photos.map((photo, idx) => {
                  const selected = idx === activePhotoIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      aria-current={selected}
                      className={cn(
                        'relative shrink-0 w-24 aspect-[4/3] rounded-btn overflow-hidden border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                        selected
                          ? 'border-primary ring-2 ring-primary-container/40'
                          : 'border-outline-variant opacity-75 hover:opacity-100'
                      )}
                    >
                      <img
                        src={resolveAssetUrl(photo.url)}
                        srcSet={resolvePhotoSrcSet(photo.url)}
                        sizes="96px"
                        alt={`${car.title} thumbnail ${idx + 1}`}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mobile/Tablet Price & Title (<1024px) */}
          {!isDesktop && <section>{summaryHeaderBlock}</section>}

          {/* Vehicle Specifications Table */}
          <section className="flex flex-col gap-3" aria-labelledby="specs-heading">
            <h2
              id="specs-heading"
              className="font-display text-section-fluid font-extrabold text-on-surface"
            >
              Vehicle Specifications
            </h2>

            <Card padding="none" className="overflow-hidden">
              <dl className="divide-y divide-outline-variant/60">
                {specRows.map((row, idx) => (
                  <div
                    key={row.label}
                    className={cn(
                      'px-4 py-3 flex items-center justify-between gap-3 text-sm',
                      idx % 2 === 0 ? 'bg-surface-container/60' : 'bg-surface-card'
                    )}
                  >
                    <dt className="text-xs sm:text-sm font-medium text-on-surface-variant">
                      {row.label}
                    </dt>
                    <dd className="text-right font-semibold text-on-surface">
                      {row.validityStatus === 'valid' ? (
                        <span className="inline-flex items-center gap-1 rounded-pill bg-success-container text-success px-2.5 py-1 text-xs font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {row.value}
                        </span>
                      ) : row.validityStatus === 'expired' ? (
                        <span className="inline-flex items-center gap-1 rounded-pill bg-error-container text-error px-2.5 py-1 text-xs font-semibold">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {row.value}
                        </span>
                      ) : (
                        row.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          </section>

          {/* Inspection & Description */}
          <section className="flex flex-col gap-3" aria-labelledby="desc-heading">
            <h2
              id="desc-heading"
              className="font-display text-section-fluid font-extrabold text-on-surface"
            >
              Inspection &amp; Description
            </h2>
            <Card padding="md">
              <p className="text-sm sm:text-base text-on-surface leading-relaxed">
                {car.description ||
                  'Inspected at Royal Cars Kolathur showroom with clean ownership and RTO transfer assistance.'}
              </p>
            </Card>
          </section>

          {/* Mobile/Tablet Test Drive Card (<1024px) */}
          {!isDesktop && <section>{bookingCardBlock}</section>}
        </div>

        {/* Right Sticky Column (~40%, >=1024px) */}
        {isDesktop && (
          <aside className="flex lg:col-span-5 flex-col gap-5 sticky top-24 self-start">
            <Card padding="lg" className="flex flex-col gap-4">
              {summaryHeaderBlock}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant/60">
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
            </Card>

            {bookingCardBlock}
          </aside>
        )}
      </div>

      {/* Similar T-Board & Sedan Stock (full-width row) */}
      {similarCars.length > 0 && (
        <section className="rc-container flex flex-col gap-4 pt-2" aria-labelledby="similar-heading">
          <h2
            id="similar-heading"
            className="font-display text-section-fluid font-extrabold text-on-surface"
          >
            Similar T-Board &amp; Sedan Stock
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {similarCars.map((sim) => (
              <CarCard key={sim.id} car={sim} showFeaturedBadge={false} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile/Tablet Sticky Bottom Action Bar (<1024px) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-outline-variant bg-surface-card/95 backdrop-blur-md rc-safe-bottom">
        <div className="rc-container py-2.5 grid grid-cols-2 gap-3">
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
      </div>

      {/* Photo Lightbox Modal */}
      {lightboxOpen && activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Vehicle photo gallery lightbox"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 h-11 w-11 rounded-pill bg-white/15 text-white flex items-center justify-center hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={goPrevPhoto}
              aria-label="Previous photo"
              className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-pill bg-white/15 text-white flex items-center justify-center hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
          )}

          <div className="max-w-5xl w-full flex flex-col items-center gap-3">
            <img
              src={resolveAssetUrl(activePhoto.url)}
              srcSet={resolvePhotoSrcSet(activePhoto.url)}
              sizes="95vw"
              alt={`${car.title} enlarged photo ${activePhotoIndex + 1}`}
              className="max-h-[82dvh] w-auto max-w-full rounded-card object-contain"
            />
            <p className="text-xs font-medium text-white/80">
              {car.title} &middot; Photo {activePhotoIndex + 1} of {photos.length}
            </p>
          </div>

          {photos.length > 1 && (
            <button
              type="button"
              onClick={goNextPhoto}
              aria-label="Next photo"
              className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-pill bg-white/15 text-white flex items-center justify-center hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
