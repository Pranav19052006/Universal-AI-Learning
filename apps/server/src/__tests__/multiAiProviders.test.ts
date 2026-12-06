import {
  AccountStatus,
  AIFeatureType,
  ConversationKind,
  ExplanationLevel,
  ExplanationStyle,
  LearnerCategory,
  RoleCode,
} from '@prisma/client';
import { UserRole } from '@universal-ai-learning/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../app';
import { env } from '../config/env';
import { aiRepository } from '../repositories/ai.repository';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { engagementRepository } from '../repositories/engagement.repository';
import {
  estimateTokenCostUsd,
  resetRuntimeAISettingsForTests,
  syncRuntimeAISettings,
} from '../services/ai/aiCatalog';
import {
  aiProvider,
  clearCentralAICache,
  geminiProvider,
  getProviderRuntimeHealth,
  groqProvider,
  openRouterProvider,
  probeOpenRouterKeyQuota,
  resetBudgetCacheForTests,
  sanitizeProviderErrorMessage,
} from '../services/ai/aiProvider';
import { signAccessToken } from '../utils/crypto';

interface StoredUsageEntry {
  id: string;
  userId: string;
  provider: string;
  feature: AIFeatureType;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  status: string;
  errorMessage: string | null;
  createdAt: Date;
}

describe('Multi-AI Provider Integration (Google Gemini, Groq API, OpenRouter API)', () => {
  const app = createApp();
  const deviceToken = 'dev-multi-ai-test-workspace-0001';
  const originalAiEnv = {
    geminiApiKey: env.ai.geminiApiKey,
    groqApiKey: env.ai.groqApiKey,
    openrouterApiKey: env.ai.openrouterApiKey,
    defaultProvider: env.ai.defaultProvider,
    allowPaidModels: env.ai.allowPaidModels,
    dailyBudgetUsd: env.ai.dailyBudgetUsd,
    monthlyBudgetUsd: env.ai.monthlyBudgetUsd,
  };

  let prefStore = new Map<string, { activeAiProvider: string; activeAiModel: string | null }>();
  let usageStore: StoredUsageEntry[] = [];
  let savedMessages: Array<{ role: string; content: string; modelUsed: string | null }> = [];
  let persistedSystemConfig: Record<string, unknown> | null = null;
  let adminAuditLogs: Array<Record<string, unknown>> = [];

  function makeUser(
    userId: string,
    roleCode: RoleCode = RoleCode.STUDENT,
  ): UserWithRelations {
    const now = new Date();
    const pref = prefStore.get(userId) ?? {
      activeAiProvider: 'gemini',
      activeAiModel: null,
    };
    return {
      id: userId,
      email: roleCode === RoleCode.ADMIN ? 'admin@vidyavigyan.in' : 'student@vidyavigyan.in',
      countryCode: '+91',
      mobileNumber: '+919999900001',
      passwordHash: null,
      roleId: `role_${roleCode.toLowerCase()}`,
      status: AccountStatus.ACTIVE,
      acceptedTermsAt: now,
      emailVerifiedAt: now,
      mobileVerifiedAt: now,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      role: {
        id: `role_${roleCode.toLowerCase()}`,
        code: roleCode,
        name: roleCode,
        description: null,
        permissionsJson: null,
        createdAt: now,
        updatedAt: now,
      },
      profile: {
        id: `prof_${userId}`,
        userId,
        fullName: roleCode === RoleCode.ADMIN ? 'Platform Admin' : 'Guest Learner',
        avatarUrl: null,
        preferredLanguage: 'English',
        academicLevel: 'Undergraduate',
        institutionName: null,
        learnerCategory: LearnerCategory.COMPETITIVE,
        targetExamId: null,
        targetExam: null,
        timezone: 'Asia/Kolkata',
        dailyStudyGoalMinutes: 90,
        onboardingCompleted: true,
        createdAt: now,
        updatedAt: now,
      },
      settings: {
        id: `set_${userId}`,
        userId,
        reducedMotion: false,
        themePreference: 'royal_navy',
        activeAiProvider: pref.activeAiProvider,
        activeAiModel: pref.activeAiModel,
        emailNotifications: false,
        pushNotifications: false,
        studyReminders: true,
        quietHoursStart: null,
        quietHoursEnd: null,
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    resetRuntimeAISettingsForTests();
    resetBudgetCacheForTests();
    clearCentralAICache();
    prefStore = new Map();
    usageStore = [];
    savedMessages = [];
    persistedSystemConfig = null;
    adminAuditLogs = [];

    env.ai.geminiApiKey = 'AIza-test-secret-do-not-expose';
    env.ai.groqApiKey = 'gsk_test-secret-do-not-expose';
    env.ai.openrouterApiKey = 'sk-or-v1-test-secret-do-not-expose';
    env.ai.defaultProvider = 'gemini';
    env.ai.allowPaidModels = false;
    env.ai.dailyBudgetUsd = 2.0;
    env.ai.monthlyBudgetUsd = 25.0;

    vi.spyOn(authRepository, 'ensureDeviceWorkspaceUser').mockImplementation(
      async (workspaceUserId) => makeUser(workspaceUserId, RoleCode.STUDENT),
    );

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (userId) => {
      if (userId === 'admin_test_001') {
        return makeUser(userId, RoleCode.ADMIN);
      }
      if (userId === 'student_test_001') {
        return makeUser(userId, RoleCode.STUDENT);
      }
      return makeUser(userId, RoleCode.STUDENT);
    });

    vi.spyOn(aiRepository, 'getProviderPreference').mockImplementation(async (userId) => {
      const saved = prefStore.get(userId);
      return {
        activeAiProvider: (saved?.activeAiProvider as 'gemini' | 'groq' | 'openrouter') ?? 'gemini',
        activeAiModel: saved?.activeAiModel ?? null,
      };
    });

    vi.spyOn(aiRepository, 'updateProviderPreference').mockImplementation(
      async (userId, provider, model) => {
        prefStore.set(userId, { activeAiProvider: provider, activeAiModel: model ?? null });
        return {} as never;
      },
    );

    vi.spyOn(aiRepository, 'getSystemAiConfig').mockImplementation(async () => {
      return persistedSystemConfig as never;
    });

    vi.spyOn(aiRepository, 'upsertSystemAiConfig').mockImplementation(async (data) => {
      persistedSystemConfig = {
        id: 'global',
        defaultProvider: data.defaultProvider ?? 'gemini',
        allowPaidModels: data.allowPaidModels ?? false,
        dailyUserRequestLimit: data.dailyUserRequestLimit ?? 100,
        globalDailyRequestLimit: data.globalDailyRequestLimit ?? 2000,
        dailyBudgetUsd: data.dailyBudgetUsd ?? 2.0,
        monthlyBudgetUsd: data.monthlyBudgetUsd ?? 25.0,
        geminiEnabled: data.geminiEnabled ?? true,
        groqEnabled: data.groqEnabled ?? true,
        openrouterEnabled: data.openrouterEnabled ?? true,
        geminiDefaultModel: data.geminiDefaultModel ?? null,
        geminiReasoningModel: data.geminiReasoningModel ?? null,
        groqDefaultModel: data.groqDefaultModel ?? null,
        groqReasoningModel: data.groqReasoningModel ?? null,
        openrouterDefaultModel: data.openrouterDefaultModel ?? null,
        openrouterReasoningModel: data.openrouterReasoningModel ?? null,
        updatedByUserId: data.updatedByUserId ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return persistedSystemConfig as never;
    });

    vi.spyOn(engagementRepository, 'recordAdminActivity').mockImplementation(async (input) => {
      adminAuditLogs.push(input as unknown as Record<string, unknown>);
      return {} as never;
    });

    vi.spyOn(aiRepository, 'countDailyUsage').mockImplementation(async (userId) => {
      return usageStore.filter((row) => row.userId === userId).length;
    });

    vi.spyOn(aiRepository, 'logUsage').mockImplementation(async (input) => {
      usageStore.unshift({
        id: `log_${usageStore.length + 1}`,
        userId: input.userId,
        provider: input.provider ?? 'gemini',
        feature: input.feature,
        modelUsed: input.modelUsed,
        inputTokens: input.inputTokens ?? 0,
        outputTokens: input.outputTokens ?? 0,
        estimatedCostUsd: input.estimatedCostUsd ?? 0,
        latencyMs: input.latencyMs ?? 0,
        status: input.status,
        errorMessage: input.errorMessage ?? null,
        createdAt: new Date(),
      });
      return {} as never;
    });

    const summarize = (subset: StoredUsageEntry[]) => {
      const requestsMade = subset.length;
      const successfulRequests = subset.filter((r) => r.status === 'SUCCESS').length;
      const failedRequests = subset.filter((r) => r.status !== 'SUCCESS').length;
      const inputTokens = subset.reduce((s, r) => s + r.inputTokens, 0);
      const outputTokens = subset.reduce((s, r) => s + r.outputTokens, 0);
      const estimatedCostUsd = Number(
        subset.reduce((s, r) => s + r.estimatedCostUsd, 0).toFixed(6),
      );
      const latestSuccess = subset.find((r) => r.status === 'SUCCESS');
      return {
        requestsMade,
        successfulRequests,
        failedRequests,
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
        estimatedCostUsd,
        lastSuccessfulAt: latestSuccess ? latestSuccess.createdAt.toISOString() : null,
      };
    };

    vi.spyOn(aiRepository, 'getUsageAggregates').mockImplementation(async (userId) => {
      const rows = usageStore.filter((row) => row.userId === userId);
      return {
        daily: summarize(rows),
        monthly: summarize(rows),
        allTime: summarize(rows),
        byProvider: {
          gemini: summarize(rows.filter((r) => r.provider === 'gemini')),
          groq: summarize(rows.filter((r) => r.provider === 'groq')),
          openrouter: summarize(rows.filter((r) => r.provider === 'openrouter')),
        },
        neetTelemetry: {
          cacheHits: rows.filter((r) => r.provider === 'cache' && r.status === 'SUCCESS').length,
          geminiRequests: rows.filter((r) => r.provider === 'gemini').length,
          groqRequests: rows.filter((r) => r.provider === 'groq').length,
          openrouterRequests: rows.filter((r) => r.provider === 'openrouter').length,
          providerErrors: rows.filter((r) => r.status !== 'SUCCESS').length,
          totalApiErrors: rows.filter((r) => r.status !== 'SUCCESS').length,
          quotaExhaustedCount: rows.filter((r) => /429|quota|rate/i.test(r.errorMessage ?? '')).length,
        },
        recentLogs: rows.slice(0, 20).map((r) => ({
          id: r.id,
          provider: r.provider as 'gemini' | 'groq' | 'openrouter',
          feature: r.feature,
          modelUsed: r.modelUsed,
          inputTokens: r.inputTokens,
          outputTokens: r.outputTokens,
          estimatedCostUsd: r.estimatedCostUsd,
          latencyMs: r.latencyMs,
          status: r.status,
          errorMessage: r.errorMessage,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    });

    vi.spyOn(aiRepository, 'getGlobalUsageSummary').mockImplementation(async () => {
      const makeBucket = (pid: 'gemini' | 'groq' | 'openrouter') => {
        const subset = usageStore.filter((r) => r.provider === pid);
        const okRows = subset.filter((r) => r.status === 'SUCCESS');
        const errRow = subset.find((r) => r.status !== 'SUCCESS' && r.errorMessage);
        return {
          requestsToday: subset.length,
          requestsThisMonth: subset.length,
          inputTokensToday: okRows.reduce((s, r) => s + r.inputTokens, 0),
          outputTokensToday: okRows.reduce((s, r) => s + r.outputTokens, 0),
          estimatedSpendTodayUsd: Number(
            okRows.reduce((s, r) => s + r.estimatedCostUsd, 0).toFixed(6),
          ),
          estimatedSpendThisMonthUsd: Number(
            okRows.reduce((s, r) => s + r.estimatedCostUsd, 0).toFixed(6),
          ),
          lastSuccessfulAt: okRows[0]?.createdAt.toISOString() ?? null,
          lastErrorMessage: errRow?.errorMessage ?? null,
        };
      };

      const paidRows = usageStore.filter((r) => r.provider !== 'cache');
      return {
        globalRequestsToday: paidRows.length,
        cacheHitsToday: usageStore.filter((r) => r.provider === 'cache').length,
        globalSpendTodayUsd: Number(
          paidRows.reduce((s, r) => s + r.estimatedCostUsd, 0).toFixed(6),
        ),
        globalSpendThisMonthUsd: Number(
          paidRows.reduce((s, r) => s + r.estimatedCostUsd, 0).toFixed(6),
        ),
        byProvider: {
          gemini: makeBucket('gemini'),
          groq: makeBucket('groq'),
          openrouter: makeBucket('openrouter'),
        },
      };
    });
  });

  afterEach(() => {
    env.ai.geminiApiKey = originalAiEnv.geminiApiKey;
    env.ai.groqApiKey = originalAiEnv.groqApiKey;
    env.ai.openrouterApiKey = originalAiEnv.openrouterApiKey;
    env.ai.defaultProvider = originalAiEnv.defaultProvider;
    env.ai.allowPaidModels = originalAiEnv.allowPaidModels;
    env.ai.dailyBudgetUsd = originalAiEnv.dailyBudgetUsd;
    env.ai.monthlyBudgetUsd = originalAiEnv.monthlyBudgetUsd;
    resetRuntimeAISettingsForTests();
    resetBudgetCacheForTests();
    clearCentralAICache();
    vi.restoreAllMocks();
  });

  it('calls Groq API via https://api.groq.com/openai/v1 and captures real rate-limit headers only when returned', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          model: 'qwen/qwen3.8-27b',
          choices: [{ message: { content: 'Groq LPU OK' } }],
          usage: { prompt_tokens: 120, completion_tokens: 45 },
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'x-ratelimit-remaining-requests': '42',
            'x-ratelimit-limit-requests': '100',
            'x-ratelimit-remaining-tokens': '9800',
          },
        },
      ),
    );

    const out = await groqProvider.generateText({
      prompt: 'Ping Groq',
      model: 'qwen/qwen3.8-27b',
    });

    expect(out.providerUsed).toBe('groq');
    expect(out.modelUsed).toBe('qwen/qwen3.8-27b');
    expect(out.text).toBe('Groq LPU OK');
    expect(out.inputTokens).toBe(120);
    expect(out.outputTokens).toBe(45);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer gsk_test-secret-do-not-expose',
        }),
      }),
    );

    const health = getProviderRuntimeHealth('groq');
    expect(health.officialRemainingQuota).toEqual(
      expect.objectContaining({
        remainingRequests: 42,
        limitRequests: 100,
        remainingTokens: 9800,
      }),
    );
  });

  it('calls OpenRouter API with json_object mode and fetches real /api/v1/key quota snapshot', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: 'openrouter/free',
            choices: [{ message: { content: '{"title":"Newton Laws","score":100}' } }],
            usage: { prompt_tokens: 210, completion_tokens: 90 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              limit: null,
              limit_remaining: null,
              is_free_tier: true,
              free_model_daily_requests: { used: 3, limit: 50, remaining: 47 },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const out = await openRouterProvider.generateStructured<{ title: string; score: number }>({
      prompt: 'Return JSON summary',
      model: 'openrouter/free',
      schema: z.object({
        title: z.string(),
        score: z.number(),
      }),
    });

    expect(out.providerUsed).toBe('openrouter');
    expect(out.data).toEqual({ title: 'Newton Laws', score: 100 });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer sk-or-v1-test-secret-do-not-expose',
          'X-Title': 'UNIVERSAL AI LEARNING',
        }),
      }),
    );
    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(body.response_format).toEqual({ type: 'json_object' });

    const quota = await probeOpenRouterKeyQuota();
    expect(quota?.freeModelRemainingRequests).toBe(47);
    expect(quota?.limitRequests).toBe(50);
  });

  it('calls Google Gemini v1beta with x-goog-api-key header and returns null fake quota', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Gemini Ready OK' }] } }],
          usageMetadata: { promptTokenCount: 55, candidatesTokenCount: 15 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const out = await geminiProvider.generateText({
      prompt: 'Ping Gemini',
      model: 'gemini-3.5-flash',
    });

    expect(out.providerUsed).toBe('gemini');
    expect(out.text).toBe('Gemini Ready OK');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-goog-api-key': 'AIza-test-secret-do-not-expose',
        }),
      }),
    );
    expect(getProviderRuntimeHealth('gemini').officialRemainingQuota).toBeNull();
  });

  it('rejects unconfigured providers cleanly with 503 AI_NOT_CONFIGURED and redacts secrets', async () => {
    env.ai.groqApiKey = '';

    const res = await request(app)
      .post('/api/v1/ai/test-provider')
      .set('X-Device-Id', deviceToken)
      .send({ provider: 'groq' });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_NOT_CONFIGURED');
    expect(JSON.stringify(res.body)).not.toContain('AIza-test-secret');
    expect(JSON.stringify(res.body)).not.toContain('gsk_test-secret');
    expect(JSON.stringify(res.body)).not.toContain('sk-or-v1-test-secret');

    const cleaned = sanitizeProviderErrorMessage(
      'Failed calling https://api?key=AIzaSySecretKey123456 with Bearer gsk_abcdefghijklmnop',
    );
    expect(cleaned).not.toContain('AIzaSySecretKey123456');
    expect(cleaned).not.toContain('gsk_abcdefghijklmnop');
  });

  it('switches between Gemini, Groq & OpenRouter, logs usage, and never exposes API keys', async () => {
    const prefRes = await request(app)
      .put('/api/v1/ai/preferences')
      .set('X-Device-Id', deviceToken)
      .send({ provider: 'groq', model: 'qwen/qwen3.8-27b' });

    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.activeProvider).toBe('groq');
    expect(prefRes.body.data.activeModel).toBe('qwen/qwen3.8-27b');

    const statusRes = await request(app)
      .get('/api/v1/ai/status')
      .set('X-Device-Id', deviceToken);

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.activeProvider).toBe('groq');
    expect(statusRes.body.data.providers.map((p: { id: string }) => p.id)).toEqual([
      'gemini',
      'groq',
      'openrouter',
    ]);
    expect(JSON.stringify(statusRes.body)).not.toContain('AIza-test-secret');
    expect(JSON.stringify(statusRes.body)).not.toContain('gsk_test-secret');
    expect(JSON.stringify(statusRes.body)).not.toContain('sk-or-v1-test-secret');

    vi.spyOn(aiRepository, 'createConversation').mockResolvedValue({
      id: 'conv_groq_1',
      userId: 'ignored',
      title: 'Newton Second Law',
      conversationKind: ConversationKind.TUTOR,
      resourceId: null,
      subjectId: null,
      examId: null,
      topicId: null,
      explanationLevel: ExplanationLevel.INTERMEDIATE,
      learningCategory: LearnerCategory.COMPETITIVE,
      explanationStyle: ExplanationStyle.SIMPLE,
      preferredLanguage: 'English',
      isSaved: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      messages: [],
    } as never);
    vi.spyOn(aiRepository, 'appendMessagesToConversation').mockImplementation(async (params) => {
      for (const msg of params.messages) {
        savedMessages.push({
          role: msg.role,
          content: msg.content,
          modelUsed: msg.modelUsed ?? null,
        });
      }
      return {
        id: params.conversationId,
        userId: params.userId,
        title: 'Newton Second Law',
        conversationKind: ConversationKind.TUTOR,
        resourceId: null,
        subjectId: null,
        examId: null,
        topicId: null,
        explanationLevel: ExplanationLevel.INTERMEDIATE,
        learningCategory: LearnerCategory.COMPETITIVE,
        explanationStyle: ExplanationStyle.SIMPLE,
        preferredLanguage: 'English',
        isSaved: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        messages: savedMessages.map((m, idx) => ({
          id: `msg_${idx + 1}`,
          conversationId: params.conversationId,
          userId: params.userId,
          role: m.role,
          content: m.content,
          citationsJson: [],
          modelUsed: m.modelUsed,
          isBookmarked: false,
          createdAt: new Date(),
        })),
      } as never;
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: 'qwen/qwen3.8-27b',
            choices: [{ message: { content: 'OK Groq' } }],
            usage: { prompt_tokens: 1000, completion_tokens: 500 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: 'openrouter/free',
            choices: [{ message: { content: 'OK OpenRouter' } }],
            usage: { prompt_tokens: 20, completion_tokens: 5 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { free_model_daily_requests: { used: 1, limit: 50, remaining: 49 } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const activeRoutingRes = await request(app)
      .post('/api/v1/ai/test-provider')
      .set('X-Device-Id', deviceToken)
      .send({});

    expect(activeRoutingRes.status).toBe(200);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body)).model).toBe(
      'qwen/qwen3.8-27b',
    );

    await request(app)
      .put('/api/v1/ai/preferences')
      .set('X-Device-Id', deviceToken)
      .send({ provider: 'openrouter', model: 'openrouter/free' });

    const testOrRes = await request(app)
      .post('/api/v1/ai/test-provider')
      .set('X-Device-Id', deviceToken)
      .send({ provider: 'openrouter', model: 'openrouter/free' });

    expect(testOrRes.status).toBe(200);
    expect(testOrRes.body.data.ok).toBe(true);
    expect(testOrRes.body.data.provider).toBe('openrouter');
    expect(testOrRes.body.data.modelUsed).toBe('openrouter/free');
    expect(fetchSpy.mock.calls[1]?.[0]).toBe('https://openrouter.ai/api/v1/chat/completions');

    const usageRes = await request(app)
      .get('/api/v1/ai/usage')
      .set('X-Device-Id', deviceToken);

    expect(usageRes.status).toBe(200);
    const dashboard = usageRes.body.data;
    expect(dashboard.activeProvider).toBe('openrouter');
    expect(dashboard.daily.requestsMade).toBe(2);
    expect(dashboard.daily.inputTokens).toBe(1020);
    expect(dashboard.daily.outputTokens).toBe(505);
    expect(dashboard.daily.totalTokens).toBe(1525);
    expect(dashboard.byProvider.groq.requestsMade).toBe(1);
    expect(dashboard.byProvider.openrouter.requestsMade).toBe(1);
    expect(dashboard.recentLogs).toHaveLength(2);
    expect(aiProvider.isConfigured()).toBe(true);
    expect(estimateTokenCostUsd('gemini', 'gemini-3.5-flash', 1_000_000, 1_000_000)).toBe(0);
    expect(estimateTokenCostUsd('openrouter', 'qwen/qwen3.8-max-0902', 1_000_000, 1_000_000)).toBe(8);
  });

  it('automatically fails over from Gemini 429 -> skips disabled Groq -> succeeds on OpenRouter free', async () => {
    syncRuntimeAISettings({ groqEnabled: false });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('openrouter.ai/api/v1/chat/completions')) {
        return new Response(
          JSON.stringify({
            model: 'openrouter/free',
            choices: [{ message: { content: 'Failover OpenRouter Answer' } }],
            usage: { prompt_tokens: 15, completion_tokens: 12 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected provider call (Groq should have been skipped!): ${url}`);
    });

    const out = await aiProvider.generateText({
      prompt: 'Solve conservation of momentum',
      providerOverride: 'gemini',
      model: 'gemini-3.5-flash',
    });

    expect(out.providerUsed).toBe('openrouter');
    expect(out.text).toBe('Failover OpenRouter Answer');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('strictly blocks paid models when allowPaidModels=false (403) and enforces zero-budget cap (402)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(
      aiProvider.generateText({
        prompt: 'Paid model attempt',
        providerOverride: 'openrouter',
        model: 'qwen/qwen3.8-max-0902',
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'PAID_MODEL_BLOCKED',
    });

    // Enable paid models, but set dailyBudgetUsd = 0 -> triggers PAID_MODEL_BUDGET_EXCEEDED
    syncRuntimeAISettings({ allowPaidModels: true, dailyBudgetUsd: 0, monthlyBudgetUsd: 10 });
    await expect(
      aiProvider.generateText({
        prompt: 'Budget exceeded attempt',
        providerOverride: 'gemini',
        model: 'gemini-3.1-pro-preview',
      }),
    ).rejects.toMatchObject({
      statusCode: 402,
      code: 'PAID_MODEL_BUDGET_EXCEEDED',
    });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('restricts /api/v1/admin/ai-settings to ADMIN/SUPER_ADMIN roles and supports update & live test', async () => {
    const studentToken = signAccessToken('student_test_001', UserRole.STUDENT).token;
    const adminToken = signAccessToken('admin_test_001', UserRole.ADMIN).token;

    const deniedRes = await request(app)
      .get('/api/v1/admin/ai-settings')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(deniedRes.status).toBe(403);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/key')) {
        return new Response(
          JSON.stringify({
            data: { free_model_daily_requests: { used: 2, limit: 50, remaining: 48 } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.groq.com/openai/v1/chat/completions')) {
        return new Response(
          JSON.stringify({
            model: 'openai/gpt-oss-120b',
            choices: [{ message: { content: 'OK' } }],
            usage: { prompt_tokens: 12, completion_tokens: 4 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const getRes = await request(app)
      .get('/api/v1/admin/ai-settings')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.providers.map((p: { id: string }) => p.id)).toEqual([
      'gemini',
      'groq',
      'openrouter',
    ]);
    expect(getRes.body.data.allowPaidModels).toBe(false);
    expect(JSON.stringify(getRes.body)).not.toContain('AIza-test-secret');
    expect(JSON.stringify(getRes.body)).not.toContain('gsk_test-secret');
    expect(JSON.stringify(getRes.body)).not.toContain('sk-or-v1-test-secret');

    const patchRes = await request(app)
      .patch('/api/v1/admin/ai-settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        defaultProvider: 'groq',
        dailyBudgetUsd: 5,
        providers: {
          groq: { enabled: true, defaultModel: 'openai/gpt-oss-120b' },
          openrouter: { enabled: false },
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.defaultProvider).toBe('groq');
    expect(patchRes.body.data.dailyBudgetUsd).toBe(5);
    expect(adminAuditLogs.length).toBeGreaterThanOrEqual(1);

    const testRes = await request(app)
      .post('/api/v1/admin/ai-settings/test-provider')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ provider: 'groq', model: 'openai/gpt-oss-120b' });
    expect(testRes.status).toBe(200);
    expect(testRes.body.data.testResult.ok).toBe(true);
    expect(testRes.body.data.testResult.provider).toBe('groq');
  });
});
