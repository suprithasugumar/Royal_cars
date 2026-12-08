import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Car, Lock } from 'lucide-react';
import { BUSINESS_INFO, Button, Card, Input, ThemeToggle, useToast } from '@royal-cars/ui';
import { useAuth } from '../components/AuthContext';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid staff email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean(),
});

type LoginValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login, staff } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  React.useEffect(() => {
    if (staff) navigate('/', { replace: true });
  }, [staff, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const onSubmit = async (values: LoginValues) => {
    try {
      await login(values.email, values.password, values.rememberMe);
      pushToast({ tone: 'success', title: 'Signed in to Royal Cars Admin' });
      navigate('/', { replace: true });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Sign in failed',
        description: (err as Error).message,
      });
    }
  };

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center bg-background px-4 py-8 gap-4">
      <div className="w-full max-w-md flex justify-end">
        <ThemeToggle />
      </div>
      <Card padding="lg" className="w-full max-w-md flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F]">
            <Car className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-xl font-extrabold text-primary">
              {BUSINESS_INFO.dealershipName} Admin
            </h1>
            <p className="text-xs text-on-surface-variant">
              {BUSINESS_INFO.tagline}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3.5">
          <Input
            label="Staff Email"
            type="email"
            placeholder={BUSINESS_INFO.managerEmail}
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type="password"
            placeholder="Enter password"
            error={errors.password?.message}
            {...register('password')}
          />

          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-on-surface cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-[#002046]"
              {...register('rememberMe')}
            />
            <span>Keep me signed in for 7 days</span>
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={isSubmitting}
            leftIcon={<Lock className="h-4 w-4" />}
            className="mt-1"
          >
            Sign In
          </Button>
        </form>
      </Card>
      <p className="text-xs text-on-surface-variant">
        {BUSINESS_INFO.dealershipName} · {BUSINESS_INFO.cityShort}
      </p>
    </main>
  );
};
