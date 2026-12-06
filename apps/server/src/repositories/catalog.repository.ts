import { LearnerCategory, Prisma } from '@prisma/client';
import { prisma } from '../config/database';

export class CatalogRepository {
  async listActiveExams(params: {
    search?: string;
    category?: LearnerCategory;
    skip: number;
    take: number;
  }) {
    const where: Prisma.ExamWhereInput = {
      isActive: true,
      ...(params.category ? { category: params.category } : {}),
      ...(params.search
        ? {
            OR: [
              { name: { contains: params.search } },
              { code: { contains: params.search } },
              { conductingBody: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.exam.findMany({
        where,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        skip: params.skip,
        take: params.take,
      }),
      prisma.exam.count({ where }),
    ]);

    return { items, total };
  }
}

export const catalogRepository = new CatalogRepository();
