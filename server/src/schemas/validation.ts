import { z } from 'zod';

export const FUEL_TYPES = [
  'Petrol',
  'Diesel',
  'CNG',
  'Diesel+CNG',
  'Petrol+CNG',
  'Electric',
] as const;

const fuelTypeInput = z.preprocess((val) => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  if (/^diesel\s*\+?\s*cng$/i.test(trimmed)) return 'Diesel+CNG';
  if (/^petrol\s*\+?\s*cng$/i.test(trimmed)) return 'Petrol+CNG';
  return trimmed;
}, z.enum(FUEL_TYPES));

export const TRANSMISSIONS = ['Manual', 'Automatic'] as const;
export const BOARD_TYPES = ['T_BOARD'] as const;
export const OWNERS_OPTIONS = ['1st', '2nd', '3rd'] as const;
export const CAR_STATUSES = ['AVAILABLE', 'SOLD'] as const;
export const ENQUIRY_TYPES = [
  'TEST_DRIVE',
  'CALLBACK',
  'SELL_CAR',
  'GENERAL',
] as const;
export const ENQUIRY_STATUSES = ['NEW', 'CONTACTED'] as const;

const optionalNullableDate = z
  .union([z.string().trim().min(1), z.date(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) {
      throw new z.ZodError([
        {
          code: z.ZodIssueCode.custom,
          message: 'Invalid date value',
          path: [],
        },
      ]);
    }
    return d;
  });

const phoneSchema = z
  .string()
  .trim()
  .refine((val) => {
    const digits = val.replace(/[\s()-]/g, '');
    return /^(?:\+?91)?[6-9]\d{9}$/.test(digits);
  }, 'Enter a valid 10-digit Indian mobile number (optional +91)');

export const SORT_OPTIONS = [
  'newest',
  'price_asc',
  'price_desc',
  'km_asc',
  'year_desc',
] as const;

export const publicCarsQuerySchema = z.object({
  brand: z.string().trim().optional(),
  budgetMin: z.coerce.number().int().min(0).optional(),
  budgetMax: z.coerce.number().int().min(0).optional(),
  fuel: fuelTypeInput.optional(),
  boardType: z.enum(BOARD_TYPES).optional(),
  status: z.enum([...CAR_STATUSES, 'ALL']).optional(),
  search: z.string().trim().max(100).optional(),
  featured: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  sort: z.enum(SORT_OPTIONS).optional().default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const createEnquirySchema = z.object({
  type: z.enum(['TEST_DRIVE', 'CALLBACK', 'GENERAL']).default('TEST_DRIVE'),
  name: z.string().trim().min(2, 'Name is required').max(100),
  phone: phoneSchema,
  carId: z.string().trim().min(1).optional().nullable(),
  message: z.string().trim().max(1000).optional().nullable(),
  preferredDate: optionalNullableDate,
});

export const createSellRequestSchema = z.object({
  brandModel: z.string().trim().min(2, 'Brand and model required').max(120),
  registrationYear: z.coerce
    .number()
    .int()
    .min(1995, 'Year must be 1995 or newer')
    .max(new Date().getFullYear() + 1),
  boardType: z.enum(BOARD_TYPES).optional().default('T_BOARD'),
  fuelType: fuelTypeInput,
  kmDriven: z.coerce.number().int().min(0).max(2000000),
  registrationNumber: z
    .string()
    .trim()
    .min(4, 'Registration number is required')
    .max(20),
  ownerName: z.string().trim().min(2, 'Owner name is required').max(100),
  mobile: phoneSchema,
  localityAndExpectedPrice: z
    .string()
    .trim()
    .min(2, 'Locality and expected price are required')
    .max(250),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional().default(true),
});

export const changeEmailSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newEmail: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(254)
    .toLowerCase(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters')
      .max(128, 'Password must be 128 characters or fewer')
      .refine(
        (val) => /[a-z]/i.test(val) && /\d/.test(val),
        'New password must include at least one letter and one number'
      ),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const createCarSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(160),
  brand: z.string().trim().min(2, 'Brand is required').max(60),
  model: z.string().trim().min(1, 'Model is required').max(80),
  year: z.coerce
    .number()
    .int()
    .min(1995)
    .max(new Date().getFullYear() + 1),
  price: z.coerce.number().int().positive('Price must be greater than 0'),
  kmDriven: z.coerce.number().int().min(0).max(2000000),
  fuelType: fuelTypeInput,
  transmission: z.enum(TRANSMISSIONS),
  boardType: z.enum(BOARD_TYPES).optional().default('T_BOARD'),
  owners: z.enum(OWNERS_OPTIONS),
  registrationNumber: z.string().trim().min(4).max(20),
  fcValidTill: optionalNullableDate,
  permitValidTill: optionalNullableDate,
  insuranceValidTill: optionalNullableDate,
  insuranceType: z.string().trim().max(60).optional().nullable(),
  description: z.string().trim().max(3000).default(''),
  featured: z.boolean().default(false),
  status: z.enum(CAR_STATUSES).default('AVAILABLE'),
  soldAt: optionalNullableDate,
});

export const updateCarSchema = createCarSchema.partial();

export const updateCarStatusSchema = z.object({
  status: z.enum(CAR_STATUSES),
});

export const bulkCarIdsSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1, 'Select at least one vehicle'),
});

export const bulkCarStatusSchema = bulkCarIdsSchema.extend({
  status: z.enum(CAR_STATUSES),
});

export const reorderPhotosSchema = z.object({
  photoIds: z
    .array(z.string().trim().min(1))
    .min(1, 'photoIds array must not be empty'),
});

export const reorderSpinFramesSchema = z.object({
  frameIds: z
    .array(z.string().trim().min(1))
    .min(1, 'frameIds array must not be empty'),
});

export const adminEnquiriesQuerySchema = z.object({
  filter: z.enum(['all', 'new', 'contacted']).optional().default('all'),
  status: z.enum(ENQUIRY_STATUSES).optional(),
  type: z.enum(ENQUIRY_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateEnquiryStatusSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).default('CONTACTED'),
});

export const updateSettingsSchema = z.object({
  dealershipName: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().min(2).max(100),
  phone: phoneSchema,
  address: z.string().trim().min(5).max(300),
  whatsappNumber: z
    .string()
    .trim()
    .min(8)
    .max(20)
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid WhatsApp number'),
  openingHours: z.string().trim().min(3).max(120),
  mapUrl: z.string().trim().url('Enter a valid Google Maps URL').max(500),
  newEnquiryAlerts: z.boolean(),
  autoHideSoldDays: z.coerce.number().int().min(0).max(3650).nullable(),
});
