import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import sharp from 'sharp';
import { BUSINESS_INFO } from '@royal-cars/ui/business';

const prisma = new PrismaClient();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..');
dotenv.config({ path: path.join(serverRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env') });
const SPIN_SEED_DIR = path.resolve(__dirname, '../seed-images/spin');

function renderTurntableSvg(
  title: string,
  regNo: string,
  bodyColor: string,
  frameIdx: number,
  totalFrames: number
): string {
  const angleDeg = Math.round((frameIdx / totalFrames) * 360);
  const rad = (frameIdx / totalFrames) * Math.PI * 2;
  // Perspective projection simulation: side view at 0/180 deg, front/rear foreshortening at 90/270 deg
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const widthFactor = 0.42 + Math.abs(cos) * 0.58;
  const bodyW = 460 * widthFactor;
  const cx = 400;
  const x0 = cx - bodyW / 2;
  const x1 = cx + bodyW / 2;
  const hoodShift = cos * 38;
  const wheelOffset = 155 * widthFactor;
  const viewTag =
    angleDeg < 35 || angleDeg >= 325
      ? 'RIGHT PROFILE'
      : angleDeg < 145
        ? 'FRONT QUARTER'
        : angleDeg < 215
          ? 'LEFT PROFILE'
          : 'REAR QUARTER';
  const plateColor = '#FFC83F';
  const showFrontLights = sin > -0.2;
  const headlightX = cos >= 0 ? x1 - 14 : x0 + 6;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#EEF2FB"/>
      <stop offset="65%" stop-color="#FAF9FF"/>
      <stop offset="100%" stop-color="#DCE4F5"/>
    </linearGradient>
    <radialGradient id="floor" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#002046" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#002046" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <ellipse cx="400" cy="435" rx="310" ry="44" fill="none" stroke="#002046" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="10 8"/>
  <ellipse cx="400" cy="430" rx="${Math.round(255 * widthFactor + 45)}" ry="26" fill="url(#floor)"/>
  <!-- Rotating shadow + car body -->
  <path d="M ${x0} 360 L ${x0 + 28 * widthFactor} 290 L ${cx - 88 * widthFactor + hoodShift * 0.4} 232 L ${cx + 98 * widthFactor + hoodShift * 0.4} 232 L ${x1 - 45 * widthFactor} 288 L ${x1} 308 L ${x1} 370 L ${x0} 370 Z"
    fill="${bodyColor}" stroke="#002046" stroke-width="5" stroke-linejoin="round"/>
  <path d="M ${cx - 80 * widthFactor + hoodShift * 0.4} 245 L ${cx + 90 * widthFactor + hoodShift * 0.4} 245 L ${cx + 122 * widthFactor} 290 L ${cx - 110 * widthFactor} 290 Z"
    fill="#B3C5FF" opacity="0.88" stroke="#002046" stroke-width="3"/>
  ${showFrontLights ? `<rect x="${headlightX}" y="316" width="12" height="16" rx="4" fill="#FFC83F"/>` : ''}
  <!-- Wheels -->
  <g>
    <ellipse cx="${cx - wheelOffset}" cy="374" rx="${Math.max(16, Math.round(36 * widthFactor))}" ry="38" fill="#0F172A" stroke="#94A3B8" stroke-width="6"/>
    <ellipse cx="${cx - wheelOffset}" cy="374" rx="${Math.max(7, Math.round(14 * widthFactor))}" ry="15" fill="#CBD5E1"/>
    <ellipse cx="${cx + wheelOffset}" cy="374" rx="${Math.max(16, Math.round(36 * widthFactor))}" ry="38" fill="#0F172A" stroke="#94A3B8" stroke-width="6"/>
    <ellipse cx="${cx + wheelOffset}" cy="374" rx="${Math.max(7, Math.round(14 * widthFactor))}" ry="15" fill="#CBD5E1"/>
  </g>
  <!-- Yellow T-Board Plate + Angle Badge -->
  <rect x="285" y="486" width="230" height="36" rx="8" fill="${plateColor}" stroke="#775A00" stroke-width="2"/>
  <text x="400" y="510" text-anchor="middle" font-family="monospace" font-size="16" font-weight="700" fill="#261A00">${regNo}</text>
  <text x="400" y="466" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#002046">${title}</text>
  <rect x="28" y="24" width="176" height="32" rx="16" fill="#002046"/>
  <text x="116" y="45" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#FFC83F">360° TURNTABLE · ${angleDeg}°</text>
  <text x="770" y="45" text-anchor="end" font-family="monospace" font-size="12" font-weight="700" fill="#4F5260">${viewTag}</text>
</svg>`;
}

async function ensureDemoSpinSet(
  slug: string,
  title: string,
  regNo: string,
  bodyColor: string
): Promise<Array<{ index: number; url: string; urlSmall: string }>> {
  const dir = path.join(SPIN_SEED_DIR, slug);
  await fs.promises.mkdir(dir, { recursive: true });
  const totalFrames = 36;
  const frames: Array<{ index: number; url: string; urlSmall: string }> = [];

  for (let i = 0; i < totalFrames; i++) {
    const pad = String(i).padStart(2, '0');
    const nameLarge = `frame-${pad}-1600w.webp`;
    const nameSmall = `frame-${pad}-800w.webp`;
    const largePath = path.join(dir, nameLarge);
    const smallPath = path.join(dir, nameSmall);

    if (!fs.existsSync(largePath) || !fs.existsSync(smallPath)) {
      const svg = renderTurntableSvg(title, regNo, bodyColor, i, totalFrames);
      const svgBuf = Buffer.from(svg);
      await Promise.all([
        sharp(svgBuf).resize({ width: 1600 }).webp({ quality: 78 }).toFile(largePath),
        sharp(svgBuf).resize({ width: 800 }).webp({ quality: 78 }).toFile(smallPath),
      ]);
    }

    frames.push({
      index: i,
      url: `/seed-images/spin/${slug}/${nameLarge}`,
      urlSmall: `/seed-images/spin/${slug}/${nameSmall}`,
    });
  }

  return frames;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'Missing SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD environment variables. Set both in .env (or host environment) before seeding.'
    );
  }
  if (process.env.NODE_ENV === 'production' && adminPassword.length < 10) {
    throw new Error(
      'SEED_ADMIN_PASSWORD must be at least 10 characters long in production.'
    );
  }

  console.log('Seeding Royal Cars database...');

  // Clear existing data in dependency order so seeding is idempotent
  await prisma.sellRequest.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.carSpinFrame.deleteMany();
  await prisma.carPhoto.deleteMany();
  await prisma.car.deleteMany();
  await prisma.staff.deleteMany();

  // 1. Manager Account
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const manager = await prisma.staff.create({
    data: {
      name: BUSINESS_INFO.contactPerson,
      email: adminEmail.toLowerCase(),
      phone: BUSINESS_INFO.phoneDisplay,
      passwordHash,
      role: 'MANAGER',
    },
  });

  // 2. Showroom Settings (single row id = 1)
  const settingsData = {
    dealershipName: BUSINESS_INFO.dealershipName,
    contactPerson: BUSINESS_INFO.contactPerson,
    phone: BUSINESS_INFO.phoneDisplay,
    address: BUSINESS_INFO.address,
    whatsappNumber: BUSINESS_INFO.whatsappNumber,
    openingHours: BUSINESS_INFO.openingHours,
    mapUrl: BUSINESS_INFO.mapUrl,
    newEnquiryAlerts: true,
    autoHideSoldDays: 30,
  };

  await prisma.showroomSettings.upsert({
    where: { id: 1 },
    update: settingsData,
    create: {
      id: 1,
      ...settingsData,
    },
  });

  // 3. 10 Realistic T-Board Cars Only
  const carsSeed = [
    {
      title: '2021 Maruti Dzire Tour S',
      brand: 'Maruti Suzuki',
      model: 'Dzire Tour S',
      year: 2021,
      price: 585000,
      kmDriven: 64200,
      fuelType: 'Petrol+CNG',
      spinSlug: 'dzire-tour-s',
      spinColor: '#F8FAFC',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 05 CD 4821',
      fcValidTill: daysFromNow(320),
      permitValidTill: daysFromNow(410),
      insuranceValidTill: daysFromNow(185),
      insuranceType: 'Comprehensive',
      description:
        'Single-owner Chennai T-Board Dzire Tour S CNG with company-fitted kit, active TN state permit, fresh FC, and chilled AC. Ready for airport & corporate fleet duty.',
      featured: true,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/dzire-tour-s.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2020 Toyota Innova Crysta GX',
      brand: 'Toyota',
      model: 'Innova Crysta GX',
      year: 2020,
      price: 1540000,
      kmDriven: 78400,
      fuelType: 'Diesel',
      spinSlug: 'innova-crysta-gx',
      spinColor: '#E2E8F0',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 02 BR 9104',
      fcValidTill: daysFromNow(295),
      permitValidTill: daysFromNow(460),
      insuranceValidTill: daysFromNow(240),
      insuranceType: 'Comprehensive',
      description:
        'Commercial 7-seater T-Board Innova Crysta GX 2.4 Diesel with active All-India tourist permit, fresh Fitness Certificate, and full Toyota service history.',
      featured: true,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/innova-crysta-gx.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2019 Toyota Etios GD',
      brand: 'Toyota',
      model: 'Etios GD',
      year: 2019,
      price: 540000,
      kmDriven: 92300,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '2nd',
      registrationNumber: 'TN 09 CW 3318',
      fcValidTill: daysFromNow(-12),
      permitValidTill: daysFromNow(260),
      insuranceValidTill: daysFromNow(120),
      insuranceType: 'Third Party',
      description:
        'Reliable Toyota Etios GD diesel T-Board sedan. Recently delivered to a fleet operator in Kolathur.',
      featured: false,
      status: 'SOLD',
      soldAt: daysFromNow(-5),
      photos: [
        '/seed-images/etios-gd.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2022 Maruti Ertiga Tour M',
      brand: 'Maruti Suzuki',
      model: 'Ertiga Tour M',
      year: 2022,
      price: 995000,
      kmDriven: 51500,
      fuelType: 'Petrol+CNG',
      spinSlug: 'ertiga-tour-m',
      spinColor: '#F1F5F9',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 10 AB 6290',
      fcValidTill: daysFromNow(300),
      permitValidTill: daysFromNow(520),
      insuranceValidTill: daysFromNow(210),
      insuranceType: 'Comprehensive',
      description:
        '7-seater Ertiga Tour M Factory CNG T-Board MPV with dual AC vents, active state permit, and clean FC. Ideal for corporate shuttle & highway cab operations.',
      featured: true,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/ertiga-tour-m.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2022 Hyundai Aura SX CNG',
      brand: 'Hyundai',
      model: 'Aura SX CNG',
      year: 2022,
      price: 690000,
      kmDriven: 43200,
      fuelType: 'CNG',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 02 CH 5519',
      fcValidTill: daysFromNow(340),
      permitValidTill: daysFromNow(490),
      insuranceValidTill: daysFromNow(330),
      insuranceType: 'Zero Dep',
      description:
        'Clean yellow-board Hyundai Aura S/SX factory CNG taxi variant with active TN permit, rear AC vents, speed governor certificate, and valid FC.',
      featured: true,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/aura-sx-amt.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2020 Hyundai Xcent Prime T+',
      brand: 'Hyundai',
      model: 'Xcent Prime T+',
      year: 2020,
      price: 515000,
      kmDriven: 68900,
      fuelType: 'Petrol',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 05 CS 6194',
      fcValidTill: daysFromNow(245),
      permitValidTill: daysFromNow(380),
      insuranceValidTill: daysFromNow(195),
      insuranceType: 'Comprehensive',
      description:
        'Hyundai Xcent Prime T+ commercial sedan with dual-fuel endorsement, renewed speed limiter, active TN state permit, and chilled AC.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/xcent-prime.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2018 Tata Indigo eCS LX',
      brand: 'Tata',
      model: 'Indigo eCS LX',
      year: 2018,
      price: 365000,
      kmDriven: 98500,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '2nd',
      registrationNumber: 'TN 02 AY 5412',
      fcValidTill: daysFromNow(165),
      permitValidTill: daysFromNow(290),
      insuranceValidTill: daysFromNow(150),
      insuranceType: 'Third Party',
      description:
        'Economical T-Board Tata Indigo eCS CR4 diesel cab with fresh Fitness Certificate, valid Tamil Nadu permit, new clutch assembly, and good tyres.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/indigo-ecs.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2018 Mahindra Xylo H4 ABS',
      brand: 'Mahindra',
      model: 'Xylo H4 ABS',
      year: 2018,
      price: 625000,
      kmDriven: 104000,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 09 CM 8832',
      fcValidTill: daysFromNow(210),
      permitValidTill: daysFromNow(355),
      insuranceValidTill: daysFromNow(140),
      insuranceType: 'Comprehensive',
      description:
        '8-seater commercial Mahindra Xylo H4 ABS mHawk diesel with active tourist permit, spacious luggage rack, and fresh FC for outstation trips.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/xylo-h4.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2017 Toyota Innova 2.5 G',
      brand: 'Toyota',
      model: 'Innova 2.5 G',
      year: 2017,
      price: 980000,
      kmDriven: 118000,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 11 BC 3109',
      fcValidTill: daysFromNow(230),
      permitValidTill: daysFromNow(405),
      insuranceValidTill: daysFromNow(175),
      insuranceType: 'Comprehensive',
      description:
        'Well-kept commercial Toyota Innova 2.5 G 7-seater with active TN T-Board permit, fresh FC, roof AC, and verified mechanical health.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/innova-g.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2019 Toyota Innova Crysta',
      brand: 'Toyota',
      model: 'Innova Crysta',
      year: 2019,
      price: 1490000,
      kmDriven: 86900,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: 'TN 05 BX 2607',
      fcValidTill: daysFromNow(285),
      permitValidTill: daysFromNow(470),
      insuranceValidTill: daysFromNow(160),
      insuranceType: 'Comprehensive',
      description:
        'Commercial T-Board 2019 Toyota Innova Crysta 2.4 Diesel with All-India tourist permit readiness, captain seats, fresh FC, and immaculate mechanical condition.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/innova-crysta-2019.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
  ];

  const createdCars = [];
  for (const item of carsSeed) {
    const {
      photos,
      spinSlug,
      spinColor,
      ...carData
    } = item as (typeof carsSeed)[number] & { spinSlug?: string; spinColor?: string };
    const spinFrames = spinSlug
      ? await ensureDemoSpinSet(
          spinSlug,
          item.title,
          item.registrationNumber,
          spinColor ?? '#F8FAFC'
        )
      : [];
    const car = await prisma.car.create({
      data: {
        ...carData,
        spinFrameCount: spinFrames.length,
        photos: {
          create: photos.map((url, idx) => ({
            url,
            position: idx,
          })),
        },
        ...(spinFrames.length > 0
          ? {
              spinFrames: {
                create: spinFrames,
              },
            }
          : {}),
      },
    });
    createdCars.push(car);
  }

  // 4. 5 Sample Enquiries (including a T-Board Sell Car request)
  await prisma.enquiry.create({
    data: {
      type: 'TEST_DRIVE',
      name: 'Karthik Subramanian',
      phone: '+91 98401 44512',
      carId: createdCars[0].id, // 2021 Maruti Dzire Tour S
      message: 'Looking to inspect FC and CNG kit endorsement tomorrow morning.',
      preferredDate: daysFromNow(1),
      status: 'NEW',
    },
  });

  await prisma.enquiry.create({
    data: {
      type: 'CALLBACK',
      name: 'Priya Venkatesh',
      phone: '+91 94440 88219',
      carId: createdCars[4].id, // 2022 Hyundai Aura SX CNG
      message: 'Please call back with finance EMI options and permit transfer timeline.',
      status: 'NEW',
    },
  });

  await prisma.enquiry.create({
    data: {
      type: 'TEST_DRIVE',
      name: 'Senthil Nathan',
      phone: '+91 97909 31045',
      carId: createdCars[1].id, // 2020 Toyota Innova Crysta GX
      message: 'Visiting Kolathur showroom on Saturday to inspect this T-Board Crysta.',
      preferredDate: daysFromNow(3),
      status: 'CONTACTED',
    },
  });

  await prisma.enquiry.create({
    data: {
      type: 'GENERAL',
      name: 'Aravind Raj',
      phone: '+91 99402 65731',
      message: 'Do you assist with T-Board permit transfer within Chennai?',
      status: 'CONTACTED',
    },
  });

  await prisma.enquiry.create({
    data: {
      type: 'SELL_CAR',
      name: 'Muthukumar R',
      phone: '+91 98842 19077',
      message:
        'Sell Request: 2020 Maruti Dzire Tour S (TN 05 CB 9012) - Kolathur, ₹4,85,000',
      status: 'NEW',
      sellRequest: {
        create: {
          brandModel: 'Maruti Suzuki Dzire Tour S',
          registrationYear: 2020,
          boardType: 'T_BOARD',
          fuelType: 'CNG',
          kmDriven: 68000,
          registrationNumber: 'TN 05 CB 9012',
          ownerName: 'Muthukumar R',
          mobile: '+91 98842 19077',
          localityAndExpectedPrice:
            'Kolathur (Senthil Nagar) — Expected ₹4,85,000',
        },
      },
    },
  });

  console.log(
    `Seeded manager (${manager.email}), showroom settings, ${createdCars.length} T-Board cars, and 5 enquiries.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
