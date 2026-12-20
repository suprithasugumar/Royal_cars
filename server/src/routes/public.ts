import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { HttpError } from '../lib/errors.js';
import { formatINR } from '../lib/format.js';
import { prisma } from '../lib/prisma.js';
import { getPublicVisibilityFilter } from '../lib/visibility.js';
import { createPublicPostLimiter } from '../middleware/rateLimit.js';
import {
  createEnquirySchema,
  createSellRequestSchema,
  publicCarsQuerySchema,
} from '../schemas/validation.js';

export function createPublicRouter() {
  const router = Router();
  const publicPostLimiter = createPublicPostLimiter();

/**
 * GET /api/cars
 * Query: brand, budgetMin, budgetMax, fuel, boardType, status, search, featured, page, limit
 */
router.get('/cars', async (req, res, next) => {
  try {
    const query = publicCarsQuerySchema.parse(req.query);
    const visibilityFilter = await getPublicVisibilityFilter();

    const andConditions: Prisma.CarWhereInput[] = [];
    if (Object.keys(visibilityFilter).length > 0) {
      andConditions.push(visibilityFilter);
    }

    if (query.brand) {
      andConditions.push({
        brand: { contains: query.brand, mode: 'insensitive' },
      });
    }
    if (query.budgetMin !== undefined || query.budgetMax !== undefined) {
      andConditions.push({
        price: {
          ...(query.budgetMin !== undefined ? { gte: query.budgetMin } : {}),
          ...(query.budgetMax !== undefined ? { lte: query.budgetMax } : {}),
        },
      });
    }
    if (query.fuel) {
      if (query.fuel === 'Petrol' || query.fuel === 'CNG') {
        andConditions.push({
          fuelType: { contains: query.fuel, mode: 'insensitive' },
        });
      } else {
        andConditions.push({ fuelType: query.fuel });
      }
    }
    if (query.boardType) {
      andConditions.push({ boardType: query.boardType });
    }
    if (query.status && query.status !== 'ALL') {
      andConditions.push({ status: query.status });
    }
    if (query.featured !== undefined) {
      andConditions.push({ featured: query.featured });
    }
    if (query.search) {
      andConditions.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { brand: { contains: query.search, mode: 'insensitive' } },
          { model: { contains: query.search, mode: 'insensitive' } },
          { registrationNumber: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.CarWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const skip = (query.page - 1) * query.limit;

    const orderByMap: Record<string, Prisma.CarOrderByWithRelationInput[]> = {
      newest: [
        { status: 'asc' }, // AVAILABLE before SOLD alphabetically
        { featured: 'desc' },
        { createdAt: 'desc' },
      ],
      price_asc: [{ status: 'asc' }, { price: 'asc' }],
      price_desc: [{ status: 'asc' }, { price: 'desc' }],
      km_asc: [{ status: 'asc' }, { kmDriven: 'asc' }],
      year_desc: [{ status: 'asc' }, { year: 'desc' }, { createdAt: 'desc' }],
    };

    const [total, cars] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.findMany({
        where,
        include: {
          photos: {
            orderBy: { position: 'asc' },
          },
        },
        orderBy: orderByMap[query.sort] ?? orderByMap.newest,
        skip,
        take: query.limit,
      }),
    ]);

    res.json({
      data: cars.map((car) => ({
        ...car,
        formattedPrice: formatINR(car.price),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/cars/:id
 * Includes photos ordered by position and 2-4 similar available cars.
 */
router.get('/cars/:id', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: {
        photos: {
          orderBy: { position: 'asc' },
        },
        spinFrames: {
          orderBy: { index: 'asc' },
        },
      },
    });

    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    const minPrice = Math.round(car.price * 0.65);
    const maxPrice = Math.round(car.price * 1.35);

    const preferredSimilar = await prisma.car.findMany({
      where: {
        id: { not: car.id },
        status: 'AVAILABLE',
        OR: [
          { brand: car.brand },
          { price: { gte: minPrice, lte: maxPrice } },
        ],
      },
      include: {
        photos: {
          orderBy: { position: 'asc' },
          take: 1,
        },
      },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 4,
    });

    let similarCars = preferredSimilar;
    if (similarCars.length < 4) {
      const existingIds = [car.id, ...similarCars.map((c) => c.id)];
      const backfill = await prisma.car.findMany({
        where: {
          id: { notIn: existingIds },
          status: 'AVAILABLE',
        },
        include: {
          photos: {
            orderBy: { position: 'asc' },
            take: 1,
          },
        },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        take: 4 - similarCars.length,
      });
      similarCars = [...similarCars, ...backfill];
    }

    res.json({
      data: {
        ...car,
        formattedPrice: formatINR(car.price),
      },
      similarCars: similarCars.map((sim) => ({
        ...sim,
        formattedPrice: formatINR(sim.price),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/brands
 * Lists distinct brands with car counts (honouring autoHideSoldDays).
 */
router.get('/brands', async (_req, res, next) => {
  try {
    const visibilityFilter = await getPublicVisibilityFilter();
    const grouped = await prisma.car.groupBy({
      by: ['brand'],
      where: visibilityFilter,
      _count: {
        brand: true,
      },
      orderBy: {
        brand: 'asc',
      },
    });

    res.json({
      data: grouped.map((item) => ({
        brand: item.brand,
        count: item._count.brand,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/settings/public
 */
router.get('/settings/public', async (_req, res, next) => {
  try {
    const settings = await prisma.showroomSettings.findUnique({
      where: { id: 1 },
      select: {
        dealershipName: true,
        contactPerson: true,
        phone: true,
        address: true,
        whatsappNumber: true,
        openingHours: true,
        mapUrl: true,
        autoHideSoldDays: true,
      },
    });

    if (!settings) {
      throw new HttpError(404, 'Showroom settings not configured');
    }

    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/enquiries
 * Public endpoint for test drive, callback, or general enquiries.
 */
router.post('/enquiries', publicPostLimiter, async (req, res, next) => {
  try {
    const body = createEnquirySchema.parse(req.body);

    if (body.carId) {
      const carExists = await prisma.car.findUnique({
        where: { id: body.carId },
        select: { id: true },
      });
      if (!carExists) {
        throw new HttpError(404, 'Referenced car not found');
      }
    }

    const enquiry = await prisma.enquiry.create({
      data: {
        type: body.type,
        name: body.name,
        phone: body.phone,
        carId: body.carId ?? null,
        message: body.message ?? null,
        preferredDate: body.preferredDate ?? null,
        status: 'NEW',
      },
    });

    res.status(201).json({ data: enquiry });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/sell-requests
 * Public endpoint for customers wanting to sell their car to Royal Cars.
 */
router.post('/sell-requests', publicPostLimiter, async (req, res, next) => {
  try {
    const body = createSellRequestSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const enquiry = await tx.enquiry.create({
        data: {
          type: 'SELL_CAR',
          name: body.ownerName,
          phone: body.mobile,
          message: `Sell Request: ${body.registrationYear} ${body.brandModel} (${body.registrationNumber}) — ${body.localityAndExpectedPrice}`,
          status: 'NEW',
        },
      });

      const sellRequest = await tx.sellRequest.create({
        data: {
          enquiryId: enquiry.id,
          brandModel: body.brandModel,
          registrationYear: body.registrationYear,
          boardType: 'T_BOARD',
          fuelType: body.fuelType,
          kmDriven: body.kmDriven,
          registrationNumber: body.registrationNumber.toUpperCase(),
          ownerName: body.ownerName,
          mobile: body.mobile,
          localityAndExpectedPrice: body.localityAndExpectedPrice,
        },
      });

      return { enquiry, sellRequest };
    });

    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

  return router;
}

export const publicRouter = createPublicRouter();
