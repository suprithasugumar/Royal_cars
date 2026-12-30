import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import {
  BUSINESS_INFO,
  Badge,
  Button,
  Card,
  Input,
  useToast,
} from '@royal-cars/ui';
import { useAuth } from '../components/AuthContext';

const emailFormSchema = z.object({
  newEmail: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(254)
    .toLowerCase(),
  currentPassword: z.string().min(1, 'Enter your current password to confirm'),
});

type EmailFormValues = z.infer<typeof emailFormSchema>;

const passwordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters')
      .max(128, 'Password must be 128 characters or fewer')
      .refine(
        (val) => /[a-z]/i.test(val) && /\d/.test(val),
        'Include at least one letter and one number'
      ),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

type PasswordFormValues = z.infer<typeof passwordFormSchema>;

export const AccountPage: React.FC = () => {
  const { staff, updateEmail, updatePassword } = useAuth();
  const { pushToast } = useToast();

  const initials = staff?.name
    ? staff.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join('') || BUSINESS_INFO.managerInitials
    : BUSINESS_INFO.managerInitials;

  const {
    register: registerEmail,
    handleSubmit: handleEmailSubmit,
    reset: resetEmailForm,
    setError: setEmailError,
    formState: { errors: emailErrors, isSubmitting: savingEmail },
  } = useForm<EmailFormValues>({
    resolver: zodResolver(emailFormSchema),
    defaultValues: {
      newEmail: '',
      currentPassword: '',
    },
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors, isSubmitting: savingPassword },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onEmailSubmit = async (values: EmailFormValues) => {
    if (staff && values.newEmail === staff.email.toLowerCase()) {
      setEmailError('newEmail', {
        message: 'New email must be different from your current email',
      });
      return;
    }
    try {
      const updated = await updateEmail(values.newEmail, values.currentPassword);
      resetEmailForm({ newEmail: '', currentPassword: '' });
      pushToast({
        tone: 'success',
        title: 'Email address updated',
        description: `Signed in as ${updated.email}. Other older sessions were signed out.`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update email',
        description: (err as Error).message,
      });
    }
  };

  const onPasswordSubmit = async (values: PasswordFormValues) => {
    try {
      await updatePassword(values.currentPassword, values.newPassword);
      resetPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      pushToast({
        tone: 'success',
        title: 'Password updated successfully',
        description: 'Your session stays active here; any older sessions on other devices are invalidated.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Could not update password',
        description: (err as Error).message,
      });
    }
  };

  return (
    <div className="rc-container-admin py-6 flex flex-col gap-6">
      {/* Staff Profile Summary Card */}
      <Card padding="md" className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-btn bg-own-board-bg text-primary font-display text-sm font-extrabold"
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-on-surface">
                {staff?.name}
              </h2>
              <Badge variant="t-board" size="sm">
                {staff?.role}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-on-surface-variant truncate mt-0.5">
              Current login email:{' '}
              <span className="font-semibold text-on-surface">{staff?.email}</span>
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-pill bg-success-container px-3 py-1.5 text-xs font-semibold text-success">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Password-protected updates</span>
        </div>
      </Card>

      {/* Two-Column Account Forms */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Change Email */}
        <Card padding="md" className="md:col-span-6 flex flex-col gap-4">
          <div className="border-b border-outline-variant pb-3 flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-extrabold text-on-surface">
                Change Email Address
              </h3>
              <p className="text-xs text-on-surface-variant">
                Update the email you use to sign in to Royal Cars Admin.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleEmailSubmit(onEmailSubmit)}
            noValidate
            className="flex flex-col gap-3.5"
          >
            <Input
              label="New Email Address"
              type="email"
              autoComplete="email"
              placeholder="name@royalcars.in"
              error={emailErrors.newEmail?.message}
              {...registerEmail('newEmail')}
            />

            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              placeholder="Confirm with your current password"
              error={emailErrors.currentPassword?.message}
              {...registerEmail('currentPassword')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={savingEmail}
              leftIcon={<Mail className="h-4 w-4" />}
            >
              Update Email
            </Button>
          </form>
        </Card>

        {/* Change Password */}
        <Card padding="md" className="md:col-span-6 flex flex-col gap-4">
          <div className="border-b border-outline-variant pb-3 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-extrabold text-on-surface">
                Change Password
              </h3>
              <p className="text-xs text-on-surface-variant">
                Changing your password signs out older sessions on other devices.
              </p>
            </div>
          </div>

          <form
            onSubmit={handlePasswordSubmit(onPasswordSubmit)}
            noValidate
            className="flex flex-col gap-3.5"
          >
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter current password"
              error={passwordErrors.currentPassword?.message}
              {...registerPassword('currentPassword')}
            />

            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 10 characters with letters & numbers"
              helperText="Use at least 10 characters including a letter and a number."
              error={passwordErrors.newPassword?.message}
              {...registerPassword('newPassword')}
            />

            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              error={passwordErrors.confirmPassword?.message}
              {...registerPassword('confirmPassword')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={savingPassword}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};
