import crypto from 'node:crypto';
import {
  AIFeatureType,
  AIMessageRole,
  AIUsageStatus,
  ConversationKind,
  ExplanationLevel,
  ExplanationStyle,
  LearnerCategory,
} from '@prisma/client';
import {
  type AICitation,
  type AIConversationDTO,
  type AIProviderId,
  type ApiErrorCode,
  type NeetDoubtQuestionType,
  type NeetDoubtSourceKind,
  type NeetSubjectTag,
  type TutorFollowUpAction,
} from '@universal-ai-learning/shared';
import { logger } from '../../config/logger';
import { aiRepository, mapConversationDTO } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';
import {
  estimateTokenCostUsd,
  getProviderDefaultModel,
  getProviderReasoningModel,
} from './aiCatalog';
import {
  aiProvider,
  assertWithinDailyAIQuota,
  getActiveAIRequestContext,
  getActiveExecutionTarget,
  sanitizeProviderErrorMessage,
} from './aiProvider';
import {
  buildNeetTutorSystemInstruction,
  buildTutorPrompt,
} from './promptTemplates';
import { retrievalService } from './retrievalService';

export interface AskTutorParams {
  userId: string;
  conversationId?: string | null;
  question: string;
  resourceId?: string | null;
  subjectId?: string | null;
  examId?: string | null;
  topicId?: string | null;
  subjectTag?: NeetSubjectTag;
  questionTypeTag?: NeetDoubtQuestionType;
  explanationLevel: ExplanationLevel;
  learningCategory: LearnerCategory;
  explanationStyle: ExplanationStyle;
  followUpAction: TutorFollowUpAction;
  preferredLanguage: string;
  saveConversation?: boolean;
  regenerate?: boolean;
}

const inFlightDoubts = new Map<string, Promise<AIConversationDTO>>();

export function normalizeDoubtQuestion(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[?!.]+$/g, '')
    .trim();
}

export function computeDoubtCacheKey(params: {
  question: string;
  subjectTag: NeetSubjectTag;
  questionTypeTag: NeetDoubtQuestionType;
  preferredLanguage: string;
  resourceId?: string | null;
}): string {
  const normalized = normalizeDoubtQuestion(params.question);
  const payload = JSON.stringify({
    q: normalized,
    subjectTag: params.subjectTag,
    questionTypeTag: params.questionTypeTag,
    lang: params.preferredLanguage.trim().toLowerCase(),
    resourceId: params.resourceId ?? '',
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function isContextualFollowUp(question: string): boolean {
  const trimmed = question.trim().toLowerCase();
  if (trimmed.split(/\s+/).length <= 5) {
    return true;
  }
  return /^(explain|why|how|what about|repeat|again|step \d|in hindi|in english|simplify|give example|shortcut)/i.test(
    trimmed,
  );
}

export function analyzeAnswerConfidence(rawText: string): {
  cleanedText: string;
  isUncertain: boolean;
} {
  let text = rawText.trim();
  let isUncertain = false;

  if (/\[UNCERTAIN(?:_FLAG)?\]/i.test(text)) {
    isUncertain = true;
    text = text.replace(/\n?\[UNCERTAIN(?:_FLAG)?\]\s*/gi, '').trim();
  }

  if (
    /insufficient (?:data|information)|missing (?:data|options|value|image)|cannot determine unambiguously|ocr appears incomplete/i.test(
      text,
    )
  ) {
    isUncertain = true;
  }

  return { cleanedText: text, isUncertain };
}

function mapProviderToSourceKind(providerId: AIProviderId): NeetDoubtSourceKind {
  switch (providerId) {
    case 'gemini':
      return 'GEMINI';
    case 'groq':
      return 'GROQ';
    case 'openrouter':
      return 'OPENROUTER';
  }
}

function classifyProviderFailure(err: unknown): {
  statusCode: number;
  errorCode: ApiErrorCode;
  sanitizedLogMessage: string;
  friendlyStudentMessage: string;
} {
  const rawMessage = err instanceof Error ? err.message : 'Upstream AI failure';
  const detailsText =
    err instanceof AppError && Array.isArray(err.details)
      ? JSON.stringify(err.details)
      : '';
  const combined = `${rawMessage} ${detailsText}`;
  const cleanMsg = sanitizeProviderErrorMessage(rawMessage).slice(0, 450);

  if (
    err instanceof AppError &&
    (err.code === 'PAID_MODEL_BLOCKED' || err.code === 'PAID_MODEL_BUDGET_EXCEEDED')
  ) {
    return {
      statusCode: err.statusCode,
      errorCode: err.code,
      sanitizedLogMessage: cleanMsg,
      friendlyStudentMessage: err.message,
    };
  }

  const is429Quota =
    (err instanceof AppError && (err.statusCode === 429 || err.code === 'RATE_LIMITED')) ||
    /429|quota|rate.?limit|resource.?exhausted/i.test(combined);

  const isNotConfigured =
    err instanceof AppError && err.code === 'AI_NOT_CONFIGURED';

  const isDisabled =
    err instanceof AppError && err.code === 'AI_PROVIDER_DISABLED';

  if (is429Quota) {
    return {
      statusCode: 429,
      errorCode: 'RATE_LIMITED',
      sanitizedLogMessage: cleanMsg || 'Rate limit or daily quota reached across configured AI providers.',
      friendlyStudentMessage:
        'Configured AI providers (Gemini, Groq, OpenRouter) are currently rate-limited or quota-exhausted. Please wait a moment and click Retry.',
    };
  }

  if (isNotConfigured) {
    return {
      statusCode: 503,
      errorCode: 'AI_NOT_CONFIGURED',
      sanitizedLogMessage: cleanMsg || 'No AI provider API key is configured on backend',
      friendlyStudentMessage:
        'No AI provider API key is currently configured on the server. Ask an administrator to configure Gemini, Groq, or OpenRouter in AI Settings.',
    };
  }

  if (isDisabled) {
    return {
      statusCode: 503,
      errorCode: 'AI_PROVIDER_DISABLED',
      sanitizedLogMessage: cleanMsg,
      friendlyStudentMessage:
        'All configured AI providers are currently disabled by administrator settings. Contact an administrator or retry later.',
    };
  }

  return {
    statusCode: 503,
    errorCode: 'AI_TUTOR_UNAVAILABLE',
    sanitizedLogMessage: cleanMsg,
    friendlyStudentMessage:
      'Could not generate an answer from Gemini, Groq, or OpenRouter right now. Please click Retry in a moment.',
  };
}

function selectModelForDoubt(params: {
  providerId: AIProviderId;
  question: string;
  questionTypeTag: NeetDoubtQuestionType;
  followUpAction: TutorFollowUpAction;
  explicitModel?: string | null;
}): string {
  if (params.explicitModel) {
    return params.explicitModel;
  }
  if (
    params.followUpAction === 'MATH_STEPS' ||
    params.questionTypeTag === 'PHYSICS_NUMERICAL' ||
    params.question.length > 350
  ) {
    return getProviderReasoningModel(params.providerId);
  }
  return getProviderDefaultModel(params.providerId);
}

export class AITutorService {
  async askQuestion(params: AskTutorParams): Promise<AIConversationDTO> {
    const subjectTag: NeetSubjectTag = params.subjectTag ?? 'GENERAL';
    const questionTypeTag: NeetDoubtQuestionType = params.questionTypeTag ?? 'GENERAL';
    const normalizedQuestion = normalizeDoubtQuestion(params.question);
    const cacheKey = computeDoubtCacheKey({
      question: params.question,
      subjectTag,
      questionTypeTag,
      preferredLanguage: params.preferredLanguage,
      resourceId: params.resourceId,
    });

    const dedupKey = [
      params.userId,
      cacheKey,
      params.conversationId ?? 'new',
      params.followUpAction,
      params.regenerate ? 'regen' : 'std',
    ].join(':');

    const existingInFlight = inFlightDoubts.get(dedupKey);
    if (existingInFlight) {
      return existingInFlight;
    }

    const workPromise = this.executeDoubtResolution({
      ...params,
      subjectTag,
      questionTypeTag,
      normalizedQuestion,
      cacheKey,
    }).finally(() => {
      inFlightDoubts.delete(dedupKey);
    });

    inFlightDoubts.set(dedupKey, workPromise);
    return workPromise;
  }

  private async persistDoubtExchange(params: {
    userId: string;
    conversation: Awaited<ReturnType<typeof aiRepository.findConversationForUser>>;
    question: string;
    answerText: string;
    citations: AICitation[];
    modelUsed: string;
    sourceKind: NeetDoubtSourceKind;
    isUncertain: boolean;
    inputTokens: number;
    outputTokens: number;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    explanationLevel: ExplanationLevel;
    learningCategory: LearnerCategory;
    explanationStyle: ExplanationStyle;
    preferredLanguage: string;
    saveConversation?: boolean;
  }): Promise<AIConversationDTO> {
    const conversation =
      params.conversation ??
      (await aiRepository.createConversation({
        userId: params.userId,
        title: params.question.slice(0, 90),
        conversationKind: ConversationKind.TUTOR,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        explanationLevel: params.explanationLevel,
        learningCategory: params.learningCategory,
        explanationStyle: params.explanationStyle,
        preferredLanguage: params.preferredLanguage,
        isSaved: params.saveConversation ?? false,
      }));

    const updated = await aiRepository.appendMessagesToConversation({
      conversationId: conversation.id,
      userId: params.userId,
      messages: [
        { role: AIMessageRole.USER, content: params.question },
        {
          role: AIMessageRole.ASSISTANT,
          content: params.answerText,
          citations: params.citations,
          modelUsed: params.modelUsed,
          sourceKind: params.sourceKind,
          isUncertain: params.isUncertain,
          inputTokens: params.inputTokens,
          outputTokens: params.outputTokens,
        },
      ],
    });

    return mapConversationDTO(updated);
  }

  private async executeDoubtResolution(
    params: AskTutorParams & {
      subjectTag: NeetSubjectTag;
      questionTypeTag: NeetDoubtQuestionType;
      normalizedQuestion: string;
      cacheKey: string;
    },
  ): Promise<AIConversationDTO> {
    let conversation = params.conversationId
      ? await aiRepository.findConversationForUser(params.conversationId, params.userId)
      : null;

    if (params.conversationId && !conversation) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    }

    const history = (conversation?.messages ?? []).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const effectiveResourceId = params.resourceId ?? conversation?.resourceId ?? null;
    const retrieved = effectiveResourceId
      ? await retrievalService.retrieveRelevantChunks({
          userId: params.userId,
          query: params.question,
          resourceIds: [effectiveResourceId],
          topK: 5,
        })
      : null;
    const chunks = retrieved?.chunks ?? [];

    const retrievedCitations: AICitation[] = chunks.map((c) => ({
      resourceId: c.resourceId,
      resourceTitle: c.resourceTitle,
      pageNumber: c.pageNumber,
      snippet: c.contentText.slice(0, 200),
    }));

    // 1. PRIORITY 1: Cached answer for repeated NEET doubts
    const cacheEligible =
      !params.regenerate &&
      params.followUpAction === 'STANDARD' &&
      (history.length === 0 || !isContextualFollowUp(params.question));

    if (cacheEligible) {
      const startedCacheAt = Date.now();
      const cached = await aiRepository.findDoubtCacheByKey(params.cacheKey);
      if (cached && cached.responseContent.trim()) {
        await aiRepository.recordDoubtCacheHit(params.cacheKey).catch((err) => {
          logger.warn({ err }, 'Failed to increment doubt cache hit');
        });
        await aiRepository
          .logUsage({
            userId: params.userId,
            provider: 'cache',
            feature: AIFeatureType.TUTOR,
            modelUsed: `cache:${cached.modelUsed}`,
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs: Math.max(1, Date.now() - startedCacheAt),
            status: AIUsageStatus.SUCCESS,
          })
          .catch((err) => {
            logger.warn({ err }, 'Failed to log cache hit usage');
          });

        const cachedCitations = Array.isArray(cached.citationsJson)
          ? (cached.citationsJson as unknown as AICitation[])
          : retrievedCitations;

        return this.persistDoubtExchange({
          userId: params.userId,
          conversation,
          question: params.question,
          answerText: cached.responseContent,
          citations: cachedCitations.length > 0 ? cachedCitations : retrievedCitations,
          modelUsed: cached.modelUsed,
          sourceKind: 'CACHED',
          isUncertain: cached.isUncertain,
          inputTokens: 0,
          outputTokens: 0,
          resourceId: effectiveResourceId,
          subjectId: params.subjectId,
          examId: params.examId,
          topicId: params.topicId,
          explanationLevel: params.explanationLevel,
          learningCategory: params.learningCategory,
          explanationStyle: params.explanationStyle,
          preferredLanguage: params.preferredLanguage,
          saveConversation: params.saveConversation,
        });
      }
    }

    const systemInstruction = buildNeetTutorSystemInstruction({
      level: params.explanationLevel,
      category: params.learningCategory,
      style: params.explanationStyle,
      followUpAction: params.followUpAction,
      preferredLanguage: params.preferredLanguage,
      subjectTag: params.subjectTag,
      questionTypeTag: params.questionTypeTag,
    });

    const prompt = buildTutorPrompt({
      question: params.question,
      history,
      chunks,
    });

    // 2. PRIORITY 2 & 3: Configured primary AI provider with automatic failover across Gemini, Groq & OpenRouter
    const target = getActiveExecutionTarget();
    const selectedModel = selectModelForDoubt({
      providerId: target.providerId,
      question: params.question,
      questionTypeTag: params.questionTypeTag,
      followUpAction: params.followUpAction,
      explicitModel: getActiveAIRequestContext()?.model,
    });
    const startedAt = Date.now();
    try {
      await assertWithinDailyAIQuota(params.userId);
      const out = await aiProvider.generateText({
        model: selectedModel,
        systemInstruction,
        prompt,
        temperature: 0.3,
      });

      const actualProvider: AIProviderId = out.providerUsed ?? target.providerId;
      const estimatedCostUsd = estimateTokenCostUsd(
        actualProvider,
        out.modelUsed,
        out.inputTokens,
        out.outputTokens,
      );

      await aiRepository
        .logUsage({
          userId: params.userId,
          provider: actualProvider,
          feature: AIFeatureType.TUTOR,
          modelUsed: out.modelUsed,
          inputTokens: out.inputTokens,
          outputTokens: out.outputTokens,
          estimatedCostUsd,
          latencyMs: out.latencyMs,
          status: AIUsageStatus.SUCCESS,
        })
        .catch((err) => {
          logger.warn({ err, provider: actualProvider }, 'Failed to log AI tutor usage');
        });

      const { cleanedText, isUncertain } = analyzeAnswerConfidence(out.text);
      const sourceKind = mapProviderToSourceKind(actualProvider);

      if (params.followUpAction === 'STANDARD' && !isUncertain) {
        await aiRepository
          .upsertDoubtCache({
            cacheKey: params.cacheKey,
            normalizedQuestion: params.normalizedQuestion,
            questionPreview: params.question,
            subjectTag: params.subjectTag,
            questionTypeTag: params.questionTypeTag,
            preferredLanguage: params.preferredLanguage,
            answerMarkdown: cleanedText,
            citations: retrievedCitations,
            providerSource: sourceKind,
            modelUsed: out.modelUsed,
            isUncertain,
          })
          .catch((err) => {
            logger.warn({ err }, 'Failed to store NEET doubt cache');
          });
      }

      return this.persistDoubtExchange({
        userId: params.userId,
        conversation,
        question: params.question,
        answerText: cleanedText,
        citations: retrievedCitations,
        modelUsed: out.modelUsed,
        sourceKind,
        isUncertain,
        inputTokens: out.inputTokens,
        outputTokens: out.outputTokens,
        resourceId: effectiveResourceId,
        subjectId: params.subjectId,
        examId: params.examId,
        topicId: params.topicId,
        explanationLevel: params.explanationLevel,
        learningCategory: params.learningCategory,
        explanationStyle: params.explanationStyle,
        preferredLanguage: params.preferredLanguage,
        saveConversation: params.saveConversation,
      });
    } catch (err) {
      const failure = classifyProviderFailure(err);
      await aiRepository
        .logUsage({
          userId: params.userId,
          provider: target.providerId,
          feature: AIFeatureType.TUTOR,
          modelUsed: selectedModel,
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostUsd: 0,
          latencyMs: Math.max(1, Date.now() - startedAt),
          status:
            err instanceof AppError && err.code === 'AI_NOT_CONFIGURED'
              ? AIUsageStatus.UNCONFIGURED
              : AIUsageStatus.ERROR,
          errorMessage: failure.sanitizedLogMessage,
        })
        .catch((logErr) => {
          logger.warn({ err: logErr }, 'Failed to log AI tutor error usage');
        });

      // 4. Never pretend an answer was generated if all providers failed
      throw new AppError(
        failure.statusCode,
        failure.errorCode,
        failure.friendlyStudentMessage,
        [{ issue: failure.errorCode }],
      );
    }
  }

  async listConversations(params: {
    userId: string;
    kind?: ConversationKind;
    search?: string;
    savedOnly?: boolean;
    page: number;
    limit: number;
  }) {
    const { items, total } = await aiRepository.listConversationsForUser(params);
    return {
      items: items.map(mapConversationDTO),
      meta: buildPaginationMeta(params.page, params.limit, total),
    };
  }

  async getConversation(userId: string, conversationId: string): Promise<AIConversationDTO> {
    const row = await aiRepository.findConversationForUser(conversationId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    }
    return mapConversationDTO(row);
  }

  async toggleSavedConversation(
    userId: string,
    conversationId: string,
    isSaved: boolean,
  ): Promise<AIConversationDTO> {
    const row = await aiRepository.setConversationSaved(conversationId, userId, isSaved);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    }
    return mapConversationDTO(row);
  }

  async toggleBookmarkMessage(userId: string, messageId: string, isBookmarked: boolean) {
    const updated = await aiRepository.setMessageBookmarked(messageId, userId, isBookmarked);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Message not found');
    }
    return updated;
  }

  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    const deleted = await aiRepository.deleteConversation(conversationId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Conversation not found');
    }
  }
}

export const aiTutorService = new AITutorService();
