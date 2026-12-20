import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { HttpError } from '../lib/errors.js';
import { formatINR } from '../lib/format.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireManager } from '../middleware/auth.js';
import {
  carPhotoUpload,
  extractSpinFramesFromVideo,
  modelGlbUpload,
  processAndSaveCarPhoto,
  processAndSaveSpinFrame,
  safeDeleteUploadedFile,
  spinFrameUpload,
  spinVideoUpload,
  validateAndSaveGlbModel,
} from '../middleware/upload.js';
import {
  adminEnquiriesQuerySchema,
  bulkCarIdsSchema,
  bulkCarStatusSchema,
  createCarSchema,
  reorderPhotosSchema,
  reorderSpinFramesSchema,
  updateCarSchema,
  updateCarStatusSchema,
  updateEnquiryStatusSchema,
  updateSettingsSchema,
} from '../schemas/validation.js';

const MAX_PHOTOS_PER_CAR = 30;

export const adminRouter = Router();

// All admin routes require valid JWT authentication
adminRouter.use(requireAuth);

/**
 * GET /api/admin/stats
 */
adminRouter.get('/stats', async (_req, res, next) => {
  try {
    const startOf7DaysAgo = new Date();
    startOf7DaysAgo.setHours(0, 0, 0, 0);
    startOf7DaysAgo.setDate(startOf7DaysAgo.getDate() - 6);

    const [
      totalCars,
      availableCars,
      soldCars,
      newEnquiries,
      totalEnquiries,
      recentEnquiriesRaw,
    ] = await Promise.all([
      prisma.car.count(),
      prisma.car.count({ where: { status: 'AVAILABLE' } }),
      prisma.car.count({ where: { status: 'SOLD' } }),
      prisma.enquiry.count({ where: { status: 'NEW' } }),
      prisma.enquiry.count(),
      prisma.enquiry.findMany({
        where: { createdAt: { gte: startOf7DaysAgo } },
        select: { createdAt: true },
      }),
    ]);

    const toLocalDateKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const countsByDate = new Map<string, number>();
    for (const row of recentEnquiriesRaw) {
      const key = toLocalDateKey(row.createdAt);
      countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
    }

    const enquiriesLast7Days = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(startOf7DaysAgo);
      d.setDate(startOf7DaysAgo.getDate() + idx);
      const date = toLocalDateKey(d);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      return {
        date,
        label,
        count: countsByDate.get(date) ?? 0,
      };
    });

    res.json({
      data: {
        totalCars,
        availableCars,
        soldCars,
        newEnquiries,
        totalEnquiries,
        enquiriesLast7Days,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/cars
 */
adminRouter.get('/cars', async (req, res, next) => {
  try {
    const status = req.query.status as string | undefined;
    const fuelRaw = (req.query.fuel as string | undefined)?.trim();
    const search = (req.query.search as string | undefined)?.trim();
    const sort = (req.query.sort as string | undefined) ?? 'newest';
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50) || 50));

    const where: Prisma.CarWhereInput = {};
    if (status === 'AVAILABLE' || status === 'SOLD') {
      where.status = status;
    }
    if (fuelRaw) {
      const canonicalFuel = /^petrol\s*\+?\s*cng$/i.test(fuelRaw)
        ? 'Petrol+CNG'
        : /^diesel\s*\+?\s*cng$/i.test(fuelRaw)
          ? 'Diesel+CNG'
          : fuelRaw;
      if (canonicalFuel === 'Petrol' || canonicalFuel === 'CNG') {
        where.fuelType = { contains: canonicalFuel, mode: 'insensitive' };
      } else {
        where.fuelType = canonicalFuel;
      }
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { registrationNumber: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderByMap: Record<string, Prisma.CarOrderByWithRelationInput[]> = {
      newest: [{ createdAt: 'desc' }],
      title_asc: [{ title: 'asc' }],
      title_desc: [{ title: 'desc' }],
      year_asc: [{ year: 'asc' }],
      year_desc: [{ year: 'desc' }],
      price_asc: [{ price: 'asc' }],
      price_desc: [{ price: 'desc' }],
      km_asc: [{ kmDriven: 'asc' }],
      km_desc: [{ kmDriven: 'desc' }],
    };

    const skip = (page - 1) * limit;
    const [total, allCount, availableCount, soldCount, cars] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.count(),
      prisma.car.count({ where: { status: 'AVAILABLE' } }),
      prisma.car.count({ where: { status: 'SOLD' } }),
      prisma.car.findMany({
        where,
        include: {
          photos: { orderBy: { position: 'asc' } },
        },
        orderBy: orderByMap[sort] ?? orderByMap.newest,
        skip,
        take: limit,
      }),
    ]);

    res.json({
      data: cars.map((car) => ({
        ...car,
        formattedPrice: formatINR(car.price),
      })),
      counts: {
        all: allCount,
        available: availableCount,
        sold: soldCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/cars/bulk-status
 */
adminRouter.patch('/cars/bulk-status', async (req, res, next) => {
  try {
    const { ids, status } = bulkCarStatusSchema.parse(req.body);
    const soldAt = status === 'SOLD' ? new Date() : null;
    const result = await prisma.car.updateMany({
      where: { id: { in: ids } },
      data: { status, soldAt },
    });
    res.json({ ok: true, count: result.count });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/bulk-delete (Manager only)
 */
adminRouter.post('/cars/bulk-delete', requireManager, async (req, res, next) => {
  try {
    const { ids } = bulkCarIdsSchema.parse(req.body);
    const cars = await prisma.car.findMany({
      where: { id: { in: ids } },
      include: { photos: true, spinFrames: true },
    });
    const result = await prisma.car.deleteMany({
      where: { id: { in: ids } },
    });
    await Promise.all(
      cars.flatMap((c) => [
        ...c.photos.map((p) => safeDeleteUploadedFile(p.url)),
        ...c.spinFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ]),
        safeDeleteUploadedFile(c.modelGlbUrl),
        safeDeleteUploadedFile(c.spinVideoUrl),
      ])
    );
    res.json({ ok: true, count: result.count });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/cars/:id
 */
adminRouter.get('/cars/:id', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: {
        photos: { orderBy: { position: 'asc' } },
        spinFrames: { orderBy: { index: 'asc' } },
      },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }
    res.json({
      data: {
        ...car,
        formattedPrice: formatINR(car.price),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars
 */
adminRouter.post('/cars', async (req, res, next) => {
  try {
    const body = createCarSchema.parse(req.body);
    const soldAt =
      body.status === 'SOLD' ? body.soldAt ?? new Date() : null;

    const car = await prisma.car.create({
      data: {
        ...body,
        boardType: 'T_BOARD',
        registrationNumber: body.registrationNumber.toUpperCase(),
        soldAt,
      },
      include: {
        photos: { orderBy: { position: 'asc' } },
        spinFrames: { orderBy: { index: 'asc' } },
      },
    });

    res.status(201).json({
      data: {
        ...car,
        formattedPrice: formatINR(car.price),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT & PATCH /api/admin/cars/:id
 */
async function handleUpdateCar(req: Request, res: Response, next: NextFunction) {
  try {
    const carId = String(req.params.id);
    const body = updateCarSchema.parse(req.body);

    const existing = await prisma.car.findUnique({
      where: { id: carId },
    });
    if (!existing) {
      throw new HttpError(404, 'Car not found');
    }

    let soldAt = body.soldAt;
    if (body.status === 'SOLD' && existing.status !== 'SOLD' && soldAt === undefined) {
      soldAt = new Date();
    } else if (body.status === 'AVAILABLE') {
      soldAt = null;
    }

    const car = await prisma.car.update({
      where: { id: carId },
      data: {
        ...body,
        boardType: 'T_BOARD',
        ...(body.registrationNumber
          ? { registrationNumber: body.registrationNumber.toUpperCase() }
          : {}),
        ...(soldAt !== undefined ? { soldAt } : {}),
      },
      include: {
        photos: { orderBy: { position: 'asc' } },
        spinFrames: { orderBy: { index: 'asc' } },
      },
    });

    res.json({
      data: {
        ...car,
        formattedPrice: formatINR(car.price),
      },
    });
  } catch (err) {
    next(err);
  }
}

adminRouter.put('/cars/:id', handleUpdateCar);
adminRouter.patch('/cars/:id', handleUpdateCar);

/**
 * DELETE /api/admin/cars/:id (Manager only)
 */
adminRouter.delete('/cars/:id', requireManager, async (req, res, next) => {
  try {
    const carId = String(req.params.id);
    const car = await prisma.car.findUnique({
      where: { id: carId },
      include: { photos: true, spinFrames: true },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    await prisma.car.delete({
      where: { id: carId },
    });

    await Promise.all([
      ...car.photos.map((p) => safeDeleteUploadedFile(p.url)),
      ...car.spinFrames.flatMap((f) => [
        safeDeleteUploadedFile(f.url),
        safeDeleteUploadedFile(f.urlSmall),
      ]),
      safeDeleteUploadedFile(car.modelGlbUrl),
      safeDeleteUploadedFile(car.spinVideoUrl),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/cars/:id/status
 */
adminRouter.patch('/cars/:id/status', async (req, res, next) => {
  try {
    const { status } = updateCarStatusSchema.parse(req.body);
    const existing = await prisma.car.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) {
      throw new HttpError(404, 'Car not found');
    }

    const soldAt =
      status === 'SOLD' ? existing.soldAt ?? new Date() : null;

    const car = await prisma.car.update({
      where: { id: req.params.id },
      data: { status, soldAt },
      include: {
        photos: { orderBy: { position: 'asc' } },
        spinFrames: { orderBy: { index: 'asc' } },
      },
    });

    res.json({
      data: {
        ...car,
        formattedPrice: formatINR(car.price),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/:id/photos
 * Multi-upload (field name: "photos"), max 30 photos per car.
 */
adminRouter.post(
  '/cars/:id/photos',
  carPhotoUpload.array('photos', MAX_PHOTOS_PER_CAR),
  async (req, res, next) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const carId = String(req.params.id);
    const savedUrls: string[] = [];
    try {
      const car = await prisma.car.findUnique({
        where: { id: carId },
        include: {
          photos: { orderBy: { position: 'asc' } },
        },
      });

      if (!car) {
        throw new HttpError(404, 'Car not found');
      }

      if (files.length === 0) {
        throw new HttpError(400, 'Please attach at least one image in field "photos"');
      }

      if (car.photos.length + files.length > MAX_PHOTOS_PER_CAR) {
        throw new HttpError(
          400,
          `Maximum ${MAX_PHOTOS_PER_CAR} photos allowed per car (currently has ${car.photos.length}, attempted to add ${files.length}).`
        );
      }

      for (const file of files) {
        const url = await processAndSaveCarPhoto(file.buffer);
        savedUrls.push(url);
      }

      const startPosition =
        car.photos.length > 0
          ? Math.max(...car.photos.map((p) => p.position)) + 1
          : 0;

      const createdPhotos = await prisma.$transaction(
        savedUrls.map((url, index) =>
          prisma.carPhoto.create({
            data: {
              carId: car.id,
              url,
              position: startPosition + index,
            },
          })
        )
      );

      res.status(201).json({ data: createdPhotos });
    } catch (err) {
      await Promise.all(savedUrls.map((url) => safeDeleteUploadedFile(url)));
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/cars/:id/photos/:photoId
 * Also aliased as DELETE /api/admin/photos/:photoId
 */
async function handleDeletePhoto(carId: string | undefined, photoId: string) {
  const photo = await prisma.carPhoto.findUnique({
    where: { id: photoId },
  });

  if (!photo || (carId && photo.carId !== carId)) {
    throw new HttpError(404, 'Photo not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.carPhoto.delete({ where: { id: photo.id } });
    const remaining = await tx.carPhoto.findMany({
      where: { carId: photo.carId },
      orderBy: { position: 'asc' },
    });
    await Promise.all(
      remaining.map((item, idx) =>
        item.position === idx
          ? Promise.resolve()
          : tx.carPhoto.update({
              where: { id: item.id },
              data: { position: idx },
            })
      )
    );
  });

  await safeDeleteUploadedFile(photo.url);
}

adminRouter.delete('/cars/:id/photos/:photoId', async (req, res, next) => {
  try {
    await handleDeletePhoto(req.params.id, req.params.photoId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/photos/:photoId', async (req, res, next) => {
  try {
    await handleDeletePhoto(undefined, req.params.photoId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/cars/:id/photos/order
 */
adminRouter.patch('/cars/:id/photos/order', async (req, res, next) => {
  try {
    const { photoIds } = reorderPhotosSchema.parse(req.body);
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: { photos: true },
    });

    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    const existingIds = new Set(car.photos.map((p) => p.id));
    const uniqueIncoming = new Set(photoIds);

    if (
      uniqueIncoming.size !== existingIds.size ||
      photoIds.length !== existingIds.size ||
      photoIds.some((id) => !existingIds.has(id))
    ) {
      throw new HttpError(
        400,
        'photoIds must contain every photo ID belonging to this car exactly once'
      );
    }

    await prisma.$transaction(
      photoIds.map((id, position) =>
        prisma.carPhoto.update({
          where: { id },
          data: { position },
        })
      )
    );

    const updated = await prisma.carPhoto.findMany({
      where: { carId: car.id },
      orderBy: { position: 'asc' },
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/:id/spin-frames
 * Multi-upload walkaround frames sorted naturally by filename (up to 48 frames).
 */
adminRouter.post(
  '/cars/:id/spin-frames',
  spinFrameUpload.array('frames', 48),
  async (req, res, next) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const carId = String(req.params.id);
    const savedFrames: Array<{ url: string; urlSmall: string }> = [];

    try {
      const car = await prisma.car.findUnique({
        where: { id: carId },
        include: { spinFrames: { orderBy: { index: 'asc' } } },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (files.length === 0) {
        throw new HttpError(
          400,
          'Please attach walkaround images in field "frames"'
        );
      }

      const mode = String(req.query.mode ?? req.body?.mode ?? 'replace');
      const sortedFiles = [...files].sort((a, b) =>
        a.originalname.localeCompare(b.originalname, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );

      for (const file of sortedFiles) {
        savedFrames.push(await processAndSaveSpinFrame(file.buffer));
      }

      if (mode === 'append') {
        const startIdx =
          car.spinFrames.length > 0
            ? Math.max(...car.spinFrames.map((f) => f.index)) + 1
            : 0;
        const created = await prisma.$transaction(async (tx) => {
          const rows = await Promise.all(
            savedFrames.map((f, idx) =>
              tx.carSpinFrame.create({
                data: {
                  carId: car.id,
                  index: startIdx + idx,
                  url: f.url,
                  urlSmall: f.urlSmall,
                },
              })
            )
          );
          await tx.car.update({
            where: { id: car.id },
            data: { spinFrameCount: car.spinFrames.length + rows.length },
          });
          return rows;
        });
        res.status(201).json({ data: created });
        return;
      }

      const oldFrames = car.spinFrames;
      const created = await prisma.$transaction(async (tx) => {
        await tx.carSpinFrame.deleteMany({ where: { carId: car.id } });
        const rows = await Promise.all(
          savedFrames.map((f, idx) =>
            tx.carSpinFrame.create({
              data: {
                carId: car.id,
                index: idx,
                url: f.url,
                urlSmall: f.urlSmall,
              },
            })
          )
        );
        await tx.car.update({
          where: { id: car.id },
          data: { spinFrameCount: rows.length, spinVideoUrl: null },
        });
        return rows;
      });

      await Promise.all([
        ...oldFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ]),
        safeDeleteUploadedFile(car.spinVideoUrl),
      ]);

      res.status(201).json({ data: created });
    } catch (err) {
      await Promise.all(
        savedFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ])
      );
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/cars/:id/spin-frames/order
 */
adminRouter.patch('/cars/:id/spin-frames/order', async (req, res, next) => {
  try {
    const { frameIds } = reorderSpinFramesSchema.parse(req.body);
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: { spinFrames: true },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    const existingIds = new Set(car.spinFrames.map((f) => f.id));
    const uniqueIncoming = new Set(frameIds);
    if (
      uniqueIncoming.size !== existingIds.size ||
      frameIds.length !== existingIds.size ||
      frameIds.some((id) => !existingIds.has(id))
    ) {
      throw new HttpError(
        400,
        'frameIds must contain every spin frame ID belonging to this car exactly once'
      );
    }

    await prisma.$transaction(
      frameIds.map((id, index) =>
        prisma.carSpinFrame.update({
          where: { id },
          data: { index },
        })
      )
    );

    const updated = await prisma.carSpinFrame.findMany({
      where: { carId: car.id },
      orderBy: { index: 'asc' },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/admin/cars/:id/spin-frames
 */
adminRouter.delete('/cars/:id/spin-frames', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: { spinFrames: true },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    await prisma.$transaction([
      prisma.carSpinFrame.deleteMany({ where: { carId: car.id } }),
      prisma.car.update({
        where: { id: car.id },
        data: { spinFrameCount: 0, spinVideoUrl: null },
      }),
    ]);

    await Promise.all([
      ...car.spinFrames.flatMap((f) => [
        safeDeleteUploadedFile(f.url),
        safeDeleteUploadedFile(f.urlSmall),
      ]),
      safeDeleteUploadedFile(car.spinVideoUrl),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/:id/spin-video
 * Converts an uploaded 360° walkaround video into 36 WebP spin frames via ffmpeg.
 */
adminRouter.post(
  '/cars/:id/spin-video',
  spinVideoUpload.single('video'),
  async (req, res, next) => {
    const carId = String(req.params.id);
    const savedFrames: Array<{ url: string; urlSmall: string }> = [];

    try {
      const car = await prisma.car.findUnique({
        where: { id: carId },
        include: { spinFrames: true },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (!req.file) {
        throw new HttpError(400, 'Please attach a video file in field "video"');
      }

      const extracted = await extractSpinFramesFromVideo(req.file.buffer);
      savedFrames.push(...extracted);

      const oldFrames = car.spinFrames;
      const created = await prisma.$transaction(async (tx) => {
        await tx.carSpinFrame.deleteMany({ where: { carId: car.id } });
        const rows = await Promise.all(
          extracted.map((f, idx) =>
            tx.carSpinFrame.create({
              data: {
                carId: car.id,
                index: idx,
                url: f.url,
                urlSmall: f.urlSmall,
              },
            })
          )
        );
        await tx.car.update({
          where: { id: car.id },
          data: { spinFrameCount: rows.length, spinVideoUrl: null },
        });
        return rows;
      });

      await Promise.all([
        ...oldFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ]),
        safeDeleteUploadedFile(car.spinVideoUrl),
      ]);

      res.status(201).json({ data: created, spinFrameCount: created.length });
    } catch (err) {
      await Promise.all(
        savedFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ])
      );
      next(err);
    }
  }
);

/**
 * POST /api/admin/cars/:id/model
 * Uploads and validates a .glb 3D model up to 50 MB (magic byte check).
 */
adminRouter.post(
  '/cars/:id/model',
  modelGlbUpload.single('model'),
  async (req, res, next) => {
    let savedModelUrl: string | null = null;
    try {
      const car = await prisma.car.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (!req.file) {
        throw new HttpError(400, 'Please attach a .glb file in field "model"');
      }

      savedModelUrl = await validateAndSaveGlbModel(req.file.buffer);
      const oldModelUrl = car.modelGlbUrl;

      await prisma.car.update({
        where: { id: car.id },
        data: { modelGlbUrl: savedModelUrl },
      });

      await safeDeleteUploadedFile(oldModelUrl);
      res.status(201).json({ data: { modelGlbUrl: savedModelUrl } });
    } catch (err) {
      if (savedModelUrl) await safeDeleteUploadedFile(savedModelUrl);
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/cars/:id/model
 */
adminRouter.delete('/cars/:id/model', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }
    const oldModelUrl = car.modelGlbUrl;
    await prisma.car.update({
      where: { id: car.id },
      data: { modelGlbUrl: null },
    });
    await safeDeleteUploadedFile(oldModelUrl);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/enquiries
 * Query: filter=all|new|contacted, type, page, limit
 */
adminRouter.get('/enquiries', async (req, res, next) => {
  try {
    const query = adminEnquiriesQuerySchema.parse(req.query);

    const where: Prisma.EnquiryWhereInput = {};
    if (query.status) {
      where.status = query.status;
    } else if (query.filter === 'new') {
      where.status = 'NEW';
    } else if (query.filter === 'contacted') {
      where.status = 'CONTACTED';
    }

    if (query.type) {
      where.type = query.type;
    }

    const skip = (query.page - 1) * query.limit;
    const [total, allCount, newCount, contactedCount, enquiries] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.count(),
      prisma.enquiry.count({ where: { status: 'NEW' } }),
      prisma.enquiry.count({ where: { status: 'CONTACTED' } }),
      prisma.enquiry.findMany({
        where,
        include: {
          car: {
            select: {
              id: true,
              title: true,
              registrationNumber: true,
              price: true,
            },
          },
          sellRequest: true,
        },
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
    ]);

    res.json({
      data: enquiries,
      counts: {
        all: allCount,
        new: newCount,
        contacted: contactedCount,
      },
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
 * PATCH /api/admin/enquiries/:id
 */
adminRouter.patch('/enquiries/:id', async (req, res, next) => {
  try {
    const { status } = updateEnquiryStatusSchema.parse(req.body ?? {});

    const updated = await prisma.enquiry.update({
      where: { id: req.params.id },
      data: { status },
      include: {
        car: {
          select: {
            id: true,
            title: true,
            registrationNumber: true,
            price: true,
          },
        },
        sellRequest: true,
      },
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/:id/spin-frames
 * Multi-upload walkaround frames sorted naturally by filename (up to 48 frames).
 */
adminRouter.post(
  '/cars/:id/spin-frames',
  spinFrameUpload.array('frames', 48),
  async (req, res, next) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const carId = String(req.params.id);
    const savedFrames: Array<{ url: string; urlSmall: string }> = [];

    try {
      const car = await prisma.car.findUnique({
        where: { id: carId },
        include: { spinFrames: { orderBy: { index: 'asc' } } },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (files.length === 0) {
        throw new HttpError(
          400,
          'Please attach walkaround images in field "frames"'
        );
      }

      const mode = String(req.query.mode ?? req.body?.mode ?? 'replace');
      const sortedFiles = [...files].sort((a, b) =>
        a.originalname.localeCompare(b.originalname, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );

      for (const file of sortedFiles) {
        savedFrames.push(await processAndSaveSpinFrame(file.buffer));
      }

      if (mode === 'append') {
        const startIdx =
          car.spinFrames.length > 0
            ? Math.max(...car.spinFrames.map((f) => f.index)) + 1
            : 0;
        const created = await prisma.$transaction(async (tx) => {
          const rows = await Promise.all(
            savedFrames.map((f, idx) =>
              tx.carSpinFrame.create({
                data: {
                  carId: car.id,
                  index: startIdx + idx,
                  url: f.url,
                  urlSmall: f.urlSmall,
                },
              })
            )
          );
          await tx.car.update({
            where: { id: car.id },
            data: { spinFrameCount: car.spinFrames.length + rows.length },
          });
          return rows;
        });
        res.status(201).json({ data: created });
        return;
      }

      const oldFrames = car.spinFrames;
      const created = await prisma.$transaction(async (tx) => {
        await tx.carSpinFrame.deleteMany({ where: { carId: car.id } });
        const rows = await Promise.all(
          savedFrames.map((f, idx) =>
            tx.carSpinFrame.create({
              data: {
                carId: car.id,
                index: idx,
                url: f.url,
                urlSmall: f.urlSmall,
              },
            })
          )
        );
        await tx.car.update({
          where: { id: car.id },
          data: { spinFrameCount: rows.length, spinVideoUrl: null },
        });
        return rows;
      });

      await Promise.all([
        ...oldFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ]),
        safeDeleteUploadedFile(car.spinVideoUrl),
      ]);

      res.status(201).json({ data: created });
    } catch (err) {
      await Promise.all(
        savedFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ])
      );
      next(err);
    }
  }
);

/**
 * PATCH /api/admin/cars/:id/spin-frames/order
 */
adminRouter.patch('/cars/:id/spin-frames/order', async (req, res, next) => {
  try {
    const { frameIds } = reorderSpinFramesSchema.parse(req.body);
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: { spinFrames: true },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    const existingIds = new Set(car.spinFrames.map((f) => f.id));
    const uniqueIncoming = new Set(frameIds);
    if (
      uniqueIncoming.size !== existingIds.size ||
      frameIds.length !== existingIds.size ||
      frameIds.some((id) => !existingIds.has(id))
    ) {
      throw new HttpError(
        400,
        'frameIds must contain every spin frame ID belonging to this car exactly once'
      );
    }

    await prisma.$transaction(
      frameIds.map((id, index) =>
        prisma.carSpinFrame.update({
          where: { id },
          data: { index },
        })
      )
    );

    const updated = await prisma.carSpinFrame.findMany({
      where: { carId: car.id },
      orderBy: { index: 'asc' },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/admin/cars/:id/spin-frames
 */
adminRouter.delete('/cars/:id/spin-frames', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
      include: { spinFrames: true },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }

    await prisma.$transaction([
      prisma.carSpinFrame.deleteMany({ where: { carId: car.id } }),
      prisma.car.update({
        where: { id: car.id },
        data: { spinFrameCount: 0, spinVideoUrl: null },
      }),
    ]);

    await Promise.all([
      ...car.spinFrames.flatMap((f) => [
        safeDeleteUploadedFile(f.url),
        safeDeleteUploadedFile(f.urlSmall),
      ]),
      safeDeleteUploadedFile(car.spinVideoUrl),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/cars/:id/spin-video
 * Converts an uploaded 360° walkaround video into 36 WebP spin frames via ffmpeg.
 */
adminRouter.post(
  '/cars/:id/spin-video',
  spinVideoUpload.single('video'),
  async (req, res, next) => {
    const carId = String(req.params.id);
    const savedFrames: Array<{ url: string; urlSmall: string }> = [];

    try {
      const car = await prisma.car.findUnique({
        where: { id: carId },
        include: { spinFrames: true },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (!req.file) {
        throw new HttpError(400, 'Please attach a video file in field "video"');
      }

      const extracted = await extractSpinFramesFromVideo(req.file.buffer);
      savedFrames.push(...extracted);

      const oldFrames = car.spinFrames;
      const created = await prisma.$transaction(async (tx) => {
        await tx.carSpinFrame.deleteMany({ where: { carId: car.id } });
        const rows = await Promise.all(
          extracted.map((f, idx) =>
            tx.carSpinFrame.create({
              data: {
                carId: car.id,
                index: idx,
                url: f.url,
                urlSmall: f.urlSmall,
              },
            })
          )
        );
        await tx.car.update({
          where: { id: car.id },
          data: { spinFrameCount: rows.length, spinVideoUrl: null },
        });
        return rows;
      });

      await Promise.all([
        ...oldFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ]),
        safeDeleteUploadedFile(car.spinVideoUrl),
      ]);

      res.status(201).json({ data: created, spinFrameCount: created.length });
    } catch (err) {
      await Promise.all(
        savedFrames.flatMap((f) => [
          safeDeleteUploadedFile(f.url),
          safeDeleteUploadedFile(f.urlSmall),
        ])
      );
      next(err);
    }
  }
);

/**
 * POST /api/admin/cars/:id/model
 * Uploads and validates a .glb 3D model up to 50 MB (magic byte check).
 */
adminRouter.post(
  '/cars/:id/model',
  modelGlbUpload.single('model'),
  async (req, res, next) => {
    let savedModelUrl: string | null = null;
    try {
      const car = await prisma.car.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!car) {
        throw new HttpError(404, 'Car not found');
      }
      if (!req.file) {
        throw new HttpError(400, 'Please attach a .glb file in field "model"');
      }

      savedModelUrl = await validateAndSaveGlbModel(req.file.buffer);
      const oldModelUrl = car.modelGlbUrl;

      await prisma.car.update({
        where: { id: car.id },
        data: { modelGlbUrl: savedModelUrl },
      });

      await safeDeleteUploadedFile(oldModelUrl);
      res.status(201).json({ data: { modelGlbUrl: savedModelUrl } });
    } catch (err) {
      if (savedModelUrl) await safeDeleteUploadedFile(savedModelUrl);
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/cars/:id/model
 */
adminRouter.delete('/cars/:id/model', async (req, res, next) => {
  try {
    const car = await prisma.car.findUnique({
      where: { id: req.params.id },
    });
    if (!car) {
      throw new HttpError(404, 'Car not found');
    }
    const oldModelUrl = car.modelGlbUrl;
    await prisma.car.update({
      where: { id: car.id },
      data: { modelGlbUrl: null },
    });
    await safeDeleteUploadedFile(oldModelUrl);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/settings (Manager only)
 */
adminRouter.get('/settings', requireManager, async (_req, res, next) => {
  try {
    const settings = await prisma.showroomSettings.findUnique({
      where: { id: 1 },
    });
    if (!settings) {
      throw new HttpError(404, 'Showroom settings not initialized');
    }
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/admin/settings (Manager only)
 */
adminRouter.put('/settings', requireManager, async (req, res, next) => {
  try {
    const body = updateSettingsSchema.parse(req.body);
    const settings = await prisma.showroomSettings.upsert({
      where: { id: 1 },
      update: body,
      create: { id: 1, ...body },
    });
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});
