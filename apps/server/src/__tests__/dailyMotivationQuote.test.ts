import { AccountStatus, LearnerCategory, RoleCode } from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { engagementRepository } from '../repositories/engagement.repository';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { aiProvider } from '../services/ai/aiProvider';

interface StoredQuote {
  id: string;
  userId: string;
  dateKey: string;
  quoteEn: string;
  quoteHi: string;
  authorOrSource: string;
  isSaved: boolean;
  isAiGenerated: boolean;
  providerUsed: string | null;
  createdAt: Date;
  updatedAt: Date;
}

describe('Daily AI Motivation Quotes (Hindi/English, Daily Cache, Non-Repeating Refresh & Save)', () => {
  const app = createApp();
  const deviceToken = 'dev-daily-quote-test-workspace-001';
  let quotesStore: StoredQuote[] = [];

  function makeWorkspaceUser(userId: string): UserWithRelations {
    const now = new Date();
    return {
      id: userId,
      email: null,
      countryCode: null,
      mobileNumber: null,
      passwordHash: null,
      roleId: 'role_student',
      status: AccountStatus.ACTIVE,
      acceptedTermsAt: now,
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      role: {
        id: 'role_student',
        code: RoleCode.STUDENT,
        name: 'Student',
        description: null,
        permissionsJson: null,
        createdAt: now,
        updatedAt: now,
      },
      profile: {
        id: `prof_${userId}`,
        userId,
        fullName: 'Guest Learner',
        avatarUrl: null,
        preferredLanguage: 'English',
        educationLevel: null,
        institution: null,
        learningInterestsJson: [],
        learnerCategory: LearnerCategory.COMPETITIVE,
        targetExamId: null,
        targetExamName: null,
        studyGoals: null,
        dailyStudyMinutes: 90,
        learningPreferencesJson: {},
        onboardingCompleted: true,
        bio: null,
        createdAt: now,
        updatedAt: now,
      },
      settings: null,
    };
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    quotesStore = [];

    vi.spyOn(authRepository, 'ensureDeviceWorkspaceUser').mockImplementation(
      async (userId) => makeWorkspaceUser(userId),
    );
    vi.spyOn(engagementRepository, 'getOrCreateStreak').mockImplementation(
      async (userId) => ({
        id: `str_${userId}`,
        userId,
        currentStreak: 2,
        longestStreak: 5,
        timezone: 'Asia/Kolkata',
        lastActivityDateKey: null,
        totalActiveDays: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );
    vi.spyOn(engagementRepository, 'findLatestDailyQuote').mockImplementation(
      async (userId, dateKey) =>
        quotesStore.find((q) => q.userId === userId && q.dateKey === dateKey) ?? null,
    );
    vi.spyOn(engagementRepository, 'listRecentDailyQuotes').mockImplementation(
      async (userId) => quotesStore.filter((q) => q.userId === userId),
    );
    vi.spyOn(engagementRepository, 'listSavedDailyQuotes').mockImplementation(
      async (userId) => quotesStore.filter((q) => q.userId === userId && q.isSaved),
    );
    vi.spyOn(engagementRepository, 'createDailyQuote').mockImplementation(
      async (data) => {
        const now = new Date();
        const row: StoredQuote = {
          id: `quote_${quotesStore.length + 1}`,
          userId: data.userId,
          dateKey: data.dateKey,
          quoteEn: data.quoteEn,
          quoteHi: data.quoteHi,
          authorOrSource: data.authorOrSource,
          isSaved: false,
          isAiGenerated: data.isAiGenerated,
          providerUsed: data.providerUsed,
          createdAt: now,
          updatedAt: now,
        };
        quotesStore.unshift(row);
        return row;
      },
    );
    vi.spyOn(engagementRepository, 'toggleSaveDailyQuote').mockImplementation(
      async (userId, quoteId, isSaved) => {
        const row = quotesStore.find((q) => q.id === quoteId && q.userId === userId);
        if (!row) return null;
        row.isSaved = isSaved ?? !row.isSaved;
        row.updatedAt = new Date();
        return row;
      },
    );
    vi.spyOn(aiProvider, 'isConfigured').mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('caches 1 quote per day, avoids repeating on refresh, and saves/lists saved quotes', async () => {
    // 1. First GET generates quote once for today
    const first = await request(app)
      .get('/api/v1/achievements/motivation/quote')
      .set('X-Device-Id', deviceToken);
    expect(first.status).toBe(200);
    expect(first.body.data.quoteEn.length).toBeGreaterThan(10);
    expect(first.body.data.quoteHi.length).toBeGreaterThan(10);

    // 2. Second GET on same day returns cached quote
    const second = await request(app)
      .get('/api/v1/achievements/motivation/quote')
      .set('X-Device-Id', deviceToken);
    expect(second.status).toBe(200);
    expect(second.body.data.id).toBe(first.body.data.id);

    // 3. Refresh generates a distinct non-repeating quote
    const refreshed = await request(app)
      .post('/api/v1/achievements/motivation/quote/refresh')
      .set('X-Device-Id', deviceToken)
      .send({});
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.id).not.toBe(first.body.data.id);
    expect(refreshed.body.data.quoteEn).not.toBe(first.body.data.quoteEn);

    // 4. Save refreshed quote & verify in saved list
    const saveRes = await request(app)
      .patch(`/api/v1/achievements/motivation/quote/${refreshed.body.data.id}/save`)
      .set('X-Device-Id', deviceToken)
      .send({ isSaved: true });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.isSaved).toBe(true);

    const listSaved = await request(app)
      .get('/api/v1/achievements/motivation/quotes/saved')
      .set('X-Device-Id', deviceToken);
    expect(listSaved.status).toBe(200);
    expect(listSaved.body.data).toHaveLength(1);
    expect(listSaved.body.data[0].id).toBe(refreshed.body.data.id);
  });
});
