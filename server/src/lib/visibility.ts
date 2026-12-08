import type { Prisma } from '@prisma/client';
import { prisma } from './prisma.js';

/**
 * Builds the Prisma `where` clause enforcing ShowroomSettings.autoHideSoldDays
 * so public listings hide cars sold longer than `autoHideSoldDays` days ago.
 */
export async function getPublicVisibilityFilter(): Promise<Prisma.CarWhereInput> {
  const settings = await prisma.showroomSettings.findUnique({
    where: { id: 1 },
    select: { autoHideSoldDays: true },
  });

  const autoHideDays = settings?.autoHideSoldDays;
  if (autoHideDays === null || autoHideDays === undefined) {
    return {};
  }

  const cutoff = new Date(Date.now() - autoHideDays * 24 * 60 * 60 * 1000);

  return {
    OR: [
      { status: 'AVAILABLE' },
      {
        AND: [
          { status: 'SOLD' },
          {
            OR: [
              { soldAt: { gte: cutoff } },
              { AND: [{ soldAt: null }, { updatedAt: { gte: cutoff } }] },
            ],
          },
        ],
      },
    ],
  };
}
