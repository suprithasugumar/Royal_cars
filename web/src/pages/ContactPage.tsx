import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Clock, MapPin, Phone, Star, UserCheck } from 'lucide-react';
import { BUSINESS_INFO, Button, Card, Input, Textarea, useToast } from '@royal-cars/ui';
import { FieldValidTick, SuccessCelebration } from '../components/FormMicroInteractions';
import { MapPreviewCard } from '../components/MapPreviewCard';
import { useShowroom } from '../components/ShowroomContext';
import { postEnquiry } from '../lib/api';
import { buildGoogleMapsHref, buildTelHref } from '../lib/formatters';
import { useDocumentMeta } from '../lib/seo';
import {
  callbackFormSchema,
  normalizeIndianPhone,
  type CallbackFormValues,
} from '../lib/validation';

export const ContactPage: React.FC = () => {
  const { settings } = useShowroom();
  const { pushToast } = useToast();
  const [callbackSent, setCallbackSent] = React.useState(false);

  const mapsHref = buildGoogleMapsHref(settings.mapUrl);

  const autoDealerJsonLd = React.useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'AutoDealer',
      name: settings.dealershipName,
      telephone: `+91${settings.phone.replace(/[^\d]/g, '').slice(-10)}`,
      hasMap: mapsHref,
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
    [settings, mapsHref]
  );

  useDocumentMeta({
    title: `Visit ${settings.dealershipName}, ${BUSINESS_INFO.addressLocality} | Contact & Directions`,
    description: `Visit ${settings.dealershipName} (${BUSINESS_INFO.tagline}) at ${settings.address}. Call ${settings.phone} or speak with ${settings.contactPerson || BUSINESS_INFO.contactPerson}.`,
    jsonLd: autoDealerJsonLd,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<CallbackFormValues>({
    resolver: zodResolver(callbackFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: '',
      phone: '',
      message: '',
    },
  });

  const watchedName = watch('name');
  const watchedPhone = watch('phone');

  const callbackMutation = useMutation({
    mutationFn: postEnquiry,
    onSuccess: () => {
      setCallbackSent(true);
      reset();
      pushToast({
        tone: 'success',
        title: 'Callback requested!',
        description: 'We will reach out shortly from our Kolathur showroom.',
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Could not send request',
        description: err.message,
      });
    },
  });

  return (
    <div className="rc-container py-6 lg:py-10 flex flex-col gap-6">
      <div>
        <h1 className="font-display text-section-fluid font-extrabold text-on-surface">
          Visit Royal Cars, Kolathur
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
          {BUSINESS_INFO.tagline} — visit our Kolathur lot for T-Board test
          drives, FC &amp; permit verification, finance quotes, and RC transfer.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Column: Taller Full-Width Map + Showroom Details */}
        <div className="md:col-span-6 flex flex-col gap-5">
          <MapPreviewCard
            mapUrl={settings.mapUrl}
            buttonLabel="Directions"
            variant="surface"
            tall
          />

          <Card padding="md" className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-own-board-bg text-primary"
                aria-hidden="true"
              >
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-on-surface-variant">
                  Showroom Address
                </p>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-on-surface hover:text-primary leading-relaxed underline-offset-2 hover:underline block"
                >
                  {settings.address}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-own-board-bg text-primary"
                aria-hidden="true"
              >
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-on-surface-variant">
                  Showroom Contact
                </p>
                <p className="text-sm font-semibold text-on-surface">
                  Contact: {settings.contactPerson || BUSINESS_INFO.contactPerson}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-gold-tint text-secondary"
                aria-hidden="true"
              >
                <Phone className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-on-surface-variant">
                  Phone &amp; WhatsApp
                </p>
                <a
                  href={buildTelHref(settings.phone)}
                  className="font-mono text-base font-bold text-primary hover:underline tabular-nums"
                >
                  {settings.phone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-success-container text-success"
                aria-hidden="true"
              >
                <Clock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-medium text-on-surface-variant">
                  Opening Hours
                </p>
                <p className="text-sm font-medium text-on-surface">
                  {settings.openingHours}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-outline-variant/60 flex items-center gap-2">
              <Star className="h-4 w-4 fill-[#FFC83F] text-[#D4A017] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-on-surface">
                {BUSINESS_INFO.ratingText}
              </span>
            </div>
          </Card>
        </div>

        {/* Right Column: Request a Callback Form */}
        <div className="md:col-span-6">
          <Card padding="lg" className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-on-surface">
                Request a Callback
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                Looking for a specific model, T-Board permit advice, or EMI
                plan? Leave your number below.
              </p>
            </div>

            {callbackSent ? (
              <SuccessCelebration
                title="Callback Request Received!"
                description="Our Kolathur showroom team will call you back shortly."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCallbackSent(false)}
                  >
                    Send Another Message
                  </Button>
                }
              />
            ) : (
              <form
                onSubmit={handleSubmit((values) => {
                  callbackMutation.mutate({
                    type: 'CALLBACK',
                    name: values.name,
                    phone: normalizeIndianPhone(values.phone),
                    message: values.message?.trim() || undefined,
                  });
                })}
                className="flex flex-col gap-3.5"
                noValidate
              >
                <div>
                  <Input
                    label="Name"
                    placeholder="Your full name"
                    error={errors.name?.message}
                    {...register('name')}
                  />
                  <FieldValidTick
                    visible={
                      Boolean(dirtyFields.name) &&
                      !errors.name &&
                      watchedName.trim().length >= 2
                    }
                  />
                </div>

                <div>
                  <Input
                    label="Phone / WhatsApp"
                    type="tel"
                    mono
                    placeholder={BUSINESS_INFO.phoneDisplay}
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <FieldValidTick
                    visible={
                      Boolean(dirtyFields.phone) &&
                      !errors.phone &&
                      watchedPhone.trim().length >= 10
                    }
                  />
                </div>

                <Textarea
                  label="Message (Optional)"
                  placeholder="e.g. Looking for a 2021+ T-Board Ertiga or Dzire Tour S..."
                  error={errors.message?.message}
                  {...register('message')}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={callbackMutation.isPending}
                >
                  Request Callback
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
