import type { LearnerCategory as PrismaCategory } from '@prisma/client';
import type {
  ExamDomainGroup,
  LearnerCategory,
  PublicExamCatalogItem,
} from '@universal-ai-learning/shared';
import { env } from '../config/env';
import { catalogRepository } from '../repositories/catalog.repository';
import { AppError } from '../utils/AppError';

function inferDomainGroup(
  code: string,
  category: LearnerCategory,
  configJson: unknown,
): ExamDomainGroup {
  if (
    configJson &&
    typeof configJson === 'object' &&
    !Array.isArray(configJson) &&
    typeof (configJson as { domainGroup?: unknown }).domainGroup === 'string'
  ) {
    return (configJson as { domainGroup: ExamDomainGroup }).domainGroup;
  }
  const upper = code.toUpperCase();
  if (upper.includes('NEET') || upper.includes('MED')) return 'MEDICAL';
  if (upper.includes('JEE') || upper.includes('GATE')) return 'ENGINEERING';
  if (upper.includes('UPSC') || upper.includes('SSC')) return 'GOVERNMENT';
  if (upper.includes('NDA') || upper.includes('CDS')) return 'DEFENCE';
  if (upper.includes('CAT')) return 'MANAGEMENT';
  if (upper.includes('CLAT')) return 'LAW';
  if (category === 'SCHOOL') return 'SCHOOL';
  if (category === 'COLLEGE') return 'UNIVERSITY';
  if (category === 'PROFESSIONAL') return 'PROFESSIONAL';
  return 'ENGINEERING';
}

export class CatalogService {
  async listPublicExams(filters: {
    search?: string;
    category?: LearnerCategory;
    domainGroup?: ExamDomainGroup;
    page: number;
    limit: number;
  }): Promise<{ items: PublicExamCatalogItem[]; total: number }> {
    if (!env.databaseUrl) {
      throw new AppError(
        503,
        'DATABASE_UNAVAILABLE',
        'Examination catalogue database is not configured yet.',
      );
    }

    try {
      const skip = (filters.page - 1) * filters.limit;
      const { items, total } = await catalogRepository.listActiveExams({
        search: filters.search,
        category: filters.category as PrismaCategory | undefined,
        skip,
        take: filters.limit,
      });

      const mapped: PublicExamCatalogItem[] = items.map((exam) => ({
        id: exam.id,
        code: exam.code,
        name: exam.name,
        category: exam.category as LearnerCategory,
        domainGroup: inferDomainGroup(
          exam.code,
          exam.category as LearnerCategory,
          exam.configJson,
        ),
        conductingBody: exam.conductingBody,
        durationMinutes: exam.durationMinutes,
        totalMarks: Number(exam.totalMarks),
        positiveMarks: Number(exam.positiveMarks),
        negativeMarks: Number(exam.negativeMarks),
      }));

      const filtered = filters.domainGroup
        ? mapped.filter((item) => item.domainGroup === filters.domainGroup)
        : mapped;

      return {
        items: filtered,
        total: filters.domainGroup ? filtered.length : total,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        503,
        'DATABASE_UNAVAILABLE',
        'Unable to reach MySQL examination catalogue.',
      );
    }
  }
}

export const catalogService = new CatalogService();
