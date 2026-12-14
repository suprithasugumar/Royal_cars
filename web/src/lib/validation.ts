import { z } from 'zod';

/**
 * Validates Indian mobile numbers (10 digits starting 6-9, optional +91 / 91 prefix, spaces or hyphens).
 */
export const indianMobileSchema = z
  .string()
  .trim()
  .refine((val) => {
    const digits = val.replace(/[\s()-]/g, '');
    return /^(?:\+?91)?[6-9]\d{9}$/.test(digits);
  }, 'Enter a valid 10-digit Indian mobile number (optional +91)');

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export const testDriveFormSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(100),
  phone: indianMobileSchema,
  preferredDate: z
    .string()
    .trim()
    .min(1, 'Select a preferred test drive date'),
});

export type TestDriveFormValues = z.infer<typeof testDriveFormSchema>;

export const callbackFormSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  phone: indianMobileSchema,
  message: z.string().trim().max(500).optional(),
});

export type CallbackFormValues = z.infer<typeof callbackFormSchema>;

export const sellCarFormSchema = z.object({
  brandModel: z
    .string()
    .trim()
    .min(2, 'Enter the brand & model (e.g. Maruti Dzire Tour S)')
    .max(120),
  registrationYear: z.coerce
    .number()
    .int()
    .min(1995, 'Select a valid registration year')
    .max(new Date().getFullYear() + 1),
  boardType: z.literal('T_BOARD'),
  fuelType: z.enum([
    'Petrol',
    'Diesel',
    'CNG',
    'Diesel+CNG',
    'Petrol+CNG',
    'Electric',
  ]),
  kmDriven: z.coerce
    .number({ invalid_type_error: 'Enter kilometers driven' })
    .int()
    .min(0, 'Kilometers cannot be negative')
    .max(2000000, 'Enter a realistic odometer reading'),
  registrationNumber: z
    .string()
    .trim()
    .min(4, 'Enter registration number (e.g. TN 05 AB 1234)')
    .max(20),
  ownerName: z.string().trim().min(2, 'Enter owner name').max(100),
  mobile: indianMobileSchema,
  localityAndExpectedPrice: z
    .string()
    .trim()
    .min(2, 'Enter your Chennai locality & expected price')
    .max(250),
});

export type SellCarFormValues = z.infer<typeof sellCarFormSchema>;
