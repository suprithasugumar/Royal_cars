import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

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
      name: 'Rajesh Kumar',
      email: 'rajesh@royalcars.in',
      phone: '+91 98400 72190',
      passwordHash,
      role: 'MANAGER',
    },
  });

  // 2. Showroom Settings (single row id = 1)
  await prisma.showroomSettings.upsert({
    where: { id: 1 },
    update: {
      dealershipName: 'Royal Cars',
      phone: '+91 98400 72190',
      address:
        'No. 42, Paper Mills Road, Near Retteri Junction, Kolathur, Chennai, Tamil Nadu 600099',
      whatsappNumber: '919840072190',
      openingHours: 'Open all 7 days: 9:30 AM – 8:30 PM',
      mapLat: 13.1246,
      mapLng: 80.2095,
      newEnquiryAlerts: true,
      autoHideSoldDays: 30,
    },
    create: {
      id: 1,
      dealershipName: 'Royal Cars',
      phone: '+91 98400 72190',
      address:
        'No. 42, Paper Mills Road, Near Retteri Junction, Kolathur, Chennai, Tamil Nadu 600099',
      whatsappNumber: '919840072190',
      openingHours: 'Open all 7 days: 9:30 AM – 8:30 PM',
      mapLat: 13.1246,
      mapLng: 80.2095,
      newEnquiryAlerts: true,
      autoHideSoldDays: 30,
    },
  });

  // 3. 10 Realistic Cars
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
      price: 1490000,
      kmDriven: 58400,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 02 BR 9104',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(240),
      insuranceType: 'Comprehensive',
      description:
        'Well-maintained 7-seater Innova Crysta GX 2.4 Diesel with complete Toyota showroom service records from Anna Nagar. New Bridgestone tyres and spotless beige interior.',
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
      fcValidTill: daysFromNow(180),
      permitValidTill: daysFromNow(260),
      insuranceValidTill: daysFromNow(120),
      insuranceType: 'Third Party',
      description:
        'Reliable Toyota Etios GD diesel T-Board sedan. Recently delivered to a happy customer in Perambur.',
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
      title: '2022 Maruti Swift VXi',
      brand: 'Maruti Suzuki',
      model: 'Swift VXi',
      year: 2022,
      price: 645000,
      kmDriven: 29800,
      fuelType: 'Petrol',
      transmission: 'Manual',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 05 DJ 7742',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(290),
      insuranceType: 'Zero Dep',
      description:
        'Pearl Arctic White 2022 Swift VXi DualJet petrol, driven 29,800 km in Kolathur. Steering-mounted controls, reverse parking sensors, and full Maruti service history.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/swift-vxi-white.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2021 Maruti Ertiga Tour M',
      brand: 'Maruti Suzuki',
      model: 'Ertiga Tour M',
      year: 2021,
      price: 975000,
      kmDriven: 71500,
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
        '7-seater Ertiga Tour M Factory CNG T-Board MPV with dual AC vents, active state permit, and clean FC. High mileage for tourist & corporate operations.',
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
      title: '2023 Hyundai Aura SX AMT',
      brand: 'Hyundai',
      model: 'Aura SX AMT',
      year: 2023,
      price: 710000,
      kmDriven: 18400,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 02 CH 5519',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(330),
      insuranceType: 'Zero Dep',
      description:
        'Almost-new 2023 Hyundai Aura SX AMT automatic with 8-inch touchscreen, Apple CarPlay / Android Auto, push-button start, and rear camera.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/aura-sx-amt.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2021 Hyundai Creta SX',
      brand: 'Hyundai',
      model: 'Creta SX',
      year: 2021,
      price: 1285000,
      kmDriven: 44600,
      fuelType: 'Diesel',
      transmission: 'Manual',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 09 DB 8041',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(275),
      insuranceType: 'Comprehensive',
      description:
        'Phantom Black Hyundai Creta SX 1.5 CRDi Diesel with panoramic sunroof, 10.25-inch infotainment, cruise control, and alloy wheels. Non-accidental certified.',
      featured: true,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/creta-sx.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2020 Honda City ZX',
      brand: 'Honda',
      model: 'City ZX',
      year: 2020,
      price: 1040000,
      kmDriven: 41200,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 11 AY 1945',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(195),
      insuranceType: 'Comprehensive',
      description:
        'Top-trim Honda City ZX CVT automatic with LED headlamps, electric sunroof, 6 airbags, LaneWatch camera, and plush leatherette seats.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/city-zx.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2022 Maruti Swift VXi',
      brand: 'Maruti Suzuki',
      model: 'Swift VXi',
      year: 2022,
      price: 675000,
      kmDriven: 21500,
      fuelType: 'Petrol',
      transmission: 'Manual',
      boardType: 'OWN',
      owners: '1st',
      registrationNumber: 'TN 02 DL 4120',
      fcValidTill: null,
      permitValidTill: null,
      insuranceValidTill: daysFromNow(310),
      insuranceType: 'Zero Dep',
      description:
        'Solid Fire Red 2022 Swift VXi with low 21,500 km reading, OEM music system, dual airbags, ABS, and both original keys available.',
      featured: false,
      status: 'AVAILABLE',
      soldAt: null,
      photos: [
        '/seed-images/swift-vxi-red.svg',
        '/seed-images/interior-cabin.svg',
        '/seed-images/engine-check.svg',
      ],
    },
    {
      title: '2019 Toyota Innova Crysta',
      brand: 'Toyota',
      model: 'Innova Crysta',
      year: 2019,
      price: 1590000,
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

  // 4. 5 Sample Enquiries (including a Sell Car request)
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
      carId: createdCars[6].id, // 2021 Hyundai Creta SX
      message: 'Please call back with finance EMI options for 4 years.',
      status: 'NEW',
    },
  });

  await prisma.enquiry.create({
    data: {
      type: 'TEST_DRIVE',
      name: 'Senthil Nathan',
      phone: '+91 97909 31045',
      carId: createdCars[1].id, // 2020 Toyota Innova Crysta GX
      message: 'Visiting Retteri Junction showroom on Saturday with family.',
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
      message: 'Sell Request: 2020 Maruti Baleno Delta (TN 05 CB 9012) - Kolathur, ₹5,60,000',
      status: 'NEW',
      sellRequest: {
        create: {
          brandModel: 'Maruti Suzuki Baleno Delta',
          registrationYear: 2020,
          boardType: 'OWN',
          fuelType: 'Petrol',
          kmDriven: 38000,
          registrationNumber: 'TN 05 CB 9012',
          ownerName: 'Muthukumar R',
          mobile: '+91 98842 19077',
          localityAndExpectedPrice: 'Kolathur (Poompuhar Nagar) — Expected ₹5,60,000',
        },
      },
    },
  });

  console.log(
    `Seeded manager (${manager.email}), showroom settings, ${createdCars.length} cars, and 5 enquiries.`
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
