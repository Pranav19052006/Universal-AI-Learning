import { LearnerCategory } from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { env } from '../config/env';
import { catalogRepository } from '../repositories/catalog.repository';

describe('GET /api/v1/catalog/exams', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns configurable exams with domainGroup filtering when database is configured', async () => {
    const mutableEnv = env as { databaseUrl?: string };
    const prevUrl = mutableEnv.databaseUrl;
    mutableEnv.databaseUrl = 'mysql://test:test@localhost:3306/test_db';

    vi.spyOn(catalogRepository, 'listActiveExams').mockResolvedValue({
      total: 2,
      items: [
        {
          id: 'ex_1',
          code: 'JEE-MAIN-MOCK',
          name: 'JEE Main Configurable Mock Track',
          category: LearnerCategory.COMPETITIVE,
          conductingBody: 'NTA',
          durationMinutes: 180,
          totalMarks: 300 as never,
          positiveMarks: 4 as never,
          negativeMarks: 1 as never,
          isActive: true,
          configJson: { domainGroup: 'ENGINEERING' },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'ex_2',
          code: 'NEET-UG-MOCK',
          name: 'NEET UG Medical Entrance Track',
          category: LearnerCategory.COMPETITIVE,
          conductingBody: 'NTA',
          durationMinutes: 200,
          totalMarks: 720 as never,
          positiveMarks: 4 as never,
          negativeMarks: 1 as never,
          isActive: true,
          configJson: { domainGroup: 'MEDICAL' },
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });

    const app = createApp();
    const res = await request(app).get('/api/v1/catalog/exams?domainGroup=MEDICAL');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].code).toBe('NEET-UG-MOCK');
    expect(res.body.data[0].domainGroup).toBe('MEDICAL');

    mutableEnv.databaseUrl = prevUrl;
  });
});
