import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, MapPin, Phone } from 'lucide-react';
import { Button, Card, Input, Textarea, useToast } from '@royal-cars/ui';
import { MapPreviewCard } from '../components/MapPreviewCard';
import { useShowroom } from '../components/ShowroomContext';
import { postEnquiry } from '../lib/api';
import { buildTelHref } from '../lib/formatters';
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

  const autoDealerJsonLd = React.useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'AutoDealer',
      name: settings.dealershipName,
      telephone: settings.phone,
      address: settings.address,
      geo: {
        '@type': 'GeoCoordinates',
        latitude: settings.mapLat,
        longitude: settings.mapLng,
      },
      openingHours: 'Mo-Su 09:30-20:30',
    }),
    [settings]
  );

  useDocumentMeta({
    title: 'Visit Royal Cars, Kolathur | Contact & Directions',
    description: `Visit ${settings.dealershipName} at ${settings.address}. Call ${settings.phone} or request a callback.`,
    jsonLd: autoDealerJsonLd,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CallbackFormValues>({
    resolver: zodResolver(callbackFormSchema),
    defaultValues: {
      name: '',
      phone: '',
      message: '',
    },
  });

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
          Drop by our showroom near Retteri Junction for test drives, finance
          quotes, and RC paperwork.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Column: Taller Full-Width Map + Showroom Details */}
        <div className="md:col-span-6 flex flex-col gap-5">
          <MapPreviewCard
            lat={settings.mapLat}
            lng={settings.mapLng}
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
                <p className="text-sm font-medium text-on-surface leading-relaxed">
                  {settings.address}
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
              <div className="rounded-card bg-success-container text-success p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Callback Request Received!</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Our Kolathur showroom team will call you back shortly.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCallbackSent(false)}
                  className="self-start mt-1"
                >
                  Send Another Message
                </Button>
              </div>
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
                <Input
                  label="Name"
                  placeholder="Your full name"
                  error={errors.name?.message}
                  {...register('name')}
                />

                <Input
                  label="Phone / WhatsApp"
                  type="tel"
                  mono
                  placeholder="+91 98400 72190"
                  error={errors.phone?.message}
                  {...register('phone')}
                />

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
