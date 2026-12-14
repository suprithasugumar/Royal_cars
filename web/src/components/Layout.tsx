import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import {
  ArrowUp,
  Car as CarIcon,
  Clock,
  Menu,
  MessageCircle,
  Phone,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { BUSINESS_INFO, Button, ThemeToggle, cn } from '@royal-cars/ui';
import {
  buildGoogleMapsHref,
  buildTelHref,
  buildWhatsAppHref,
} from '../lib/formatters';
import { useCarPopup } from './CarPopupContext';
import { MapPreviewCard } from './MapPreviewCard';
import { useShowroom } from './ShowroomContext';

const LazyCarDetailModal = React.lazy(() =>
  import('./CarDetailModal').then((m) => ({ default: m.CarDetailModal }))
);

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/cars', label: 'Car Stock' },
  { to: '/sell', label: 'Sell Your Car' },
  { to: '/contact', label: 'Contact' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings, whatsAppCarName, hasBottomBar } = useShowroom();
  const { activeCarId, carListIds, switchCarInPopup, closeCarPopup } = useCarPopup();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [showBackToTop, setShowBackToTop] = React.useState(false);
  const location = useLocation();
  const reducedMotion = Boolean(useReducedMotion());
  const scrollBarRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      setShowBackToTop(y > 380);
      if (scrollBarRef.current) {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const progress =
          !reducedMotion && docHeight > 0
            ? Math.min(1, Math.max(0, y / docHeight))
            : 0;
        scrollBarRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [reducedMotion]);

  React.useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  React.useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const telHref = buildTelHref(settings.phone);
  const mapsHref = buildGoogleMapsHref(settings.mapUrl);
  const isCarRouteOpen = Boolean(activeCarId) || /^\/cars\/[^/]+/.test(location.pathname);
  const whatsAppMessage = whatsAppCarName
    ? `Hi Royal Cars Kolathur, I'm interested in the ${whatsAppCarName}. Is it still available?`
    : `Hi Royal Cars Kolathur, I'm looking for a T-Board car and would like to speak with your team.`;
  const whatsAppHref = buildWhatsAppHref(settings.whatsappNumber, whatsAppMessage);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-on-surface">
      {/* Sticky Top Header (shrinks & deepens blur on scroll, thin gold scroll progress bar at top) */}
      <header
        className={cn(
          'sticky top-0 z-40 border-b border-outline-variant transition-all duration-200 rc-safe-top',
          scrolled
            ? 'bg-surface-card/90 backdrop-blur-lg shadow-card'
            : 'bg-surface-card/95 backdrop-blur-md'
        )}
      >
        <div
          ref={scrollBarRef}
          aria-hidden="true"
          style={{ transform: 'scaleX(0)' }}
          className="h-[2.5px] w-full origin-left bg-[#FFC83F] transition-transform duration-75"
        />
        <div
          className={cn(
            'rc-container flex items-center justify-between gap-3 lg:gap-6 transition-[height] duration-200',
            scrolled ? 'h-14 lg:h-16' : 'h-16 lg:h-[72px]'
          )}
        >
          <Link
            to="/"
            className="flex items-center gap-2.5 lg:gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-btn"
          >
            <span
              className="inline-flex h-10 w-10 lg:h-11 lg:w-11 shrink-0 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F] shadow-card"
              aria-hidden="true"
            >
              <CarIcon className="h-5 w-5 lg:h-6 lg:w-6" />
            </span>
            <div className="min-w-0">
              <span className="block font-display text-base lg:text-lg font-extrabold text-primary leading-tight truncate">
                {settings.dealershipName}
              </span>
              <span className="block text-[11px] lg:text-xs font-medium text-on-surface-variant leading-tight truncate">
                {BUSINESS_INFO.cityShort}
              </span>
            </div>
          </Link>

          {/* Inline Nav (md+) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 lg:gap-2"
          >
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'px-3 lg:px-4 py-2 rounded-btn text-sm font-semibold transition-colors whitespace-nowrap',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                    isActive
                      ? 'bg-own-board-bg text-primary'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 lg:gap-3 shrink-0">
            <a
              href={telHref}
              className="hidden lg:inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-on-surface hover:text-primary px-2 py-1.5 rounded-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
            >
              <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{settings.phone}</span>
            </a>

            <a href={telHref}>
              <Button
                variant="gold"
                size="sm"
                leftIcon={<Phone className="h-3.5 w-3.5 rc-animate-phone-ring" />}
                className="min-h-[44px] px-3.5 lg:px-4"
              >
                Call Now
              </Button>
            </a>

            <ThemeToggle />

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-btn border border-outline-variant bg-surface-card text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full min-h-[85dvh] pb-12">{children}</main>

      {/* Navy Footer (1 col mobile, 2 cols md, 4 cols lg+) */}
      <footer
        className={cn(
          'bg-[#002046] text-white mt-12',
          hasBottomBar && 'pb-20 lg:pb-0'
        )}
      >
        <div className="rc-container py-10 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 items-start">
            {/* Col 1: About & Address */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-[#FFC83F] text-[#261A00]"
                  aria-hidden="true"
                >
                  <CarIcon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-lg font-extrabold leading-tight">
                    {settings.dealershipName}
                  </p>
                  <p className="text-xs text-white/75">
                    {BUSINESS_INFO.tagline}
                  </p>
                </div>
              </div>
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-white/85 hover:text-[#FFC83F] leading-relaxed underline-offset-2 hover:underline"
              >
                {settings.address}
              </a>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFC83F]">
                <Star className="h-3.5 w-3.5 fill-[#FFC83F] shrink-0" aria-hidden="true" />
                <span>{BUSINESS_INFO.ratingText}</span>
              </p>
            </div>

            {/* Col 2: Quick Links */}
            <div className="lg:col-span-2 flex flex-col gap-2.5">
              <p className="font-display text-sm font-bold text-[#FFC83F]">
                Quick Links
              </p>
              <nav
                aria-label="Footer navigation"
                className="flex flex-wrap lg:flex-col gap-x-5 gap-y-2 text-xs"
              >
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="text-white/80 hover:text-[#FFC83F] font-medium py-0.5"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            {/* Col 3: Hours & Phone */}
            <div className="lg:col-span-3 flex flex-col gap-2.5">
              <p className="font-display text-sm font-bold text-[#FFC83F]">
                Showroom Hours &amp; Phone
              </p>
              <div className="flex flex-col gap-2 text-xs text-white/85">
                <div className="flex items-center gap-2">
                  <Phone
                    className="h-3.5 w-3.5 text-[#FFC83F] shrink-0"
                    aria-hidden="true"
                  />
                  <a
                    href={telHref}
                    className="font-mono font-semibold text-white hover:underline"
                  >
                    {settings.phone}
                  </a>
                </div>
                <div className="flex items-start gap-2">
                  <Clock
                    className="h-3.5 w-3.5 text-[#FFC83F] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{settings.openingHours}</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck
                    className="h-3.5 w-3.5 text-[#FFC83F] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Contact: {settings.contactPerson || BUSINESS_INFO.contactPerson}
                  </span>
                </div>
              </div>
            </div>

            {/* Col 4: Map Card */}
            <div className="lg:col-span-3">
              <MapPreviewCard
                mapUrl={settings.mapUrl}
                buttonLabel="Open Map"
                variant="footer"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-white/60">
            <p>
              &copy; {new Date().getFullYear()} {settings.dealershipName}, {BUSINESS_INFO.cityShort}.
            </p>
            <p>Verified T-Board Commercial Vehicles</p>
          </div>
        </div>
      </footer>

      {/* Floating Back-to-Top + Teal WhatsApp Button (hidden on Car Detail where dedicated Call/WhatsApp bar & card are shown) */}
      {!hasBottomBar && !isCarRouteOpen && (
        <aside aria-label="Quick page actions">
          <AnimatePresence>
            {showBackToTop && (
              <m.button
                type="button"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                transition={{ duration: 0.2 }}
                onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
                aria-label="Back to top"
                title="Back to top"
                className={cn(
                  'fixed right-4 lg:right-6 z-40 inline-flex h-10 w-10 items-center justify-center rounded-pill border border-outline-variant bg-surface-card/95 text-primary shadow-card hover:bg-surface-container backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                  'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-20'
                )}
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </m.button>
            )}
          </AnimatePresence>

          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp with Royal Cars"
            className={cn(
              'fixed right-4 lg:right-6 z-40 inline-flex items-center justify-center gap-2 rounded-pill bg-whatsapp text-white shadow-toast transition-transform hover:brightness-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
              'rc-animate-whatsapp-pulse h-12 w-12 md:h-11 md:w-auto md:px-4 text-sm font-semibold',
              'bottom-[calc(1.25rem+env(safe-area-inset-bottom))] lg:bottom-6'
            )}
          >
            <MessageCircle className="h-5 w-5 md:h-4 md:w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">WhatsApp</span>
          </a>
        </aside>
      )}

      {/* Global Car Detail Pop-up via history.pushState */}
      {activeCarId && (
        <React.Suspense fallback={null}>
          <LazyCarDetailModal
            carId={activeCarId}
            carListIds={carListIds}
            onClose={closeCarPopup}
            onSelectCar={switchCarInPopup}
            updateSeoMeta={false}
          />
        </React.Suspense>
      )}

      {/* Mobile Slide-over Navigation Drawer (<768px) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-[100dvh] bg-surface-card border-l border-outline-variant p-5 flex flex-col justify-between shadow-toast rc-safe-bottom">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F]">
                    <CarIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-extrabold text-primary">
                      {settings.dealershipName}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      Kolathur, Chennai
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-btn text-on-surface hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav className="flex flex-col gap-1" aria-label="Main menu">
                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'min-h-[44px] flex items-center px-3.5 rounded-btn text-sm font-semibold transition-colors',
                        isActive
                          ? 'bg-own-board-bg text-primary'
                          : 'text-on-surface hover:bg-surface-container'
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex flex-col gap-2.5 pt-4 border-t border-outline-variant">
              <a href={telHref} className="w-full">
                <Button
                  variant="gold"
                  fullWidth
                  leftIcon={<Phone className="h-4 w-4" />}
                >
                  Call {settings.phone}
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
                  leftIcon={<MessageCircle className="h-4 w-4" />}
                >
                  WhatsApp Showroom
                </Button>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
