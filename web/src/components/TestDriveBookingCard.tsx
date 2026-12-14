import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar } from 'lucide-react';
import { BUSINESS_INFO, Button, Card, Input, useToast } from '@royal-cars/ui';
import { postEnquiry } from '../lib/api';
import type { Car } from '../lib/types';
import {
  normalizeIndianPhone,
  testDriveFormSchema,
  type TestDriveFormValues,
} from '../lib/validation';
import { FieldValidTick, SuccessCelebration } from './FormMicroInteractions';

function getTomorrowIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export const TestDriveBookingCard: React.FC<{ car: Car }> = ({ car }) => {
  const { pushToast } = useToast();
  const [bookingConfirmed, setBookingConfirmed] = React.useState(false);

  React.useEffect(() => {
    setBookingConfirmed(false);
  }, [car.id]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<TestDriveFormValues>({
    resolver: zodResolver(testDriveFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: '',
      phone: '',
      preferredDate: getTomorrowIsoDate(),
    },
  });

  const watchedName = watch('name');
  const watchedPhone = watch('phone');

  const testDriveMutation = useMutation({
    mutationFn: postEnquiry,
    onSuccess: () => {
      setBookingConfirmed(true);
      reset({ name: '', phone: '', preferredDate: getTomorrowIsoDate() });
      pushToast({
        tone: 'success',
        title: 'Test drive slot requested!',
        description:
          'Our Kolathur showroom executive will call you shortly to confirm.',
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

  return (
    <Card padding="md" className="flex flex-col gap-3">
      <div>
        <h3 className="font-display text-base font-extrabold text-on-surface">
          Book a Test Drive
        </h3>
        <p className="text-xs text-on-surface-variant">
          Inspect at {BUSINESS_INFO.streetAddress}, {BUSINESS_INFO.addressLocality}.
        </p>
      </div>

      {bookingConfirmed ? (
        <SuccessCelebration
          title="Test Drive Request Received!"
          description={`Our Kolathur showroom team will call you shortly to confirm your slot for ${car.title}.`}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBookingConfirmed(false)}
            >
              Book Another Slot
            </Button>
          }
        />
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
          className="flex flex-col gap-2.5"
          noValidate
        >
          <div>
            <Input
              label="Your Name"
              placeholder="e.g. Karthik Subramanian"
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
              label="Mobile Number"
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
};

export default TestDriveBookingCard;
