import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import { BUSINESS_INFO } from '@royal-cars/ui/business';
import { ensureInitialManager } from '../src/lib/initAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..');

// Load local .env files only for variables not already set in the host environment
dotenv.config({ path: path.join(serverRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env') });

const prisma = new PrismaClient();

async function main() {
  const result = await ensureInitialManager(
    {
      findExistingManager: () =>
        prisma.staff.findFirst({
          where: { role: 'MANAGER' },
          select: { id: true, email: true },
        }),
      findByEmail: (email) =>
        prisma.staff.findUnique({
          where: { email },
          select: { id: true, email: true, role: true },
        }),
      createManager: (data) =>
        prisma.staff.create({
          data,
          select: { id: true, email: true },
        }),
      ensureDefaultShowroomSettings: async () => {
        const existing = await prisma.showroomSettings.findUnique({
          where: { id: 1 },
          select: { id: true },
        });
        if (existing) return false;
        await prisma.showroomSettings.create({
          data: {
            id: 1,
            dealershipName: BUSINESS_INFO.dealershipName,
            contactPerson: BUSINESS_INFO.contactPerson,
            phone: BUSINESS_INFO.phoneDisplay,
            address: BUSINESS_INFO.address,
            whatsappNumber: BUSINESS_INFO.whatsappNumber,
            openingHours: BUSINESS_INFO.openingHours,
            mapUrl: BUSINESS_INFO.mapUrl,
            newEnquiryAlerts: true,
            autoHideSoldDays: 30,
          },
        });
        return true;
      },
    },
    {
      rawEmail: process.env.SEED_ADMIN_EMAIL,
      rawPassword: process.env.SEED_ADMIN_PASSWORD,
      nodeEnv: process.env.NODE_ENV,
    }
  );

  if (result.settingsInitialized) {
    console.log('Initialized default ShowroomSettings row (id=1).');
  }

  if (result.created) {
    console.log(`Created initial MANAGER account: ${result.email}`);
  } else if (result.reason === 'manager_exists') {
    console.log(
      `Skipped: a MANAGER account already exists (${result.email}). No existing data was modified.`
    );
  } else {
    console.log(
      `Skipped: staff account with email ${result.email} already exists. No existing data was modified.`
    );
  }
}

main()
  .catch((err) => {
    console.error(
      'Initial admin setup failed:',
      err instanceof Error ? err.message : err
    );
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
