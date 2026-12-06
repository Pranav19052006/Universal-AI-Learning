import { LearnerCategory } from '@universal-ai-learning/shared';
import { z } from 'zod';

export const listExamsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.nativeEnum(LearnerCategory).optional(),
  domainGroup: z
    .enum([
      'MEDICAL',
      'ENGINEERING',
      'GOVERNMENT',
      'DEFENCE',
      'MANAGEMENT',
      'LAW',
      'UNIVERSITY',
      'SCHOOL',
      'PROFESSIONAL',
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});
