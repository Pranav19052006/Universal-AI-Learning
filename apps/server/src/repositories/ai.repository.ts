import {
  AIFeatureType,
  AIMessageRole,
  AIQuizQuestionType,
  AIUsageStatus,
  ConversationKind,
  DifficultyLevel,
  ExplanationLevel,
  ExplanationStyle,
  FlashcardMasteryStatus,
  LearnerCategory,
  NoteOutputFormat,
  Prisma,
  RevisionItemStatus,
  RevisionItemType,
} from '@prisma/client';
import type {
  AICitation,
  AIConversationDTO,
  AIMessageDTO,
  AIProviderId,
  AIUsageLogEntryDTO,
  AIUsageSummaryStats,
  FlashcardDTO,
  FlashcardDeckDTO,
  GeneratedNoteDTO,
  GeneratedQuestionDTO,
  GeneratedQuizDTO,
  MindMapDTO,
  MindMapNode,
  NeetDoubtQuestionType,
  NeetDoubtSourceKind,
  NeetSubjectTag,
  NeetUsageTelemetryDTO,
  NoteSection,
  RevisionItemDTO,
} from '@universal-ai-learning/shared';
import { prisma } from '../config/database';

function parseJsonArray<T>(val: Prisma.JsonValue | null | undefined): T[] {
  return Array.isArray(val) ? (val as unknown as T[]) : [];
}

function parseMindMapRoot(val: Prisma.JsonValue): MindMapNode {
  return val as unknown as MindMapNode;
}

export function mapMessageDTO(row: {
  id: string;
  role: AIMessageRole;
  content: string;
  citationsJson: Prisma.JsonValue | null;
  modelUsed: string | null;
  sourceKind?: string | null;
  isUncertain?: boolean;
  isBookmarked: boolean;
  createdAt: Date;
}): AIMessageDTO {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    citations: parseJsonArray<AICitation>(row.citationsJson),
    modelUsed: row.modelUsed,
    sourceKind: (row.sourceKind as NeetDoubtSourceKind | null) ?? null,
    isUncertain: Boolean(row.isUncertain),
    isBookmarked: row.isBookmarked,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapConversationDTO(row: {
  id: string;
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
  messages?: Array<{
    id: string;
    role: AIMessageRole;
    content: string;
    citationsJson: Prisma.JsonValue | null;
    modelUsed: string | null;
    sourceKind?: string | null;
    isUncertain?: boolean;
    isBookmarked: boolean;
    createdAt: Date;
  }>;
}): AIConversationDTO {
  return {
    id: row.id,
    title: row.title,
    conversationKind: row.conversationKind,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    examId: row.examId,
    topicId: row.topicId,
    explanationLevel: row.explanationLevel,
    learningCategory: row.learningCategory,
    explanationStyle: row.explanationStyle,
    preferredLanguage: row.preferredLanguage,
    isSaved: row.isSaved,
    messages: row.messages ? row.messages.map(mapMessageDTO) : undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapNoteDTO(row: {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  noteFormat: NoteOutputFormat;
  sourceScope: string | null;
  contentMarkdown: string;
  sectionsJson: Prisma.JsonValue | null;
  modelUsed: string | null;
  createdAt: Date;
  updatedAt: Date;
}): GeneratedNoteDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    examId: row.examId,
    topicId: row.topicId,
    title: row.title,
    noteFormat: row.noteFormat,
    sourceScope: row.sourceScope,
    contentMarkdown: row.contentMarkdown,
    sections: parseJsonArray<NoteSection>(row.sectionsJson),
    modelUsed: row.modelUsed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapMindMapDTO(row: {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  rootNodeJson: Prisma.JsonValue;
  modelUsed: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MindMapDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    examId: row.examId,
    topicId: row.topicId,
    title: row.title,
    rootNode: parseMindMapRoot(row.rootNodeJson),
    modelUsed: row.modelUsed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapFlashcardDTO(row: {
  id: string;
  deckId: string;
  frontQuestion: string;
  backAnswer: string;
  topicName: string | null;
  subjectName: string | null;
  difficulty: DifficultyLevel;
  explanation: string | null;
  sourceReference: string | null;
  masteryStatus: FlashcardMasteryStatus;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: Date | null;
}): FlashcardDTO {
  return {
    id: row.id,
    deckId: row.deckId,
    frontQuestion: row.frontQuestion,
    backAnswer: row.backAnswer,
    topicName: row.topicName,
    subjectName: row.subjectName,
    difficulty: row.difficulty,
    explanation: row.explanation,
    sourceReference: row.sourceReference,
    masteryStatus: row.masteryStatus,
    easeFactor: row.easeFactor,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    nextReviewAt: row.nextReviewAt ? row.nextReviewAt.toISOString() : null,
  };
}

export function mapFlashcardDeckDTO(row: {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  description: string | null;
  difficulty: DifficultyLevel;
  cardCount: number;
  createdAt: Date;
  updatedAt: Date;
  cards?: Parameters<typeof mapFlashcardDTO>[0][];
}): FlashcardDeckDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    examId: row.examId,
    topicId: row.topicId,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    cardCount: row.cardCount,
    cards: row.cards ? row.cards.map(mapFlashcardDTO) : undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapGeneratedQuestionDTO(row: {
  id: string;
  questionType: AIQuizQuestionType;
  difficulty: DifficultyLevel;
  stem: string;
  optionsJson: Prisma.JsonValue | null;
  correctAnswer: string;
  explanation: string;
  sourceReference: string | null;
  userAnswer: string | null;
  isCorrect: boolean | null;
}): GeneratedQuestionDTO {
  return {
    id: row.id,
    questionType: row.questionType,
    difficulty: row.difficulty,
    stem: row.stem,
    options: row.optionsJson
      ? parseJsonArray<{ key: string; text: string }>(row.optionsJson)
      : null,
    correctAnswer: row.correctAnswer,
    explanation: row.explanation,
    sourceReference: row.sourceReference,
    isAiGenerated: true,
    userAnswer: row.userAnswer,
    isCorrect: row.isCorrect,
  };
}

export function mapGeneratedQuizDTO(row: {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  subjectName?: string | null;
  chapterTitle?: string | null;
  questionType: AIQuizQuestionType;
  difficulty: DifficultyLevel;
  questionCount: number;
  timeLimitMinutes?: number;
  positiveMarks?: Prisma.Decimal | number;
  negativeMarks?: Prisma.Decimal | number;
  lastScore: Prisma.Decimal | number | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  questions?: Parameters<typeof mapGeneratedQuestionDTO>[0][];
}): GeneratedQuizDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    examId: row.examId,
    topicId: row.topicId,
    title: row.title,
    subjectName: row.subjectName ?? null,
    chapterTitle: row.chapterTitle ?? null,
    questionType: row.questionType,
    difficulty: row.difficulty,
    questionCount: row.questionCount,
    timeLimitMinutes: row.timeLimitMinutes,
    positiveMarks:
      row.positiveMarks !== undefined ? Number(row.positiveMarks) : undefined,
    negativeMarks:
      row.negativeMarks !== undefined ? Number(row.negativeMarks) : undefined,
    isAiGenerated: true,
    lastScore: row.lastScore !== null ? Number(row.lastScore) : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    questions: row.questions ? row.questions.map(mapGeneratedQuestionDTO) : undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapRevisionItemDTO(row: {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  topicId: string | null;
  itemType: RevisionItemType;
  title: string;
  summary: string;
  sourceReference: string | null;
  priorityScore: number;
  status: RevisionItemStatus;
  nextReviewAt: Date | null;
  createdAt: Date;
}): RevisionItemDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    subjectId: row.subjectId,
    topicId: row.topicId,
    itemType: row.itemType,
    title: row.title,
    summary: row.summary,
    sourceReference: row.sourceReference,
    priorityScore: row.priorityScore,
    status: row.status,
    nextReviewAt: row.nextReviewAt ? row.nextReviewAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class AIRepository {
  async countDailyUsage(userId: string): Promise<number> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return prisma.aIUsageLog.count({
      where: {
        userId,
        createdAt: { gte: startOfDay },
        status: AIUsageStatus.SUCCESS,
        provider: { notIn: ['cache', 'local_ollama'] },
      },
    });
  }

  async logUsage(params: {
    userId: string;
    provider?: AIProviderId | 'cache';
    feature: AIFeatureType;
    modelUsed: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd?: number;
    latencyMs: number;
    status: AIUsageStatus;
    errorMessage?: string;
  }) {
    return prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        provider: params.provider ?? 'gemini',
        feature: params.feature,
        modelUsed: params.modelUsed,
        inputTokens: params.inputTokens,
        outputTokens: params.outputTokens,
        estimatedCostUsd: new Prisma.Decimal(
          (params.estimatedCostUsd ?? 0).toFixed(6),
        ),
        latencyMs: params.latencyMs,
        status: params.status,
        errorMessage: params.errorMessage ?? null,
      },
    });
  }

  async getProviderPreference(userId: string): Promise<{
    activeAiProvider: AIProviderId | null;
    activeAiModel: string | null;
  }> {
    const setting = await prisma.userSetting.findUnique({
      where: { userId },
      select: { activeAiProvider: true, activeAiModel: true },
    });
    const raw = setting?.activeAiProvider;
    const provider =
      raw === 'gemini' || raw === 'groq' || raw === 'openrouter' ? raw : null;
    return {
      activeAiProvider: provider,
      activeAiModel: setting?.activeAiModel ?? null,
    };
  }

  async updateProviderPreference(
    userId: string,
    provider: AIProviderId,
    model?: string | null,
  ) {
    return prisma.userSetting.upsert({
      where: { userId },
      update: {
        activeAiProvider: provider,
        activeAiModel: model ?? null,
      },
      create: {
        userId,
        activeAiProvider: provider,
        activeAiModel: model ?? null,
      },
    });
  }

  async getUsageAggregates(userId: string): Promise<{
    daily: AIUsageSummaryStats;
    monthly: AIUsageSummaryStats;
    allTime: AIUsageSummaryStats;
    byProvider: Record<AIProviderId, AIUsageSummaryStats>;
    neetTelemetry: NeetUsageTelemetryDTO;
    recentLogs: AIUsageLogEntryDTO[];
  }> {
    const rows = await prisma.aIUsageLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    const emptyStats = (): AIUsageSummaryStats => ({
      requestsMade: 0,
      successfulRequests: 0,
      failedRequests: 0,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      lastSuccessfulAt: null,
    });

    const accumulate = (
      target: AIUsageSummaryStats,
      row: (typeof rows)[number],
    ) => {
      target.requestsMade += 1;
      if (row.status === AIUsageStatus.SUCCESS) {
        target.successfulRequests += 1;
        const iso = row.createdAt.toISOString();
        if (!target.lastSuccessfulAt || iso > target.lastSuccessfulAt) {
          target.lastSuccessfulAt = iso;
        }
      } else {
        target.failedRequests += 1;
      }
      target.inputTokens += row.inputTokens;
      target.outputTokens += row.outputTokens;
      target.totalTokens += row.inputTokens + row.outputTokens;
      target.estimatedCostUsd = Number(
        (target.estimatedCostUsd + Number(row.estimatedCostUsd ?? 0)).toFixed(6),
      );
    };

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const daily = emptyStats();
    const monthly = emptyStats();
    const allTime = emptyStats();
    const byProvider: Record<AIProviderId, AIUsageSummaryStats> = {
      gemini: emptyStats(),
      groq: emptyStats(),
      openrouter: emptyStats(),
    };

    const neetTelemetry: NeetUsageTelemetryDTO = {
      cacheHits: 0,
      geminiRequests: 0,
      groqRequests: 0,
      openrouterRequests: 0,
      providerErrors: 0,
      totalApiErrors: 0,
      quotaExhaustedCount: 0,
    };

    for (const r of rows) {
      if (r.provider === 'cache') {
        if (r.status === AIUsageStatus.SUCCESS) {
          neetTelemetry.cacheHits += 1;
        }
        continue;
      }

      if (r.provider !== 'gemini' && r.provider !== 'groq' && r.provider !== 'openrouter') {
        continue;
      }

      accumulate(allTime, r);
      if (r.createdAt >= startOfMonth) accumulate(monthly, r);
      if (r.createdAt >= startOfDay) accumulate(daily, r);

      const prov: AIProviderId = r.provider;
      accumulate(byProvider[prov], r);

      if (prov === 'gemini') neetTelemetry.geminiRequests += 1;
      if (prov === 'groq') neetTelemetry.groqRequests += 1;
      if (prov === 'openrouter') neetTelemetry.openrouterRequests += 1;

      if (r.status !== AIUsageStatus.SUCCESS) {
        neetTelemetry.providerErrors += 1;
        neetTelemetry.totalApiErrors += 1;
        if (
          /429|quota|rate.?limit|resource.?exhausted|credit/i.test(
            r.errorMessage ?? '',
          )
        ) {
          neetTelemetry.quotaExhaustedCount += 1;
        }
      }
    }

    const recentLogs: AIUsageLogEntryDTO[] = rows
      .filter(
        (r) =>
          r.provider === 'gemini' ||
          r.provider === 'groq' ||
          r.provider === 'openrouter',
      )
      .slice(0, 30)
      .map((r) => ({
        id: r.id,
        provider: r.provider as AIProviderId,
        feature: r.feature,
        modelUsed: r.modelUsed,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        estimatedCostUsd: Number(r.estimatedCostUsd ?? 0),
        latencyMs: r.latencyMs,
        status: r.status,
        errorMessage: r.errorMessage,
        createdAt: r.createdAt.toISOString(),
      }));

    return { daily, monthly, allTime, byProvider, neetTelemetry, recentLogs };
  }

  // Document Chunks (RAG)
  async getDocumentChunks(userId: string, resourceIds: string[]) {
    return prisma.documentChunk.findMany({
      where: {
        userId,
        resourceId: { in: resourceIds },
      },
      orderBy: [{ resourceId: 'asc' }, { pageNumber: 'asc' }, { chunkIndex: 'asc' }],
    });
  }

  async replaceDocumentChunks(
    userId: string,
    resourceId: string,
    chunks: Array<{
      pageNumber: number;
      chunkIndex: number;
      contentText: string;
      tokenEstimate: number;
      keywordsJson: string[];
    }>,
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({
        where: { userId, resourceId },
      });
      if (chunks.length === 0) {
        return [];
      }
      await tx.documentChunk.createMany({
        data: chunks.map((c) => ({
          userId,
          resourceId,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          contentText: c.contentText,
          tokenEstimate: c.tokenEstimate,
          keywordsJson: c.keywordsJson,
        })),
      });
      return tx.documentChunk.findMany({
        where: { userId, resourceId },
        orderBy: [{ pageNumber: 'asc' }, { chunkIndex: 'asc' }],
      });
    });
  }

  // Conversations & Messages
  async createConversation(params: {
    userId: string;
    title: string;
    conversationKind: ConversationKind;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    explanationLevel: ExplanationLevel;
    learningCategory: LearnerCategory;
    explanationStyle: ExplanationStyle;
    preferredLanguage: string;
    isSaved?: boolean;
  }) {
    return prisma.aIConversation.create({
      data: {
        userId: params.userId,
        title: params.title.slice(0, 200),
        conversationKind: params.conversationKind,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        explanationLevel: params.explanationLevel,
        learningCategory: params.learningCategory,
        explanationStyle: params.explanationStyle,
        preferredLanguage: params.preferredLanguage,
        isSaved: params.isSaved ?? false,
      },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async findConversationForUser(conversationId: string, userId: string) {
    return prisma.aIConversation.findFirst({
      where: { id: conversationId, userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async listConversationsForUser(params: {
    userId: string;
    kind?: ConversationKind;
    search?: string;
    savedOnly?: boolean;
    page: number;
    limit: number;
  }) {
    const where: Prisma.AIConversationWhereInput = {
      userId: params.userId,
      ...(params.kind ? { conversationKind: params.kind } : {}),
      ...(params.savedOnly ? { isSaved: true } : {}),
      ...(params.search
        ? {
            OR: [
              { title: { contains: params.search } },
              {
                messages: {
                  some: { content: { contains: params.search } },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.aIConversation.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 10,
          },
        },
      }),
      prisma.aIConversation.count({ where }),
    ]);

    return { items, total };
  }

  async appendMessagesToConversation(params: {
    conversationId: string;
    userId: string;
    messages: Array<{
      role: AIMessageRole;
      content: string;
      citations?: AICitation[];
      modelUsed?: string | null;
      sourceKind?: NeetDoubtSourceKind | null;
      isUncertain?: boolean;
      inputTokens?: number;
      outputTokens?: number;
    }>;
  }) {
    return prisma.$transaction(async (tx) => {
      for (const msg of params.messages) {
        await tx.aIMessage.create({
          data: {
            conversationId: params.conversationId,
            userId: params.userId,
            role: msg.role,
            content: msg.content,
            citationsJson: (msg.citations ?? []) as unknown as Prisma.InputJsonValue,
            modelUsed: msg.modelUsed ?? null,
            sourceKind: msg.sourceKind ?? null,
            isUncertain: msg.isUncertain ?? false,
            inputTokens: msg.inputTokens ?? 0,
            outputTokens: msg.outputTokens ?? 0,
          },
        });
      }
      return tx.aIConversation.update({
        where: { id: params.conversationId },
        data: { updatedAt: new Date() },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
    });
  }

  async setConversationSaved(conversationId: string, userId: string, isSaved: boolean) {
    const existing = await prisma.aIConversation.findFirst({
      where: { id: conversationId, userId },
    });
    if (!existing) return null;
    return prisma.aIConversation.update({
      where: { id: conversationId },
      data: { isSaved },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async deleteConversation(conversationId: string, userId: string): Promise<boolean> {
    const result = await prisma.aIConversation.deleteMany({
      where: { id: conversationId, userId },
    });
    return result.count > 0;
  }

  async setMessageBookmarked(messageId: string, userId: string, isBookmarked: boolean) {
    const existing = await prisma.aIMessage.findFirst({
      where: { id: messageId, userId },
    });
    if (!existing) return null;
    return prisma.aIMessage.update({
      where: { id: messageId },
      data: { isBookmarked },
    });
  }

  // Notes
  async createNote(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title: string;
    noteFormat: NoteOutputFormat;
    sourceScope?: string | null;
    contentMarkdown: string;
    sections: NoteSection[];
    modelUsed?: string | null;
  }) {
    return prisma.generatedNote.create({
      data: {
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title.slice(0, 200),
        noteFormat: params.noteFormat,
        sourceScope: params.sourceScope ?? null,
        contentMarkdown: params.contentMarkdown,
        sectionsJson: params.sections as unknown as Prisma.InputJsonValue,
        modelUsed: params.modelUsed ?? null,
      },
    });
  }

  async listNotesForUser(userId: string, page = 1, limit = 20) {
    const [items, total] = await Promise.all([
      prisma.generatedNote.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.generatedNote.count({ where: { userId } }),
    ]);
    return { items, total };
  }

  async findNoteForUser(noteId: string, userId: string) {
    return prisma.generatedNote.findFirst({
      where: { id: noteId, userId },
    });
  }

  async updateNote(
    noteId: string,
    userId: string,
    data: {
      title?: string;
      contentMarkdown?: string;
      sections?: NoteSection[];
    },
  ) {
    const existing = await this.findNoteForUser(noteId, userId);
    if (!existing) return null;
    return prisma.generatedNote.update({
      where: { id: noteId },
      data: {
        ...(data.title ? { title: data.title } : {}),
        ...(data.contentMarkdown !== undefined ? { contentMarkdown: data.contentMarkdown } : {}),
        ...(data.sections
          ? { sectionsJson: data.sections as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async deleteNote(noteId: string, userId: string): Promise<boolean> {
    const result = await prisma.generatedNote.deleteMany({
      where: { id: noteId, userId },
    });
    return result.count > 0;
  }

  // Mind Maps
  async createMindMap(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title: string;
    rootNode: MindMapNode;
    modelUsed?: string | null;
  }) {
    return prisma.mindMap.create({
      data: {
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title.slice(0, 200),
        rootNodeJson: params.rootNode as unknown as Prisma.InputJsonValue,
        modelUsed: params.modelUsed ?? null,
      },
    });
  }

  async listMindMapsForUser(userId: string, page = 1, limit = 20) {
    const [items, total] = await Promise.all([
      prisma.mindMap.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.mindMap.count({ where: { userId } }),
    ]);
    return { items, total };
  }

  async findMindMapForUser(mindMapId: string, userId: string) {
    return prisma.mindMap.findFirst({
      where: { id: mindMapId, userId },
    });
  }

  async updateMindMapRoot(mindMapId: string, userId: string, rootNode: MindMapNode) {
    const existing = await this.findMindMapForUser(mindMapId, userId);
    if (!existing) return null;
    return prisma.mindMap.update({
      where: { id: mindMapId },
      data: {
        rootNodeJson: rootNode as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async deleteMindMap(mindMapId: string, userId: string): Promise<boolean> {
    const result = await prisma.mindMap.deleteMany({
      where: { id: mindMapId, userId },
    });
    return result.count > 0;
  }

  // Flashcards
  async createFlashcardDeck(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title: string;
    description?: string | null;
    difficulty: DifficultyLevel;
    cards: Array<{
      frontQuestion: string;
      backAnswer: string;
      topicName?: string | null;
      subjectName?: string | null;
      difficulty: DifficultyLevel;
      explanation?: string | null;
      sourceReference?: string | null;
    }>;
  }) {
    return prisma.flashcardDeck.create({
      data: {
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title.slice(0, 200),
        description: params.description ?? null,
        difficulty: params.difficulty,
        cardCount: params.cards.length,
        cards: {
          create: params.cards.map((c) => ({
            userId: params.userId,
            frontQuestion: c.frontQuestion,
            backAnswer: c.backAnswer,
            topicName: c.topicName ?? null,
            subjectName: c.subjectName ?? null,
            difficulty: c.difficulty,
            explanation: c.explanation ?? null,
            sourceReference: c.sourceReference ?? null,
          })),
        },
      },
      include: { cards: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async listFlashcardDecksForUser(userId: string, page = 1, limit = 20) {
    const [items, total] = await Promise.all([
      prisma.flashcardDeck.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { cards: { orderBy: { createdAt: 'asc' } } },
      }),
      prisma.flashcardDeck.count({ where: { userId } }),
    ]);
    return { items, total };
  }

  async findFlashcardDeckForUser(deckId: string, userId: string) {
    return prisma.flashcardDeck.findFirst({
      where: { id: deckId, userId },
      include: { cards: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async findFlashcardForUser(cardId: string, userId: string) {
    return prisma.flashcard.findFirst({
      where: { id: cardId, userId },
    });
  }

  async updateFlashcardMastery(
    cardId: string,
    userId: string,
    update: {
      masteryStatus: FlashcardMasteryStatus;
      easeFactor: number;
      intervalDays: number;
      repetitions: number;
      nextReviewAt: Date;
      lastReviewedAt: Date;
    },
  ) {
    const existing = await this.findFlashcardForUser(cardId, userId);
    if (!existing) return null;
    return prisma.flashcard.update({
      where: { id: cardId },
      data: update,
    });
  }

  async deleteFlashcardDeck(deckId: string, userId: string): Promise<boolean> {
    const result = await prisma.flashcardDeck.deleteMany({
      where: { id: deckId, userId },
    });
    return result.count > 0;
  }

  // Quizzes
  async createGeneratedQuiz(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title: string;
    subjectName?: string | null;
    chapterTitle?: string | null;
    questionType: AIQuizQuestionType;
    difficulty: DifficultyLevel;
    timeLimitMinutes?: number | null;
    positiveMarks?: number | null;
    negativeMarks?: number | null;
    questions: Array<{
      questionType: AIQuizQuestionType;
      difficulty: DifficultyLevel;
      stem: string;
      options: Array<{ key: string; text: string }> | null;
      correctAnswer: string;
      explanation: string;
      sourceReference?: string | null;
    }>;
  }) {
    return prisma.generatedQuiz.create({
      data: {
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title.slice(0, 200),
        subjectName: params.subjectName ?? null,
        chapterTitle: params.chapterTitle ?? null,
        questionType: params.questionType,
        difficulty: params.difficulty,
        questionCount: params.questions.length,
        ...(params.timeLimitMinutes !== undefined && params.timeLimitMinutes !== null
          ? { timeLimitMinutes: params.timeLimitMinutes }
          : {}),
        ...(params.positiveMarks !== undefined && params.positiveMarks !== null
          ? { positiveMarks: new Prisma.Decimal(params.positiveMarks) }
          : {}),
        ...(params.negativeMarks !== undefined && params.negativeMarks !== null
          ? { negativeMarks: new Prisma.Decimal(params.negativeMarks) }
          : {}),
        isAiGenerated: true,
        questions: {
          create: params.questions.map((q, index) => ({
            userId: params.userId,
            questionType: q.questionType,
            difficulty: q.difficulty,
            stem: q.stem,
            optionsJson: q.options
              ? (q.options as unknown as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
            sourceReference: q.sourceReference ?? null,
            isAiGenerated: true,
            sortOrder: index,
          })),
        },
      },
      include: { questions: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async listGeneratedQuizzesForUser(userId: string, page = 1, limit = 20) {
    const [items, total] = await Promise.all([
      prisma.generatedQuiz.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { questions: { orderBy: { sortOrder: 'asc' } } },
      }),
      prisma.generatedQuiz.count({ where: { userId } }),
    ]);
    return { items, total };
  }

  async findGeneratedQuizForUser(quizId: string, userId: string) {
    return prisma.generatedQuiz.findFirst({
      where: { id: quizId, userId },
      include: { questions: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async recordQuizSubmission(params: {
    quizId: string;
    userId: string;
    scorePercent: number;
    updates: Array<{ questionId: string; userAnswer: string; isCorrect: boolean }>;
  }) {
    return prisma.$transaction(async (tx) => {
      for (const u of params.updates) {
        await tx.generatedQuestion.updateMany({
          where: { id: u.questionId, quizId: params.quizId, userId: params.userId },
          data: { userAnswer: u.userAnswer, isCorrect: u.isCorrect },
        });
      }
      return tx.generatedQuiz.update({
        where: { id: params.quizId },
        data: {
          lastScore: new Prisma.Decimal(params.scorePercent.toFixed(2)),
          completedAt: new Date(),
        },
        include: { questions: { orderBy: { sortOrder: 'asc' } } },
      });
    });
  }

  async deleteGeneratedQuiz(quizId: string, userId: string): Promise<boolean> {
    const result = await prisma.generatedQuiz.deleteMany({
      where: { id: quizId, userId },
    });
    return result.count > 0;
  }

  // Revision Assistant
  async listRevisionItemsForUser(userId: string) {
    return prisma.revisionItem.findMany({
      where: { userId },
      orderBy: [{ status: 'asc' }, { priorityScore: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createRevisionItems(
    userId: string,
    items: Array<{
      resourceId?: string | null;
      subjectId?: string | null;
      topicId?: string | null;
      itemType: RevisionItemType;
      title: string;
      summary: string;
      sourceReference?: string | null;
      priorityScore: number;
      nextReviewAt?: Date | null;
    }>,
  ) {
    if (items.length === 0) return [];
    const created = [];
    for (const item of items) {
      created.push(
        await prisma.revisionItem.create({
          data: {
            userId,
            resourceId: item.resourceId ?? null,
            subjectId: item.subjectId ?? null,
            topicId: item.topicId ?? null,
            itemType: item.itemType,
            title: item.title.slice(0, 200),
            summary: item.summary,
            sourceReference: item.sourceReference ?? null,
            priorityScore: item.priorityScore,
            status: RevisionItemStatus.DUE,
            nextReviewAt: item.nextReviewAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        }),
      );
    }
    return created;
  }

  async updateRevisionItemStatus(
    itemId: string,
    userId: string,
    status: RevisionItemStatus,
  ) {
    const existing = await prisma.revisionItem.findFirst({
      where: { id: itemId, userId },
    });
    if (!existing) return null;
    const nextReviewAt =
      status === RevisionItemStatus.MASTERED
        ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        : status === RevisionItemStatus.REVIEWED
          ? new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
          : new Date();
    return prisma.revisionItem.update({
      where: { id: itemId },
      data: { status, nextReviewAt },
    });
  }

  async getRevisionSignalsForUser(userId: string) {
    const [revisionFlashcards, incorrectQuestions] = await Promise.all([
      prisma.flashcard.findMany({
        where: { userId, masteryStatus: FlashcardMasteryStatus.REVISION },
        take: 12,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.generatedQuestion.findMany({
        where: { userId, isCorrect: false },
        take: 10,
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return { revisionFlashcards, incorrectQuestions };
  }

  // NEET Doubt Answer Cache
  async findDoubtCacheByKey(cacheKey: string) {
    return prisma.aiDoubtCache.findUnique({
      where: { cacheKey },
    });
  }

  async recordDoubtCacheHit(cacheKey: string) {
    return prisma.aiDoubtCache.update({
      where: { cacheKey },
      data: {
        hitCount: { increment: 1 },
        lastHitAt: new Date(),
      },
    });
  }

  async upsertDoubtCache(params: {
    cacheKey: string;
    normalizedQuestion: string;
    questionPreview?: string;
    subjectTag: NeetSubjectTag | string;
    questionTypeTag: NeetDoubtQuestionType | string;
    preferredLanguage: string;
    answerMarkdown: string;
    citations?: AICitation[];
    providerSource: string;
    modelUsed: string;
    isUncertain?: boolean;
  }) {
    return prisma.aiDoubtCache.upsert({
      where: { cacheKey: params.cacheKey },
      create: {
        cacheKey: params.cacheKey,
        normalizedQuestion: params.normalizedQuestion,
        subjectTag: params.subjectTag,
        questionTypeTag: params.questionTypeTag,
        language: params.preferredLanguage,
        responseContent: params.answerMarkdown,
        citationsJson: (params.citations ?? []) as unknown as Prisma.InputJsonValue,
        sourceProvider: params.providerSource.toLowerCase(),
        modelUsed: params.modelUsed,
        isUncertain: params.isUncertain ?? false,
        hitCount: 0,
      },
      update: {
        responseContent: params.answerMarkdown,
        citationsJson: (params.citations ?? []) as unknown as Prisma.InputJsonValue,
        sourceProvider: params.providerSource.toLowerCase(),
        modelUsed: params.modelUsed,
        isUncertain: params.isUncertain ?? false,
        updatedAt: new Date(),
      },
    });
  }

  // Lecture Study Pack Cache (Notes, Mind Maps, Flashcards, NEET MCQs)
  async findLectureStudyPackCache(cacheKey: string) {
    return prisma.lectureStudyPackCache.findUnique({ where: { cacheKey } });
  }

  async recordLectureStudyPackCacheHit(cacheKey: string) {
    return prisma.lectureStudyPackCache.update({
      where: { cacheKey },
      data: { hitCount: { increment: 1 }, lastHitAt: new Date() },
    });
  }

  async upsertLectureStudyPackCache(params: {
    cacheKey: string;
    transcriptHash: string;
    outputKey: string;
    noteFormat?: string | null;
    language: string;
    modelUsed: string;
    payloadJson: Prisma.InputJsonValue;
  }) {
    return prisma.lectureStudyPackCache.upsert({
      where: { cacheKey: params.cacheKey },
      create: {
        cacheKey: params.cacheKey,
        transcriptHash: params.transcriptHash,
        outputKey: params.outputKey,
        noteFormat: params.noteFormat ?? null,
        language: params.language,
        modelUsed: params.modelUsed,
        payloadJson: params.payloadJson,
        hitCount: 0,
      },
      update: {
        modelUsed: params.modelUsed,
        payloadJson: params.payloadJson,
        updatedAt: new Date(),
      },
    });
  }

  async getSystemAiConfig() {
    return prisma.aISystemConfig.findUnique({ where: { id: 'global' } });
  }

  async upsertSystemAiConfig(data: {
    defaultProvider?: string;
    geminiEnabled?: boolean;
    groqEnabled?: boolean;
    openrouterEnabled?: boolean;
    geminiDefaultModel?: string | null;
    geminiReasoningModel?: string | null;
    groqDefaultModel?: string | null;
    groqReasoningModel?: string | null;
    openrouterDefaultModel?: string | null;
    openrouterReasoningModel?: string | null;
    allowPaidModels?: boolean;
    dailyUserRequestLimit?: number;
    globalDailyRequestLimit?: number;
    dailyBudgetUsd?: number;
    monthlyBudgetUsd?: number;
    updatedByUserId?: string;
  }) {
    return prisma.aISystemConfig.upsert({
      where: { id: 'global' },
      create: {
        id: 'global',
        ...(data.defaultProvider !== undefined ? { defaultProvider: data.defaultProvider } : {}),
        ...(data.geminiEnabled !== undefined ? { geminiEnabled: data.geminiEnabled } : {}),
        ...(data.groqEnabled !== undefined ? { groqEnabled: data.groqEnabled } : {}),
        ...(data.openrouterEnabled !== undefined ? { openrouterEnabled: data.openrouterEnabled } : {}),
        ...(data.geminiDefaultModel !== undefined ? { geminiDefaultModel: data.geminiDefaultModel } : {}),
        ...(data.geminiReasoningModel !== undefined
          ? { geminiReasoningModel: data.geminiReasoningModel }
          : {}),
        ...(data.groqDefaultModel !== undefined ? { groqDefaultModel: data.groqDefaultModel } : {}),
        ...(data.groqReasoningModel !== undefined ? { groqReasoningModel: data.groqReasoningModel } : {}),
        ...(data.openrouterDefaultModel !== undefined
          ? { openrouterDefaultModel: data.openrouterDefaultModel }
          : {}),
        ...(data.openrouterReasoningModel !== undefined
          ? { openrouterReasoningModel: data.openrouterReasoningModel }
          : {}),
        ...(data.allowPaidModels !== undefined ? { allowPaidModels: data.allowPaidModels } : {}),
        ...(data.dailyUserRequestLimit !== undefined
          ? { dailyUserRequestLimit: data.dailyUserRequestLimit }
          : {}),
        ...(data.globalDailyRequestLimit !== undefined
          ? { globalDailyRequestLimit: data.globalDailyRequestLimit }
          : {}),
        ...(data.dailyBudgetUsd !== undefined
          ? { dailyBudgetUsd: new Prisma.Decimal(data.dailyBudgetUsd.toFixed(4)) }
          : {}),
        ...(data.monthlyBudgetUsd !== undefined
          ? { monthlyBudgetUsd: new Prisma.Decimal(data.monthlyBudgetUsd.toFixed(4)) }
          : {}),
        updatedByUserId: data.updatedByUserId ?? null,
      },
      update: {
        ...(data.defaultProvider !== undefined ? { defaultProvider: data.defaultProvider } : {}),
        ...(data.geminiEnabled !== undefined ? { geminiEnabled: data.geminiEnabled } : {}),
        ...(data.groqEnabled !== undefined ? { groqEnabled: data.groqEnabled } : {}),
        ...(data.openrouterEnabled !== undefined ? { openrouterEnabled: data.openrouterEnabled } : {}),
        ...(data.geminiDefaultModel !== undefined ? { geminiDefaultModel: data.geminiDefaultModel } : {}),
        ...(data.geminiReasoningModel !== undefined
          ? { geminiReasoningModel: data.geminiReasoningModel }
          : {}),
        ...(data.groqDefaultModel !== undefined ? { groqDefaultModel: data.groqDefaultModel } : {}),
        ...(data.groqReasoningModel !== undefined ? { groqReasoningModel: data.groqReasoningModel } : {}),
        ...(data.openrouterDefaultModel !== undefined
          ? { openrouterDefaultModel: data.openrouterDefaultModel }
          : {}),
        ...(data.openrouterReasoningModel !== undefined
          ? { openrouterReasoningModel: data.openrouterReasoningModel }
          : {}),
        ...(data.allowPaidModels !== undefined ? { allowPaidModels: data.allowPaidModels } : {}),
        ...(data.dailyUserRequestLimit !== undefined
          ? { dailyUserRequestLimit: data.dailyUserRequestLimit }
          : {}),
        ...(data.globalDailyRequestLimit !== undefined
          ? { globalDailyRequestLimit: data.globalDailyRequestLimit }
          : {}),
        ...(data.dailyBudgetUsd !== undefined
          ? { dailyBudgetUsd: new Prisma.Decimal(data.dailyBudgetUsd.toFixed(4)) }
          : {}),
        ...(data.monthlyBudgetUsd !== undefined
          ? { monthlyBudgetUsd: new Prisma.Decimal(data.monthlyBudgetUsd.toFixed(4)) }
          : {}),
        updatedByUserId: data.updatedByUserId ?? undefined,
      },
    });
  }

  async getGlobalUsageSummary() {
    const now = new Date();
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const rows = await prisma.aIUsageLog.findMany({
      where: {
        createdAt: { gte: startOfMonth },
        provider: { in: ['gemini', 'groq', 'openrouter', 'cache'] },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        provider: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCostUsd: true,
        status: true,
        errorMessage: true,
        createdAt: true,
      },
    });

    type ProviderBucket = {
      requestsToday: number;
      requestsThisMonth: number;
      inputTokensToday: number;
      outputTokensToday: number;
      estimatedSpendTodayUsd: number;
      estimatedSpendThisMonthUsd: number;
      lastSuccessfulAt: string | null;
      lastErrorMessage: string | null;
    };

    const makeBucket = (): ProviderBucket => ({
      requestsToday: 0,
      requestsThisMonth: 0,
      inputTokensToday: 0,
      outputTokensToday: 0,
      estimatedSpendTodayUsd: 0,
      estimatedSpendThisMonthUsd: 0,
      lastSuccessfulAt: null,
      lastErrorMessage: null,
    });

    const byProvider: Record<AIProviderId, ProviderBucket> = {
      gemini: makeBucket(),
      groq: makeBucket(),
      openrouter: makeBucket(),
    };

    let globalRequestsToday = 0;
    let cacheHitsToday = 0;
    let globalSpendTodayUsd = 0;
    let globalSpendThisMonthUsd = 0;

    for (const r of rows) {
      const isToday = r.createdAt >= startOfDay;
      if (r.provider === 'cache') {
        if (isToday && r.status === AIUsageStatus.SUCCESS) {
          cacheHitsToday += 1;
        }
        continue;
      }

      if (r.provider !== 'gemini' && r.provider !== 'groq' && r.provider !== 'openrouter') {
        continue;
      }

      const bucket = byProvider[r.provider];
      const cost = Number(r.estimatedCostUsd ?? 0);

      if (r.status === AIUsageStatus.SUCCESS) {
        bucket.requestsThisMonth += 1;
        bucket.estimatedSpendThisMonthUsd = Number(
          (bucket.estimatedSpendThisMonthUsd + cost).toFixed(6),
        );
        globalSpendThisMonthUsd = Number((globalSpendThisMonthUsd + cost).toFixed(6));

        if (!bucket.lastSuccessfulAt) {
          bucket.lastSuccessfulAt = r.createdAt.toISOString();
        }
        if (isToday) {
          bucket.requestsToday += 1;
          bucket.inputTokensToday += r.inputTokens;
          bucket.outputTokensToday += r.outputTokens;
          bucket.estimatedSpendTodayUsd = Number(
            (bucket.estimatedSpendTodayUsd + cost).toFixed(6),
          );
          globalRequestsToday += 1;
          globalSpendTodayUsd = Number((globalSpendTodayUsd + cost).toFixed(6));
        }
      } else {
        if (!bucket.lastErrorMessage && r.errorMessage) {
          bucket.lastErrorMessage = r.errorMessage;
        }
        if (isToday) {
          bucket.requestsToday += 1;
          globalRequestsToday += 1;
        }
        bucket.requestsThisMonth += 1;
      }
    }

    return {
      globalRequestsToday,
      cacheHitsToday,
      globalSpendTodayUsd,
      globalSpendThisMonthUsd,
      byProvider,
    };
  }
}

export const aiRepository = new AIRepository();
