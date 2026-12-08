import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogOut, Monitor, Moon, Save, Sun } from 'lucide-react';
import {
  BUSINESS_INFO,
  Badge,
  Button,
  Card,
  Input,
  Textarea,
  Toggle,
  cn,
  useTheme,
  useToast,
  type ThemePreference,
} from '@royal-cars/ui';
import { useAuth } from '../components/AuthContext';
import { fetchAdminSettings, updateAdminSettings } from '../lib/api';

const settingsSchema = z.object({
  dealershipName: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(20),
  whatsappNumber: z.string().trim().min(8).max(20),
  address: z.string().trim().min(5).max(300),
  openingHours: z.string().trim().min(3).max(120),
  mapUrl: z.string().trim().url('Enter a valid Google Maps link').max(500),
  newEnquiryAlerts: z.boolean(),
  autoHideEnabled: z.boolean(),
  autoHideDaysValue: z.coerce.number().int().min(0).max(3650),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export const SettingsPage: React.FC = () => {
  const { staff, logout } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const { preference, setTheme } = useTheme();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: fetchAdminSettings,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      dealershipName: BUSINESS_INFO.dealershipName,
      contactPerson: BUSINESS_INFO.contactPerson,
      phone: BUSINESS_INFO.phoneDisplay,
      whatsappNumber: BUSINESS_INFO.whatsappNumber,
      address: BUSINESS_INFO.address,
      openingHours: BUSINESS_INFO.openingHours,
      mapUrl: BUSINESS_INFO.mapUrl,
      newEnquiryAlerts: true,
      autoHideEnabled: true,
      autoHideDaysValue: 30,
    },
  });

  React.useEffect(() => {
    if (!settings) return;
    reset({
      dealershipName: settings.dealershipName,
      contactPerson: settings.contactPerson || BUSINESS_INFO.contactPerson,
      phone: settings.phone,
      whatsappNumber: settings.whatsappNumber,
      address: settings.address,
      openingHours: settings.openingHours,
      mapUrl: settings.mapUrl || BUSINESS_INFO.mapUrl,
      newEnquiryAlerts: settings.newEnquiryAlerts,
      autoHideEnabled: settings.autoHideSoldDays !== null,
      autoHideDaysValue: settings.autoHideSoldDays ?? 30,
    });
  }, [settings, reset]);

  const mutation = useMutation({
    mutationFn: (values: SettingsFormValues) =>
      updateAdminSettings({
        dealershipName: values.dealershipName,
        contactPerson: values.contactPerson,
        phone: values.phone,
        whatsappNumber: values.whatsappNumber,
        address: values.address,
        openingHours: values.openingHours,
        mapUrl: values.mapUrl,
        newEnquiryAlerts: values.newEnquiryAlerts,
        autoHideSoldDays: values.autoHideEnabled ? values.autoHideDaysValue : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      pushToast({
        tone: 'success',
        title: 'Showroom settings saved',
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Save failed', description: err.message });
    },
  });

  const watched = watch();

  if (isLoading) {
    return (
      <div className="rc-container-admin py-8 text-sm text-on-surface-variant">
        Loading showroom settings...
      </div>
    );
  }

  return (
    <div className="rc-container-admin py-6">
      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
        className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
      >
        {/* Left Column: Profile & Showroom Details */}
        <div className="md:col-span-6 flex flex-col gap-6">
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-own-board-bg text-primary font-display text-sm font-extrabold"
                aria-hidden="true"
              >
                {staff?.name
                  ? staff.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? '')
                      .join('')
                  : BUSINESS_INFO.managerInitials}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display text-base font-bold text-on-surface">
                    {staff?.name}
                  </p>
                  <Badge variant="t-board" size="sm">
                    {staff?.role}
                  </Badge>
                </div>
                <p className="text-xs text-on-surface-variant truncate">
                  {staff?.email}
                </p>
              </div>
            </div>
            <Button
              variant="danger-soft"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={() => logout()}
              className="whitespace-nowrap shrink-0"
            >
              Sign Out
            </Button>
          </Card>

          <Card padding="md" className="flex flex-col gap-4">
            <h2 className="font-display text-base font-extrabold text-on-surface border-b border-outline-variant pb-2">
              Showroom Details
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <Input
                label="Dealership Name"
                error={errors.dealershipName?.message}
                {...register('dealershipName')}
              />
              <Input
                label="Contact Person"
                error={errors.contactPerson?.message}
                {...register('contactPerson')}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <Input
                label="Phone Number"
                mono
                error={errors.phone?.message}
                {...register('phone')}
              />
              <Input
                label="WhatsApp Number"
                mono
                error={errors.whatsappNumber?.message}
                {...register('whatsappNumber')}
              />
            </div>

            <Textarea
              label="Address"
              rows={3}
              error={errors.address?.message}
              {...register('address')}
            />

            <Input
              label="Opening Hours"
              error={errors.openingHours?.message}
              {...register('openingHours')}
            />

            <Input
              label="Google Maps Link"
              type="url"
              placeholder={BUSINESS_INFO.mapUrl}
              error={errors.mapUrl?.message}
              {...register('mapUrl')}
            />
          </Card>
        </div>

        {/* Right Column: Alerts & Visibility Preferences */}
        <div className="md:col-span-6 flex flex-col gap-6">
          <Card padding="md" className="flex flex-col gap-5">
            <h2 className="font-display text-base font-extrabold text-on-surface border-b border-outline-variant pb-2">
              Alerts &amp; Listing Preferences
            </h2>

            <Toggle
              checked={watched.newEnquiryAlerts}
              label="New Enquiry Alerts"
              description="Highlight unread customer leads in the navigation badge."
              onChange={(checked) =>
                setValue('newEnquiryAlerts', checked, { shouldDirty: true })
              }
            />

            <div className="pt-2 border-t border-outline-variant/60 flex flex-col gap-3">
              <Toggle
                checked={watched.autoHideEnabled}
                label="Auto-hide Sold Cars on Public Website"
                description="Automatically hide sold cars from public listings after N days."
                onChange={(checked) =>
                  setValue('autoHideEnabled', checked, { shouldDirty: true })
                }
              />

              {watched.autoHideEnabled && (
                <Input
                  label="Hide Sold Cars Older Than (Days)"
                  type="number"
                  inputMode="numeric"
                  helperText="Set to 0 to hide sold cars immediately from public stock."
                  error={errors.autoHideDaysValue?.message}
                  {...register('autoHideDaysValue')}
                />
              )}
            </div>

            <div className="pt-2 border-t border-outline-variant/60 flex flex-col gap-2.5">
              <div>
                <p className="text-sm font-medium text-on-surface">Theme</p>
                <p className="text-xs text-on-surface-variant">
                  Default is Light for new visitors; saved in browser storage.
                </p>
              </div>
              <div
                role="radiogroup"
                aria-label="Theme preference"
                className="grid grid-cols-3 gap-1.5 rounded-btn bg-surface-container p-1 border border-outline-variant"
              >
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = preference === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setTheme(opt.value)}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-btn px-3 py-2 text-xs font-semibold transition-colors min-h-[38px]',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                        active
                          ? 'bg-primary text-on-primary shadow-card'
                          : 'text-on-surface-variant hover:text-on-surface'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={mutation.isPending}
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Settings
            </Button>
          </Card>
        </div>
      </form>
    </div>
  );
};
