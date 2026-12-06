import {
  AccountStatus,
  AIFeatureType,
  AIMessageRole,
  AIUsageStatus,
  ConversationKind,
  ExplanationLevel,
  ExplanationStyle,
  LearnerCategory,
  RoleCode,
} from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { aiRepository } from '../repositories/ai.repository';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { resetRuntimeAISettingsForTests } from '../services/ai/aiCatalog';
import { aiProvider, clearCentralAICache } from '../services/ai/aiProvider';
import { buildTutorPrompt } from '../services/ai/promptTemplates';

interface InMemoryMessage {
  id: string;
  conversationId: string;
  userId: string;
  role: AIMessageRole;
  content: string;
  citationsJson: unknown[];
  modelUsed: string | null;
  sourceKind: string | null;
  isUncertain: boolean;
  isBookmarked: boolean;
  inputTokens: number;
  outputTokens: number;
  createdAt: Date;
}

interface InMemoryConversation {
  id: string;
  userId: string;
  title: string;
  conversationKind: ConversationKind;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  explanationLevel: ExplanationLevel;
  learningCategory: LearnerCategory;
  explanationStyle: ExplanationStyle;
  preferredLanguage: string;
  isSaved: boolean;
  createdAt: Date;
  updatedAt: Date;
  messages: InMemoryMessage[];
}

interface InMemoryCacheRow {
  id: string;
  cacheKey: string;
  normalizedQuestion: string;
  subjectTag: string | null;
  questionTypeTag: string | null;
  language: string;
  responseContent: string;
  citationsJson: unknown[];
  sourceProvider: string;
  modelUsed: string;
  isUncertain: boolean;
  hitCount: number;
  lastHitAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

describe('Quota-Resilient NEET AI Doubt Tutor Pipeline (Cache + Gemini + Groq + OpenRouter)', () => {
  const app = createApp();
  const deviceToken = 'dev-neet-tutor-test-workspace-0001';
  const originalEnv = {
    geminiApiKey: env.ai.geminiApiKey,
    groqApiKey: env.ai.groqApiKey,
    openrouterApiKey: env.ai.openrouterApiKey,
  };

  let usageRows: Array<{
    id: string;
    userId: string;
    provider: string;
    feature: AIFeatureType;
    modelUsed: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
    latencyMs: number;
    status: AIUsageStatus;
    errorMessage: string | null;
    createdAt: Date;
  }> = [];
  let convStore = new Map<string, InMemoryConversation>();
  let cacheStore = new Map<string, InMemoryCacheRow>();

  function makeUser(userId: string): UserWithRelations {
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
        fullName: 'Ananya NEET Aspirant',
        avatarUrl: null,
        preferredLanguage: 'English',
        academicLevel: 'Class 12',
        institutionName: null,
        learnerCategory: LearnerCategory.COMPETITIVE,
        targetExamId: null,
        targetExam: null,
        timezone: 'Asia/Kolkata',
        dailyStudyGoalMinutes: 180,
        onboardingCompleted: true,
        createdAt: now,
        updatedAt: now,
      },
      settings: {
        id: `set_${userId}`,
        userId,
        reducedMotion: false,
        themePreference: 'royal_navy',
        activeAiProvider: 'gemini',
        activeAiModel: null,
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
    clearCentralAICache();
    usageRows = [];
    convStore = new Map();
    cacheStore = new Map();
    env.ai.geminiApiKey = 'AIza-neet-tutor-secret-test-key';
    env.ai.groqApiKey = 'gsk_neet-tutor-secret-test-key';
    env.ai.openrouterApiKey = 'sk-or-v1-neet-tutor-secret-test-key';

    vi.spyOn(authRepository, 'ensureDeviceWorkspaceUser').mockImplementation(async (uid) =>
      makeUser(uid),
    );

    vi.spyOn(aiRepository, 'getProviderPreference').mockResolvedValue({
      activeAiProvider: 'gemini',
      activeAiModel: null,
    });

    vi.spyOn(aiRepository, 'countDailyUsage').mockResolvedValue(0);

    vi.spyOn(aiRepository, 'logUsage').mockImplementation(async (input) => {
      const row = {
        id: `usage_${usageRows.length + 1}`,
        userId: input.userId,
        provider: input.provider ?? 'gemini',
        feature: input.feature,
        modelUsed: input.modelUsed,
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
        estimatedCostUsd: input.estimatedCostUsd ?? 0,
        latencyMs: input.latencyMs,
        status: input.status,
        errorMessage: input.errorMessage ?? null,
        createdAt: new Date(),
      };
      usageRows.unshift(row);
      return row as never;
    });

    vi.spyOn(prisma.aIUsageLog, 'findMany').mockImplementation(async () => usageRows as never);

    vi.spyOn(aiRepository, 'createConversation').mockImplementation(async (input) => {
      const now = new Date();
      const conv: InMemoryConversation = {
        id: `conv_${convStore.size + 1}`,
        userId: input.userId,
        title: input.title,
        conversationKind: input.conversationKind,
        resourceId: input.resourceId ?? null,
        subjectId: input.subjectId ?? null,
        examId: input.examId ?? null,
        topicId: input.topicId ?? null,
        explanationLevel: input.explanationLevel,
        learningCategory: input.learningCategory,
        explanationStyle: input.explanationStyle,
        preferredLanguage: input.preferredLanguage,
        isSaved: input.isSaved ?? false,
        createdAt: now,
        updatedAt: now,
        messages: [],
      };
      convStore.set(conv.id, conv);
      return conv as never;
    });

    vi.spyOn(aiRepository, 'findConversationForUser').mockImplementation(async (cid, uid) => {
      const found = convStore.get(cid);
      if (!found || found.userId !== uid) return null;
      return found as never;
    });

    vi.spyOn(aiRepository, 'appendMessagesToConversation').mockImplementation(async (input) => {
      const found = convStore.get(input.conversationId);
      if (!found) {
        throw new Error('Conversation missing in test store');
      }
      for (const m of input.messages) {
        found.messages.push({
          id: `msg_${found.messages.length + 1}`,
          conversationId: found.id,
          userId: input.userId,
          role: m.role,
          content: m.content,
          citationsJson: m.citations ?? [],
          modelUsed: m.modelUsed ?? null,
          sourceKind: m.sourceKind ?? null,
          isUncertain: m.isUncertain ?? false,
          isBookmarked: false,
          inputTokens: m.inputTokens ?? 0,
          outputTokens: m.outputTokens ?? 0,
          createdAt: new Date(),
        });
      }
      found.updatedAt = new Date();
      return found as never;
    });

    vi.spyOn(aiRepository, 'findDoubtCacheByKey').mockImplementation(async (key) => {
      return (cacheStore.get(key) ?? null) as never;
    });

    vi.spyOn(aiRepository, 'recordDoubtCacheHit').mockImplementation(async (key) => {
      const row = cacheStore.get(key);
      if (!row) throw new Error('Missing cache row');
      row.hitCount += 1;
      row.lastHitAt = new Date();
      return row as never;
    });

    vi.spyOn(aiRepository, 'upsertDoubtCache').mockImplementation(async (input) => {
      const now = new Date();
      const existing = cacheStore.get(input.cacheKey);
      const row: InMemoryCacheRow = {
        id: existing?.id ?? `cache_${cacheStore.size + 1}`,
        cacheKey: input.cacheKey,
        normalizedQuestion: input.normalizedQuestion,
        subjectTag: String(input.subjectTag),
        questionTypeTag: String(input.questionTypeTag),
        language: input.preferredLanguage,
        responseContent: input.answerMarkdown,
        citationsJson: input.citations ?? [],
        sourceProvider: input.providerSource.toLowerCase(),
        modelUsed: input.modelUsed,
        isUncertain: input.isUncertain ?? false,
        hitCount: existing?.hitCount ?? 0,
        lastHitAt: existing?.lastHitAt ?? now,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      cacheStore.set(input.cacheKey, row);
      return row as never;
    });
  });

  afterEach(() => {
    env.ai.geminiApiKey = originalEnv.geminiApiKey;
    env.ai.groqApiKey = originalEnv.groqApiKey;
    env.ai.openrouterApiKey = originalEnv.openrouterApiKey;
    resetRuntimeAISettingsForTests();
    clearCentralAICache();
    vi.unstubAllGlobals();
  });

  it('serves new doubt via Gemini first, then hits Normalized Cache on repeat without calling upstream AI', async () => {
    const geminiSpy = vi
      .spyOn(aiProvider, 'generateText')
      .mockResolvedValueOnce({
        text: '### Correct Answer\n$F = ma$\n\n### Step-by-Step Solution\nForce equals mass times acceleration.',
        providerUsed: 'gemini',
        modelUsed: 'gemini-3.5-flash',
        inputTokens: 42,
        outputTokens: 64,
        latencyMs: 120,
      });

    const firstRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({
        question: "What is Newton's second law?",
        subjectTag: 'PHYSICS',
        questionTypeTag: 'GENERAL',
      });

    expect(firstRes.status).toBe(201);
    expect(geminiSpy).toHaveBeenCalledTimes(1);
    const firstMsg = firstRes.body.data.conversation.messages[1];
    expect(firstMsg.sourceKind).toBe('GEMINI');

    // Repeated question with different case/whitespace -> served strictly from cache
    const secondRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({
        question: "   what is newton's   second law   ",
        subjectTag: 'PHYSICS',
        questionTypeTag: 'GENERAL',
      });

    expect(secondRes.status).toBe(201);
    expect(geminiSpy).toHaveBeenCalledTimes(1);
    const secondMsg = secondRes.body.data.conversation.messages[1];
    expect(secondMsg.sourceKind).toBe('CACHED');

    const usageRes = await request(app)
      .get('/api/v1/ai/usage')
      .set('x-device-id', deviceToken);
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data.neetTelemetry.geminiRequests).toBe(1);
    expect(usageRes.body.data.neetTelemetry.cacheHits).toBe(1);
  });

  it('automatically fails over Gemini (429) -> Groq on quota exhaustion', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            error: {
              code: 429,
              message: 'Quota exceeded for quota metric and limit.',
              status: 'RESOURCE_EXHAUSTED',
            },
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.groq.com/openai/v1/chat/completions')) {
        return new Response(
          JSON.stringify({
            model: 'qwen/qwen3.8-27b',
            choices: [
              {
                message: {
                  content:
                    '### Correct Answer\nOption (B) $\\text{sp}^2$ hybridized.\n\n### Step-by-Step Solution\nA carbocation has 3 sigma bonds and zero lone pairs.',
                },
              },
            ],
            usage: { prompt_tokens: 88, completion_tokens: 112 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch URL in test: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({
        question: 'What is the hybridization of carbon in a classical carbocation?',
        subjectTag: 'CHEMISTRY_ORGANIC',
        questionTypeTag: 'ORGANIC_MECHANISM',
      });

    expect(res.status).toBe(201);
    const assistantMsg = res.body.data.conversation.messages[1];
    expect(assistantMsg.sourceKind).toBe('GROQ');
    expect(assistantMsg.modelUsed).toBe('qwen/qwen3.8-27b');

    const geminiCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('generativelanguage.googleapis.com'),
    );
    expect(geminiCalls.length).toBe(1);

    const usageRes = await request(app)
      .get('/api/v1/ai/usage')
      .set('x-device-id', deviceToken);
    expect(usageRes.body.data.neetTelemetry.groqRequests).toBe(1);
  });

  it('fails over across all 3 providers (Gemini 429 -> Groq 503 -> OpenRouter OK) and returns clear 429 error when all fail', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({ error: { message: 'Resource exhausted for AIza-secret-123' } }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('api.groq.com')) {
        return new Response(JSON.stringify({ error: { message: 'Over capacity' } }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('openrouter.ai/api/v1/chat/completions')) {
        return new Response(
          JSON.stringify({
            model: 'openrouter/free',
            choices: [
              {
                message: {
                  content:
                    '### Correct Answer\nRuBisCO catalyzes carboxylation in the Calvin cycle.',
                },
              },
            ],
            usage: { prompt_tokens: 40, completion_tokens: 35 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const okRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({
        question: 'State the role of RuBisCO in the Calvin cycle.',
        subjectTag: 'BIOLOGY_BOTANY',
        questionTypeTag: 'BIOLOGY_NCERT',
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.conversation.messages[1].sourceKind).toBe('OPENROUTER');

    // Now simulate ALL 3 providers returning 429 quota exhaustion -> never pretend answer was generated
    const allFailMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({ error: { message: '429 rate limit exceeded for key AIza-neet-tutor-secret-test-key' } }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', allFailMock);

    const failRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({
        question: 'Explain oxidative phosphorylation ATP yield.',
        subjectTag: 'BIOLOGY_BOTANY',
      });

    expect(failRes.status).toBe(429);
    expect(failRes.body.error.code).toBe('RATE_LIMITED');
    expect(failRes.body.error.message).toMatch(/retry/i);
    expect(JSON.stringify(failRes.body)).not.toContain('AIza-');
    expect(JSON.stringify(failRes.body)).not.toContain('gsk_');
  });

  it('bypasses cache on regenerate=true and flags [UNCERTAIN] answers cleanly', async () => {
    const geminiSpy = vi
      .spyOn(aiProvider, 'generateText')
      .mockResolvedValueOnce({
        text: 'Initial answer for dipole moment.',
        providerUsed: 'gemini',
        modelUsed: 'gemini-3.5-flash',
        inputTokens: 20,
        outputTokens: 30,
        latencyMs: 90,
      })
      .mockResolvedValueOnce({
        text: '### Verification Note\nOCR image values are blurry.\n[UNCERTAIN]',
        providerUsed: 'gemini',
        modelUsed: 'gemini-3.5-flash',
        inputTokens: 25,
        outputTokens: 35,
        latencyMs: 110,
      });

    await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({ question: 'Find dipole moment of H2O.' });

    const regenRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({ question: 'Find dipole moment of H2O.', regenerate: true });

    expect(regenRes.status).toBe(201);
    expect(geminiSpy).toHaveBeenCalledTimes(2);
    const regenMsg = regenRes.body.data.conversation.messages[1];
    expect(regenMsg.isUncertain).toBe(true);
    expect(regenMsg.content).not.toContain('[UNCERTAIN]');
  });

  it('deduplicates concurrent identical requests and limits history context to 4 turns', async () => {
    let resolveGemini!: (value: {
      text: string;
      providerUsed: 'gemini';
      modelUsed: string;
      inputTokens: number;
      outputTokens: number;
      latencyMs: number;
    }) => void;

    const pendingPromise = new Promise<{
      text: string;
      providerUsed: 'gemini';
      modelUsed: string;
      inputTokens: number;
      outputTokens: number;
      latencyMs: number;
    }>((res) => {
      resolveGemini = res;
    });

    const geminiSpy = vi
      .spyOn(aiProvider, 'generateText')
      .mockReturnValue(pendingPromise);

    const reqA = request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({ question: 'Calculate pH of 10^-8 M HCl solution.' });

    const reqB = request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('x-device-id', deviceToken)
      .send({ question: 'Calculate pH of 10^-8 M HCl solution.' });

    setTimeout(() => {
      resolveGemini({
        text: '### Correct Answer\npH is approximately 6.98 (between 6 and 7).',
        providerUsed: 'gemini',
        modelUsed: 'gemini-3.5-flash',
        inputTokens: 30,
        outputTokens: 40,
        latencyMs: 100,
      });
    }, 35);

    const [resA, resB] = await Promise.all([reqA, reqB]);
    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
    expect(geminiSpy).toHaveBeenCalledTimes(1);

    const trimmedPrompt = buildTutorPrompt({
      question: 'Current doubt',
      chunks: [],
      history: [
        { role: 'USER', content: 'Turn 1 hidden' },
        { role: 'ASSISTANT', content: 'Turn 2 hidden' },
        { role: 'USER', content: 'Turn 3 kept' },
        { role: 'ASSISTANT', content: 'Turn 4 kept' },
        { role: 'USER', content: 'Turn 5 kept' },
        { role: 'ASSISTANT', content: 'Turn 6 kept' },
      ],
    });
    expect(trimmedPrompt).not.toContain('Turn 1 hidden');
    expect(trimmedPrompt).not.toContain('Turn 2 hidden');
    expect(trimmedPrompt).toContain('Turn 6 kept');
  });
});
