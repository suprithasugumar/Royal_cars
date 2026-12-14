import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { BUSINESS_INFO, Button, Card, Input, Select, useToast } from '@royal-cars/ui';
import { FieldValidTick, SuccessCelebration } from '../components/FormMicroInteractions';
import { postSellRequest } from '../lib/api';
import { useDocumentMeta } from '../lib/seo';
import {
  normalizeIndianPhone,
  sellCarFormSchema,
  type SellCarFormValues,
} from '../lib/validation';

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 22 }, (_, i) => {
  const yr = String(CURRENT_YEAR - i);
  return { label: yr, value: yr };
});

const FUEL_OPTIONS = [
  { label: 'Petrol', value: 'Petrol' },
  { label: 'Diesel', value: 'Diesel' },
  { label: 'CNG', value: 'CNG' },
  { label: 'Diesel + CNG', value: 'Diesel+CNG' },
  { label: 'Petrol + CNG', value: 'Petrol+CNG' },
  { label: 'Electric', value: 'Electric' },
];

export const SellCarPage: React.FC = () => {
  const { pushToast } = useToast();
  const [submittedSummary, setSubmittedSummary] = React.useState<{
    brandModel: string;
    registrationNumber: string;
    ownerName: string;
  } | null>(null);

  useDocumentMeta({
    title: `Sell Your T-Board Car | ${BUSINESS_INFO.dealershipName} ${BUSINESS_INFO.cityShort}`,
    description:
      `Get a free instant valuation for your T-Board yellow-plate vehicle at ${BUSINESS_INFO.dealershipName}, ${BUSINESS_INFO.cityShort}. We purchase T-Board cars only.`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `Sell Your T-Board Car — ${BUSINESS_INFO.dealershipName} ${BUSINESS_INFO.addressLocality}`,
      description:
        'Instant valuation and same-day payment for T-Board yellow-plate vehicles in Chennai.',
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<SellCarFormValues>({
    resolver: zodResolver(sellCarFormSchema),
    mode: 'onChange',
    defaultValues: {
      brandModel: '',
      registrationYear: CURRENT_YEAR - 3,
      boardType: 'T_BOARD',
      fuelType: 'Diesel',
      kmDriven: undefined as unknown as number,
      registrationNumber: '',
      ownerName: '',
      mobile: '',
      localityAndExpectedPrice: '',
    },
  });

  const watchedBrandModel = watch('brandModel');
  const watchedReg = watch('registrationNumber');
  const watchedOwner = watch('ownerName');
  const watchedMobile = watch('mobile');

  const sellMutation = useMutation({
    mutationFn: postSellRequest,
    onSuccess: (res) => {
      setSubmittedSummary({
        brandModel: res.data.sellRequest.brandModel,
        registrationNumber: res.data.sellRequest.registrationNumber,
        ownerName: res.data.sellRequest.ownerName,
      });
      reset();
      pushToast({
        tone: 'success',
        title: 'Valuation request submitted!',
        description: 'Our Kolathur evaluator will call you within 30 minutes.',
      });
    },
    onError: (err: Error) => {
      pushToast({
        tone: 'error',
        title: 'Submission failed',
        description: err.message,
      });
    },
  });

  return (
    <div className="rc-container py-6 lg:py-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Column: Navy Intro Card & Benefits */}
        <div className="md:col-span-5 flex flex-col gap-4">
          <section className="rounded-card bg-[#002046] text-white p-6 flex flex-col gap-3 shadow-card">
            <span className="inline-flex self-start items-center gap-1.5 rounded-pill bg-[#FFC83F] px-3 py-1 text-[11px] font-bold text-[#261A00]">
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
              Same-Day Payment &amp; RC Transfer
            </span>
            <h1 className="font-display text-section-fluid font-extrabold leading-tight">
              Sell Your T-Board Car
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              Share your vehicle details for a transparent Kolathur showroom
              valuation. We buy TN commercial T-Board (yellow-plate) cars only,
              directly with zero brokerage commission.
            </p>
          </section>

          <Card padding="md" className="hidden md:flex flex-col gap-3.5">
            <h2 className="font-display text-sm font-extrabold text-on-surface">
              Why Chennai Owners Sell to Royal Cars
            </h2>
            <div className="flex items-start gap-2.5 text-xs text-on-surface-variant">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <span>30-minute doorstep inspection across North &amp; Central Chennai.</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-on-surface-variant">
              <BadgeCheck className="h-4 w-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <span>Instant IMPS/RTGS payout once inspection is approved.</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-on-surface-variant">
              <ShieldCheck className="h-4 w-4 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
              <span>Complete RTO Form 29/30 &amp; T-Board permit closure handled.</span>
            </div>
          </Card>
        </div>

        {/* Right Column: Valuation Form */}
        <div className="md:col-span-7">
          {submittedSummary ? (
            <Card padding="lg" className="flex flex-col items-start gap-3">
              <SuccessCelebration
                title="Valuation Request Received!"
                description={`Thank you, ${submittedSummary.ownerName}. Our buyer desk in Kolathur has received details for your ${submittedSummary.brandModel} (${submittedSummary.registrationNumber}) and will call you shortly with an offer.`}
                action={
                  <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
                    <Button
                      variant="primary"
                      fullWidth
                      onClick={() => setSubmittedSummary(null)}
                    >
                      Submit Another Car
                    </Button>
                    <Link to="/cars" className="w-full">
                      <Button
                        variant="outline"
                        fullWidth
                        rightIcon={<ArrowRight className="h-4 w-4" />}
                      >
                        Browse Car Stock
                      </Button>
                    </Link>
                  </div>
                }
              />
            </Card>
          ) : (
            <Card padding="lg">
              <form
                onSubmit={handleSubmit((values) => {
                  sellMutation.mutate({
                    ...values,
                    registrationNumber: values.registrationNumber
                      .trim()
                      .toUpperCase(),
                    mobile: normalizeIndianPhone(values.mobile),
                  });
                })}
                className="flex flex-col gap-4"
                noValidate
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Input
                      label="Brand & Model"
                      placeholder="e.g. Maruti Dzire Tour S"
                      error={errors.brandModel?.message}
                      {...register('brandModel')}
                    />
                    <FieldValidTick
                      visible={
                        Boolean(dirtyFields.brandModel) &&
                        !errors.brandModel &&
                        watchedBrandModel.trim().length >= 2
                      }
                    />
                  </div>
                  <Select
                    label="Registration Year"
                    options={YEAR_OPTIONS}
                    error={errors.registrationYear?.message}
                    {...register('registrationYear')}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-on-surface">
                      Board Type
                    </span>
                    <div className="h-11 rounded-input border border-outline-variant bg-surface-container px-3 flex items-center text-sm font-semibold text-on-surface">
                      T-Board (Yellow Plate)
                    </div>
                  </div>
                  <Select
                    label="Fuel Type"
                    options={FUEL_OPTIONS}
                    error={errors.fuelType?.message}
                    {...register('fuelType')}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Kilometers Driven"
                    type="number"
                    inputMode="numeric"
                    placeholder="e.g. 54000"
                    error={errors.kmDriven?.message}
                    {...register('kmDriven')}
                  />
                  <div>
                    <Input
                      label="Registration Number"
                      mono
                      placeholder="TN 05 AB 1234"
                      error={errors.registrationNumber?.message}
                      {...register('registrationNumber')}
                    />
                    <FieldValidTick
                      visible={
                        Boolean(dirtyFields.registrationNumber) &&
                        !errors.registrationNumber &&
                        watchedReg.trim().length >= 4
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Input
                      label="Owner Name"
                      placeholder="Full name as on RC"
                      error={errors.ownerName?.message}
                      {...register('ownerName')}
                    />
                    <FieldValidTick
                      visible={
                        Boolean(dirtyFields.ownerName) &&
                        !errors.ownerName &&
                        watchedOwner.trim().length >= 2
                      }
                    />
                  </div>
                  <div>
                    <Input
                      label="Mobile Number"
                      type="tel"
                      mono
                      placeholder={BUSINESS_INFO.phoneDisplay}
                      error={errors.mobile?.message}
                      {...register('mobile')}
                    />
                    <FieldValidTick
                      visible={
                        Boolean(dirtyFields.mobile) &&
                        !errors.mobile &&
                        watchedMobile.trim().length >= 10
                      }
                    />
                  </div>
                </div>

                <Input
                  label="Chennai Locality & Expected Price (₹)"
                  placeholder="e.g. Kolathur, ₹5,75,000"
                  error={errors.localityAndExpectedPrice?.message}
                  {...register('localityAndExpectedPrice')}
                />

                <div className="flex items-center gap-2 text-xs text-on-surface-variant pt-0.5">
                  <ShieldCheck
                    className="h-4 w-4 text-success shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    Free doorstep inspection available across North &amp; Central
                    Chennai.
                  </span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={sellMutation.isPending}
                  className="mt-1"
                >
                  Get Free Valuation
                </Button>

                <p className="text-xs font-semibold text-center text-on-surface-variant pt-1">
                  We purchase T-Board (yellow plate) vehicles only.
                </p>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
