import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { BUSINESS_INFO } from '@royal-cars/ui/business';

export interface InitAdminStore {
  findExistingManager(): Promise<{ id: string; email: string } | null>;
  findByEmail(
    email: string
  ): Promise<{ id: string; email: string; role: string } | null>;
  createManager(data: {
    name: string;
    email: string;
    phone: string;
    passwordHash: string;
    role: 'MANAGER';
    tokenVersion: number;
  }): Promise<{ id: string; email: string }>;
  ensureDefaultShowroomSettings?(): Promise<boolean>;
}

export interface EnsureInitialManagerInput {
  rawEmail?: string;
  rawPassword?: string;
  nodeEnv?: string;
}

export interface EnsureInitialManagerResult {
  created: boolean;
  reason: 'created' | 'manager_exists' | 'email_exists';
  email: string;
  settingsInitialized: boolean;
}

const initEmailSchema = z
  .string()
  .trim()
  .email('SEED_ADMIN_EMAIL must be a valid email address')
  .toLowerCase();

/**
 * Safely creates the initial MANAGER account (and default showroom settings if absent)
 * without deleting or overwriting any existing database records.
 */
export async function ensureInitialManager(
  store: InitAdminStore,
  input: EnsureInitialManagerInput
): Promise<EnsureInitialManagerResult> {
  const trimmedEmail = input.rawEmail?.trim() ?? '';
  const trimmedPassword = input.rawPassword?.trim() ?? '';
  const nodeEnv = (input.nodeEnv ?? 'development').trim();

  if (!trimmedEmail || !trimmedPassword) {
    throw new Error(
      'Missing SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD environment variables.'
    );
  }

  const normalizedEmail = initEmailSchema.parse(trimmedEmail);

  if (nodeEnv === 'production') {
    if (trimmedPassword.length < 10) {
      throw new Error(
        'SEED_ADMIN_PASSWORD must be at least 10 characters long in production.'
      );
    }
    if (!/[a-z]/i.test(trimmedPassword) || !/\d/.test(trimmedPassword)) {
      throw new Error(
        'SEED_ADMIN_PASSWORD must include at least one letter and one number in production.'
      );
    }
  }

  const settingsInitialized = store.ensureDefaultShowroomSettings
    ? await store.ensureDefaultShowroomSettings()
    : false;

  const existingManager = await store.findExistingManager();
  if (existingManager) {
    return {
      created: false,
      reason: 'manager_exists',
      email: existingManager.email,
      settingsInitialized,
    };
  }

  const existingByEmail = await store.findByEmail(normalizedEmail);
  if (existingByEmail) {
    return {
      created: false,
      reason: 'email_exists',
      email: existingByEmail.email,
      settingsInitialized,
    };
  }

  const passwordHash = await bcrypt.hash(trimmedPassword, 12);
  const created = await store.createManager({
    name: BUSINESS_INFO.contactPerson,
    email: normalizedEmail,
    phone: BUSINESS_INFO.phoneDisplay,
    passwordHash,
    role: 'MANAGER',
    tokenVersion: 0,
  });

  return {
    created: true,
    reason: 'created',
    email: created.email,
    settingsInitialized,
  };
}
