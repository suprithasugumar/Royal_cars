import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Phone,
  RotateCcw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ChipTabs,
  cn,
  formatKm,
  useToast,
} from '@royal-cars/ui';
import { fetchAdminEnquiries, updateEnquiryStatus } from '../lib/api';
import type { Enquiry } from '../lib/types';

function formatFuelLabel(fuel: string) {
  if (fuel === 'Diesel+CNG') return 'Diesel + CNG';
  if (fuel === 'Petrol+CNG') return 'Petrol + CNG';
  return fuel;
}

type EnquiryFilter = 'all' | 'new' | 'contacted';

function buildTelHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

function buildWhatsAppReplyHref(enq: Enquiry) {
  const digits = enq.phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const msg = enq.car
    ? `Hi ${enq.name}, this is Royal Cars Kolathur following up on your enquiry for ${enq.car.title}.`
    : `Hi ${enq.name}, this is Royal Cars Kolathur following up on your request.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

export const EnquiriesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const filter = (searchParams.get('filter') as EnquiryFilter) || 'all';
  const selectedIdParam = searchParams.get('id');
  const [expandedSellIds, setExpandedSellIds] = React.useState<Record<string, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['admin-enquiries', filter],
    queryFn: () => fetchAdminEnquiries({ filter, page: 1, limit: 50 }),
    refetchInterval: 15 * 1000,
  });

  const enquiries = React.useMemo(() => data?.data ?? [], [data]);
  const counts = data?.counts;

  const selectedEnquiry = React.useMemo(() => {
    if (enquiries.length === 0) return null;
    if (selectedIdParam) {
      const match = enquiries.find((e) => e.id === selectedIdParam);
      if (match) return match;
    }
    return enquiries[0];
  }, [enquiries, selectedIdParam]);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'NEW' | 'CONTACTED' }) =>
      updateEnquiryStatus(id, status),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      pushToast({
        tone: 'success',
        title:
          updated.status === 'CONTACTED'
            ? 'Marked as Contacted'
            : 'Reopened as New',
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Update failed', description: err.message });
    },
  });

  const selectEnquiry = (id: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('id', id);
    setSearchParams(next);
  };

  const toggleSellDetails = (id: string) => {
    setExpandedSellIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? false),
    }));
  };

  const renderEnquiryDetail = (enq: Enquiry, expandSellByDefault: boolean) => {
    const isNew = enq.status === 'NEW';
    const sellExpanded = expandedSellIds[enq.id] ?? expandSellByDefault;

    return (
      <Card padding="lg" className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-xl font-extrabold text-on-surface">
                {enq.name}
              </h2>
              <Badge variant={isNew ? 'new' : 'contacted'}>
                {isNew ? 'New' : 'Contacted'}
              </Badge>
              <span className="rounded-pill bg-surface-container px-2.5 py-0.5 text-[11px] font-semibold text-on-surface-variant">
                {enq.type.replace('_', ' ')}
              </span>
            </div>
            <p className="font-mono text-sm font-bold text-primary mt-1 tabular-nums">
              {enq.phone}
            </p>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Received{' '}
              {new Date(enq.createdAt).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          </div>
        </div>

        {enq.preferredDate && (
          <div className="flex items-center gap-2 rounded-btn bg-own-board-bg px-3 py-2 text-xs font-semibold text-primary">
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Preferred Test Drive Date:{' '}
              {new Date(enq.preferredDate).toLocaleDateString('en-IN', {
                dateStyle: 'medium',
              })}
            </span>
          </div>
        )}

        {enq.car && (
          <div className="rounded-card border border-outline-variant bg-surface-container/50 p-3.5">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Interested Vehicle
            </p>
            <p className="font-display text-sm font-bold text-on-surface mt-0.5">
              {enq.car.title}
            </p>
            <p className="font-mono text-xs text-primary mt-0.5">
              {enq.car.registrationNumber}
            </p>
          </div>
        )}

        {enq.sellRequest && (
          <div className="rounded-card border border-outline-variant bg-surface-container/50 p-3.5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleSellDetails(enq.id)}
              aria-expanded={sellExpanded}
              className="flex items-center justify-between gap-2 w-full text-left text-xs font-bold text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded"
            >
              <span>
                Sell Vehicle: {enq.sellRequest.registrationYear}{' '}
                {enq.sellRequest.brandModel}
              </span>
              <span className="inline-flex items-center gap-1 text-primary font-semibold shrink-0">
                <span>{sellExpanded ? 'Hide Details' : 'Expand Details'}</span>
                {sellExpanded ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
            </button>

            {sellExpanded && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs pt-2 border-t border-outline-variant/60">
                <div>
                  <dt className="text-on-surface-variant">Brand &amp; Model</dt>
                  <dd className="font-semibold text-on-surface">
                    {enq.sellRequest.brandModel}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Year &amp; Fuel</dt>
                  <dd className="font-semibold text-on-surface">
                    {enq.sellRequest.registrationYear} &middot;{' '}
                    {formatFuelLabel(enq.sellRequest.fuelType)}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Board &amp; Km</dt>
                  <dd className="font-semibold text-on-surface">
                    T-Board &middot; {formatKm(enq.sellRequest.kmDriven)}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Registration</dt>
                  <dd className="font-mono font-semibold text-on-surface">
                    {enq.sellRequest.registrationNumber}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-on-surface-variant">
                    Locality &amp; Expected Price
                  </dt>
                  <dd className="font-semibold text-on-surface">
                    {enq.sellRequest.localityAndExpectedPrice}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        )}

        {enq.message && (
          <div>
            <p className="text-xs font-semibold text-on-surface-variant mb-1">
              Customer Message
            </p>
            <p className="text-sm text-on-surface bg-surface-container/40 rounded-btn p-3 border border-outline-variant/60 leading-relaxed">
              {enq.message}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-outline-variant">
          <a href={buildTelHref(enq.phone)} className="flex-1 min-w-[110px]">
            <Button
              variant="primary"
              fullWidth
              leftIcon={<Phone className="h-4 w-4" />}
              className="whitespace-nowrap"
            >
              Call
            </Button>
          </a>
          <a
            href={buildWhatsAppReplyHref(enq)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[120px]"
          >
            <Button
              variant="whatsapp"
              fullWidth
              leftIcon={<MessageCircle className="h-4 w-4" />}
              className="whitespace-nowrap"
            >
              WhatsApp
            </Button>
          </a>
          <Button
            variant={isNew ? 'gold' : 'outline'}
            loading={statusMutation.isPending}
            leftIcon={
              isNew ? (
                <Check className="h-4 w-4" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )
            }
            onClick={() =>
              statusMutation.mutate({
                id: enq.id,
                status: isNew ? 'CONTACTED' : 'NEW',
              })
            }
            className="flex-1 min-w-[155px] whitespace-nowrap"
          >
            {isNew ? 'Mark Contacted' : 'Reopen New'}
          </Button>
        </div>
      </Card>
    );
  };

  return (
    <div className="rc-container-admin py-6 flex flex-col gap-4">
      <ChipTabs<EnquiryFilter>
        value={filter}
        onChange={(nextFilter) => {
          const next = new URLSearchParams();
          if (nextFilter !== 'all') next.set('filter', nextFilter);
          setSearchParams(next);
        }}
        items={[
          { value: 'all', label: 'All Enquiries', count: counts?.all },
          { value: 'new', label: 'New', count: counts?.new },
          { value: 'contacted', label: 'Contacted', count: counts?.contacted },
        ]}
      />

      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-on-surface-variant">
          Loading enquiries...
        </Card>
      ) : enquiries.length === 0 ? (
        <Card padding="lg" className="text-center text-sm text-on-surface-variant">
          No enquiries found in this category.
        </Card>
      ) : (
        <>
          {/* Mobile & Tablet (<1024px) Stacked Cards */}
          <div className="flex flex-col gap-4 lg:hidden">
            <AnimatePresence initial={false}>
              {enquiries.map((enq) => (
                <motion.div
                  key={enq.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.22 }}
                >
                  {renderEnquiryDetail(enq, false)}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Desktop (>=1024px) Master-Detail Layout */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-6 items-start">
            <Card
              padding="none"
              className="lg:col-span-5 divide-y divide-outline-variant/60 max-h-[calc(100dvh-13rem)] overflow-y-auto"
            >
              {enquiries.map((enq) => {
                const isSelected = selectedEnquiry?.id === enq.id;
                return (
                  <button
                    key={enq.id}
                    type="button"
                    onClick={() => selectEnquiry(enq.id)}
                    className={cn(
                      'w-full text-left p-4 flex flex-col gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-container',
                      isSelected
                        ? 'bg-own-board-bg/70'
                        : 'hover:bg-surface-container/50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-on-surface truncate">
                        {enq.name}
                      </span>
                      <Badge
                        variant={enq.status === 'NEW' ? 'new' : 'contacted'}
                        size="sm"
                      >
                        {enq.status === 'NEW' ? 'New' : 'Contacted'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-primary tabular-nums">
                        {enq.phone}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        {enq.type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant line-clamp-1">
                      {enq.car
                        ? enq.car.title
                        : enq.sellRequest
                          ? `Sell: ${enq.sellRequest.brandModel}`
                          : enq.message || 'Customer enquiry'}
                    </p>
                  </button>
                );
              })}
            </Card>

            <div className="lg:col-span-7 sticky top-24">
              {selectedEnquiry && renderEnquiryDetail(selectedEnquiry, true)}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
