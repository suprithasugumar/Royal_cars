import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Car as CarIcon,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Phone,
  Plus,
  Tag,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  StatCard,
  formatINR,
  formatKm,
} from '@royal-cars/ui';
import {
  fetchAdminCars,
  fetchAdminEnquiries,
  fetchAdminStats,
  resolveAssetUrl,
} from '../lib/api';

const CUSTOMER_SITE_URL =
  (import.meta.env.VITE_WEB_URL as string | undefined) || 'http://localhost:5173';

function useAnimatedCount(target: number | undefined, loading: boolean): string | number {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    if (loading || target == null) return;
    if (prefersReduced || target === 0) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 520;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loading, target, prefersReduced]);

  return loading ? '—' : display;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const DashboardPage: React.FC = () => {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: fetchAdminStats,
  });

  const { data: enquiriesRes, isLoading: enquiriesLoading } = useQuery({
    queryKey: ['admin-enquiries', 'recent'],
    queryFn: () => fetchAdminEnquiries({ filter: 'all', page: 1, limit: 5 }),
  });

  const { data: carsRes, isLoading: carsLoading } = useQuery({
    queryKey: ['admin-cars', 'recent'],
    queryFn: () => fetchAdminCars({ page: 1, limit: 5 }),
  });

  const recentEnquiries = enquiriesRes?.data ?? [];
  const recentCars = carsRes?.data ?? [];
  const chartData = stats?.enquiriesLast7Days ?? [];
  const maxChartCount = Math.max(1, ...chartData.map((d) => d.count));

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const totalCarsAnimated = useAnimatedCount(stats?.totalCars, statsLoading);
  const availableCarsAnimated = useAnimatedCount(stats?.availableCars, statsLoading);
  const soldCarsAnimated = useAnimatedCount(stats?.soldCars, statsLoading);
  const newEnquiriesAnimated = useAnimatedCount(stats?.newEnquiries, statsLoading);

  return (
    <div className="rc-container-admin py-6 flex flex-col gap-6">
      <div>
        <p className="text-xs font-semibold text-on-surface-variant">
          Kolathur Lot · Today, {todayLabel}
        </p>
      </div>

      {/* 4 KPI StatCards: 2x2 mobile, 4 in one row from md+ */}
      <section aria-label="Showroom KPI summary">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0 }}
          >
            <StatCard
              label="Total Cars"
              value={totalCarsAnimated}
              icon={<CarIcon className="h-4 w-4" />}
              tone="primary"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.05 }}
          >
            <StatCard
              label="Available"
              value={availableCarsAnimated}
              icon={<CheckCircle2 className="h-4 w-4" />}
              tone="success"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.1 }}
          >
            <StatCard
              label="Sold"
              value={soldCarsAnimated}
              icon={<Tag className="h-4 w-4" />}
              tone="danger"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.15 }}
          >
            <StatCard
              label="New Enquiries"
              value={newEnquiriesAnimated}
              icon={<MessageSquare className="h-4 w-4" />}
              tone="gold"
              subtitle={
                stats ? `${stats.totalEnquiries} total received` : undefined
              }
            />
          </motion.div>
        </div>
      </section>

      {/* 7-Day Enquiries Bar Chart (lg+) */}
      <section className="hidden lg:block" aria-label="7-day enquiries chart">
        <Card padding="md" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-extrabold text-on-surface">
                7-Day Enquiries Activity
              </h2>
              <p className="text-xs text-on-surface-variant">
                Daily customer enquiries (Test Drives, Callbacks, Sell Requests)
              </p>
            </div>
            <span className="text-xs font-semibold text-on-surface-variant">
              Last 7 days
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-36 pt-4 px-2 border-t border-outline-variant/60">
            {chartData.map((day) => {
              const heightPct =
                day.count === 0
                  ? 8
                  : Math.max(16, Math.round((day.count / maxChartCount) * 100));
              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center justify-end gap-1.5 h-full"
                  title={`${day.date}: ${day.count} enquiries`}
                >
                  <span className="font-display text-xs font-bold text-on-surface tabular-nums">
                    {day.count}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={
                        day.count > 0
                          ? 'w-full rounded-t-btn bg-primary transition-all'
                          : 'w-full rounded-t-btn bg-surface-container border border-outline-variant/60'
                      }
                    />
                  </div>
                  <span className="text-[11px] font-medium text-on-surface-variant">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </section>

      {/* Two-column layout on lg+ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Recent Enquiries */}
        <section className="lg:col-span-7 flex flex-col gap-3" aria-labelledby="recent-enq-heading">
          <div className="flex items-center justify-between">
            <h2
              id="recent-enq-heading"
              className="font-display text-base lg:text-lg font-extrabold text-on-surface"
            >
              Recent Enquiries
            </h2>
            <Link
              to="/enquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline min-h-[36px]"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <Card padding="none" className="divide-y divide-outline-variant/60 overflow-hidden">
            {enquiriesLoading ? (
              <div className="p-4 text-xs text-on-surface-variant">
                Loading recent enquiries...
              </div>
            ) : recentEnquiries.length === 0 ? (
              <div className="p-6 text-center text-xs text-on-surface-variant">
                No customer enquiries yet.
              </div>
            ) : (
              recentEnquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="p-4 flex items-start justify-between gap-3 hover:bg-surface-container/50 transition-colors"
                >
                  <div className="min-w-0 flex flex-col gap-1 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/enquiries?id=${enq.id}`}
                        className="font-display text-sm font-bold text-on-surface hover:text-primary truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded"
                      >
                        {enq.name}
                      </Link>
                      <Badge variant={enq.status === 'NEW' ? 'new' : 'contacted'}>
                        {enq.status === 'NEW' ? 'New' : 'Contacted'}
                      </Badge>
                      <span className="rounded-pill bg-surface-container px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                        {enq.type.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-on-surface-variant ml-auto sm:ml-0">
                        {formatRelativeTime(enq.createdAt)}
                      </span>
                    </div>
                    <a
                      href={`tel:${enq.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-primary font-semibold tabular-nums hover:underline self-start py-0.5"
                    >
                      <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{enq.phone}</span>
                    </a>
                    <p className="text-xs text-on-surface-variant line-clamp-1">
                      {enq.car
                        ? `${enq.car.title} (${enq.car.registrationNumber})`
                        : enq.sellRequest
                          ? `Sell: ${enq.sellRequest.registrationYear} ${enq.sellRequest.brandModel}`
                          : enq.message || 'General enquiry'}
                    </p>
                  </div>
                  <Link
                    to={`/enquiries?id=${enq.id}`}
                    aria-label={`View enquiry from ${enq.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-btn text-outline hover:bg-surface-container hover:text-primary shrink-0"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ))
            )}
          </Card>
        </section>

        {/* Right: Quick Actions + Recent Cars */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section aria-labelledby="quick-actions-heading" className="flex flex-col gap-3">
            <h2
              id="quick-actions-heading"
              className="font-display text-base lg:text-lg font-extrabold text-on-surface"
            >
              Quick Actions
            </h2>
            <Card padding="md" className="flex flex-col gap-2.5">
              <Link to="/cars/new" className="w-full">
                <Button
                  variant="gold"
                  fullWidth
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Add New Vehicle
                </Button>
              </Link>
              <Link to="/enquiries" className="w-full">
                <Button
                  variant="primary"
                  fullWidth
                  leftIcon={<MessageSquare className="h-4 w-4" />}
                >
                  Open Enquiries ({stats?.newEnquiries ?? 0} New)
                </Button>
              </Link>
              <a
                href={CUSTOMER_SITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <Button
                  variant="outline"
                  fullWidth
                  rightIcon={<ExternalLink className="h-4 w-4" />}
                >
                  View Customer Website
                </Button>
              </a>
            </Card>
          </section>

          <section aria-labelledby="recent-cars-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2
                id="recent-cars-heading"
                className="font-display text-base lg:text-lg font-extrabold text-on-surface"
              >
                Recent Cars
              </h2>
              <Link
                to="/cars"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline min-h-[36px]"
              >
                <span>Inventory</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <Card padding="none" className="divide-y divide-outline-variant/60 overflow-hidden">
              {carsLoading ? (
                <div className="p-4 text-xs text-on-surface-variant">
                  Loading recent cars...
                </div>
              ) : recentCars.length === 0 ? (
                <div className="p-6 text-center text-xs text-on-surface-variant">
                  No cars in inventory yet.
                </div>
              ) : (
                recentCars.map((car) => (
                  <Link
                    key={car.id}
                    to={`/cars/${car.id}/edit`}
                    className="p-3.5 flex items-center gap-3 hover:bg-surface-container/50 transition-colors"
                  >
                    <div className="w-16 aspect-[4/3] rounded-btn bg-surface-container overflow-hidden shrink-0 border border-outline-variant">
                      {car.photos[0] ? (
                        <img
                          src={resolveAssetUrl(car.photos[0].url)}
                          alt={car.title}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-sm font-bold text-on-surface truncate">
                        {car.title}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {formatINR(car.price)} &middot; {formatKm(car.kmDriven)}
                      </p>
                    </div>
                    <Badge
                      variant={car.status === 'AVAILABLE' ? 'available' : 'sold'}
                      size="sm"
                    >
                      {car.status === 'AVAILABLE' ? 'Available' : 'Sold'}
                    </Badge>
                  </Link>
                ))
              )}
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
};
