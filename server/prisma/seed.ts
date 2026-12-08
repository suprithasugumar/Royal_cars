import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { BUSINESS_INFO } from '@royal-cars/ui/business';

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  console.log('Seeding Royal Cars database...');

  // Clear existing data in dependency order so seeding is idempotent
  await prisma.sellRequest.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.carPhoto.deleteMany();
  await prisma.car.deleteMany();
  await prisma.staff.deleteMany();

  // 1. Manager Account
  const passwordHash = await bcrypt.hash('ChangeMe123!', 12);
  const manager = await prisma.staff.create({
    data: {
      name: BUSINESS_INFO.contactPerson,
      email: BUSINESS_INFO.managerEmail,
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
      fuelType: 'CNG',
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
      fuelType: 'CNG',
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
      fuelType: 'Diesel+CNG',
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
    const { photos, ...carData } = item;
    const car = await prisma.car.create({
      data: {
        ...carData,
        photos: {
          create: photos.map((url, idx) => ({
            url,
            position: idx,
          })),
        },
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
