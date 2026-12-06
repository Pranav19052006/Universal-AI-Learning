import {
  AccountStatus,
  AIFeatureType,
  AIMessageRole,
  AIQuizQuestionType,
  ContentSourceMethod,
  ConversationKind,
  DifficultyLevel,
  ExplanationLevel,
  ExplanationStyle,
  FlashcardMasteryStatus,
  LearnerCategory,
  NoteOutputFormat,
  ProcessingStatus,
  ResourceType,
  ResourceVisibility,
  RevisionItemStatus,
  RevisionItemType,
  RoleCode,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { env } from '../config/env';
import { aiRepository } from '../repositories/ai.repository';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { resourceRepository } from '../repositories/resource.repository';
import { aiProvider } from '../services/ai/aiProvider';
import { signAccessToken } from '../utils/crypto';

function makeStudent(id: string, email: string): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999998${id.slice(-4)}`,
    passwordHash: 'hashed',
    roleId: 'role_student',
    status: AccountStatus.ACTIVE,
    acceptedTermsAt: now,
    emailVerifiedAt: now,
    mobileVerifiedAt: now,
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
      id: `prof_${id}`,
      userId: id,
      fullName: `Student ${id}`,
      learningCategory: LearnerCategory.COMPETITIVE,
      targetExamId: null,
      academicLevel: 'Undergraduate',
      institutionName: null,
      preferredLanguage: 'English',
      timezone: 'Asia/Kolkata',
      dailyStudyGoalMinutes: 120,
      avatarUrl: null,
      onboardingCompleted: true,
      createdAt: now,
      updatedAt: now,
      targetExam: null,
    },
    settings: null,
  };
}

describe('Part 7 — Complete AI Learning Engine API', () => {
  const app = createApp();
  const studentA = makeStudent('stu_ai_0001', 'studenta@example.com');
  const studentB = makeStudent('stu_ai_0002', 'studentb@example.com');

  const tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
  const tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;

  // In-memory store backing repository spies
  let resourcesStore: Array<{ id: string; userId: string; title: string; resourceType: ResourceType }> = [];
  let extractedStore: Array<{
    id: string;
    resourceId: string;
    userId: string;
    pageNumber: number;
    chunkIndex: number;
    sourceMethod: ContentSourceMethod;
    contentText: string;
    wordCount: number;
    charCount: number;
  }> = [];
  let chunksStore: Array<{
    id: string;
    resourceId: string;
    userId: string;
    pageNumber: number;
    chunkIndex: number;
    contentText: string;
    tokenEstimate: number;
    keywordsJson: string[];
    embeddingJson: null;
    createdAt: Date;
  }> = [];
  let conversationsStore: any[] = [];
  let notesStore: any[] = [];
  let mindMapsStore: any[] = [];
  let decksStore: any[] = [];
  let quizzesStore: any[] = [];
  let revisionStore: any[] = [];
  let usageCount = 0;

  beforeEach(() => {
    vi.restoreAllMocks();
    usageCount = 0;
    resourcesStore = [
      {
        id: 'res_physics_1',
        userId: studentA.id,
        title: 'Thermodynamics Lecture Notes',
        resourceType: ResourceType.PDF,
      },
      {
        id: 'res_empty_1',
        userId: studentA.id,
        title: 'Pending Scan Document',
        resourceType: ResourceType.PDF,
      },
    ];
    extractedStore = [
      {
        id: 'ext_1',
        resourceId: 'res_physics_1',
        userId: studentA.id,
        pageNumber: 1,
        chunkIndex: 0,
        sourceMethod: ContentSourceMethod.PDF_TEXT,
        contentText:
          'First Law of Thermodynamics states that delta U = Q - W, conserving internal energy in closed systems.',
        wordCount: 16,
        charCount: 100,
      },
      {
        id: 'ext_2',
        resourceId: 'res_physics_1',
        userId: studentA.id,
        pageNumber: 2,
        chunkIndex: 0,
        sourceMethod: ContentSourceMethod.PDF_TEXT,
        contentText:
          'Carnot efficiency eta = 1 - Tc / Th represents the maximum theoretical thermal efficiency between two reservoirs.',
        wordCount: 16,
        charCount: 108,
      },
    ];
    chunksStore = [];
    conversationsStore = [];
    notesStore = [];
    mindMapsStore = [];
    decksStore = [];
    quizzesStore = [];
    revisionStore = [];

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id: string) => {
      if (id === studentA.id) return studentA;
      if (id === studentB.id) return studentB;
      return null;
    });

    vi.spyOn(resourceRepository, 'findResourceByIdForUser').mockImplementation(
      async (resourceId: string, userId: string) => {
        const found = resourcesStore.find(
          (r) => r.id === resourceId && r.userId === userId,
        );
        if (!found) return null;
        return {
          ...found,
          folderId: null,
          subjectId: null,
          examId: null,
          chapterId: null,
          topicId: null,
          description: null,
          visibility: ResourceVisibility.PRIVATE,
          externalUrl: null,
          storageObjectKey: null,
          mimeType: 'application/pdf',
          fileSizeBytes: 1024,
          rightsAttested: true,
          isBookmarked: false,
          processingStatus: ProcessingStatus.COMPLETED,
          metadataJson: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          folder: null,
          subject: null,
          exam: null,
          chapter: null,
          topic: null,
          files: [],
          processingJobs: [],
          tagLinks: [],
        } as any;
      },
    );

    vi.spyOn(resourceRepository, 'getExtractedContents').mockImplementation(
      async (resourceId: string, userId: string) =>
        extractedStore.filter((e) => e.resourceId === resourceId && e.userId === userId) as any,
    );

    vi.spyOn(aiRepository, 'countDailyUsage').mockImplementation(async () => usageCount);
    vi.spyOn(aiRepository, 'logUsage').mockImplementation(async (params: any) => {
      if (params.status === 'SUCCESS') usageCount += 1;
      return { id: `log_${usageCount}`, ...params, createdAt: new Date() } as any;
    });

    vi.spyOn(aiRepository, 'getDocumentChunks').mockImplementation(
      async (userId: string, resourceIds: string[]) =>
        chunksStore.filter(
          (c) => c.userId === userId && resourceIds.includes(c.resourceId),
        ) as any,
    );

    vi.spyOn(aiRepository, 'replaceDocumentChunks').mockImplementation(
      async (userId: string, resourceId: string, chunks: any[]) => {
        chunksStore = chunksStore.filter(
          (c) => !(c.userId === userId && c.resourceId === resourceId),
        );
        const inserted = chunks.map((c, idx) => ({
          id: `chk_${resourceId}_${idx + 1}`,
          userId,
          resourceId,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          contentText: c.contentText,
          tokenEstimate: c.tokenEstimate,
          keywordsJson: c.keywordsJson,
          embeddingJson: null,
          createdAt: new Date(),
        }));
        chunksStore.push(...inserted);
        return inserted as any;
      },
    );

    vi.spyOn(aiRepository, 'createConversation').mockImplementation(async (params: any) => {
      const now = new Date();
      const row = {
        id: `conv_${conversationsStore.length + 1}`,
        userId: params.userId,
        title: params.title,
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
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      conversationsStore.push(row);
      return row;
    });

    vi.spyOn(aiRepository, 'findConversationForUser').mockImplementation(
      async (conversationId: string, userId: string) =>
        conversationsStore.find((c) => c.id === conversationId && c.userId === userId) ?? null,
    );

    vi.spyOn(aiRepository, 'listConversationsForUser').mockImplementation(async (params: any) => {
      const filtered = conversationsStore.filter((c) => {
        if (c.userId !== params.userId) return false;
        if (params.kind && c.conversationKind !== params.kind) return false;
        if (params.savedOnly && !c.isSaved) return false;
        if (params.search) {
          const q = params.search.toLowerCase();
          const hitTitle = c.title.toLowerCase().includes(q);
          const hitMsg = c.messages.some((m: any) => m.content.toLowerCase().includes(q));
          return hitTitle || hitMsg;
        }
        return true;
      });
      return { items: filtered, total: filtered.length };
    });

    vi.spyOn(aiRepository, 'appendMessagesToConversation').mockImplementation(async (params: any) => {
      const conv = conversationsStore.find((c) => c.id === params.conversationId);
      for (const m of params.messages) {
        conv.messages.push({
          id: `msg_${conv.messages.length + 1}_${conv.id}`,
          conversationId: conv.id,
          userId: params.userId,
          role: m.role,
          content: m.content,
          citationsJson: m.citations ?? [],
          modelUsed: m.modelUsed ?? null,
          inputTokens: m.inputTokens ?? 0,
          outputTokens: m.outputTokens ?? 0,
          isBookmarked: false,
          createdAt: new Date(),
        });
      }
      conv.updatedAt = new Date();
      return conv;
    });

    vi.spyOn(aiRepository, 'setConversationSaved').mockImplementation(
      async (id: string, userId: string, isSaved: boolean) => {
        const conv = conversationsStore.find((c) => c.id === id && c.userId === userId);
        if (!conv) return null;
        conv.isSaved = isSaved;
        return conv;
      },
    );

    vi.spyOn(aiRepository, 'deleteConversation').mockImplementation(
      async (id: string, userId: string) => {
        const before = conversationsStore.length;
        conversationsStore = conversationsStore.filter(
          (c) => !(c.id === id && c.userId === userId),
        );
        return conversationsStore.length < before;
      },
    );

    vi.spyOn(aiRepository, 'setMessageBookmarked').mockImplementation(
      async (messageId: string, userId: string, isBookmarked: boolean) => {
        for (const c of conversationsStore) {
          if (c.userId !== userId) continue;
          const m = c.messages.find((msg: any) => msg.id === messageId);
          if (m) {
            m.isBookmarked = isBookmarked;
            return m;
          }
        }
        return null;
      },
    );

    // Notes
    vi.spyOn(aiRepository, 'findLectureStudyPackCache').mockResolvedValue(null);
    vi.spyOn(aiRepository, 'upsertLectureStudyPackCache').mockResolvedValue({} as never);
    vi.spyOn(aiRepository, 'recordLectureStudyPackCacheHit').mockResolvedValue({} as never);
    vi.spyOn(aiRepository, 'createNote').mockImplementation(async (params: any) => {
      const now = new Date();
      const row = {
        id: `note_${notesStore.length + 1}`,
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        noteFormat: params.noteFormat,
        sourceScope: params.sourceScope ?? null,
        contentMarkdown: params.contentMarkdown,
        sectionsJson: params.sections,
        modelUsed: params.modelUsed ?? null,
        createdAt: now,
        updatedAt: now,
      };
      notesStore.push(row);
      return row;
    });

    vi.spyOn(aiRepository, 'listNotesForUser').mockImplementation(async (userId: string) => {
      const items = notesStore.filter((n) => n.userId === userId);
      return { items, total: items.length };
    });

    vi.spyOn(aiRepository, 'findNoteForUser').mockImplementation(
      async (noteId: string, userId: string) =>
        notesStore.find((n) => n.id === noteId && n.userId === userId) ?? null,
    );

    vi.spyOn(aiRepository, 'updateNote').mockImplementation(
      async (noteId: string, userId: string, data: any) => {
        const note = notesStore.find((n) => n.id === noteId && n.userId === userId);
        if (!note) return null;
        if (data.title) note.title = data.title;
        if (data.contentMarkdown !== undefined) note.contentMarkdown = data.contentMarkdown;
        if (data.sections) note.sectionsJson = data.sections;
        note.updatedAt = new Date();
        return note;
      },
    );

    vi.spyOn(aiRepository, 'deleteNote').mockImplementation(
      async (noteId: string, userId: string) => {
        const before = notesStore.length;
        notesStore = notesStore.filter((n) => !(n.id === noteId && n.userId === userId));
        return notesStore.length < before;
      },
    );

    // Mind maps
    vi.spyOn(aiRepository, 'createMindMap').mockImplementation(async (params: any) => {
      const now = new Date();
      const row = {
        id: `map_${mindMapsStore.length + 1}`,
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        rootNodeJson: params.rootNode,
        modelUsed: params.modelUsed ?? null,
        createdAt: now,
        updatedAt: now,
      };
      mindMapsStore.push(row);
      return row;
    });

    vi.spyOn(aiRepository, 'listMindMapsForUser').mockImplementation(async (userId: string) => {
      const items = mindMapsStore.filter((m) => m.userId === userId);
      return { items, total: items.length };
    });

    vi.spyOn(aiRepository, 'findMindMapForUser').mockImplementation(
      async (id: string, userId: string) =>
        mindMapsStore.find((m) => m.id === id && m.userId === userId) ?? null,
    );

    vi.spyOn(aiRepository, 'updateMindMapRoot').mockImplementation(
      async (id: string, userId: string, rootNode: any) => {
        const map = mindMapsStore.find((m) => m.id === id && m.userId === userId);
        if (!map) return null;
        map.rootNodeJson = rootNode;
        map.updatedAt = new Date();
        return map;
      },
    );

    vi.spyOn(aiRepository, 'deleteMindMap').mockImplementation(async (id: string, userId: string) => {
      const before = mindMapsStore.length;
      mindMapsStore = mindMapsStore.filter((m) => !(m.id === id && m.userId === userId));
      return mindMapsStore.length < before;
    });

    // Flashcards
    vi.spyOn(aiRepository, 'createFlashcardDeck').mockImplementation(async (params: any) => {
      const now = new Date();
      const deckId = `deck_${decksStore.length + 1}`;
      const row = {
        id: deckId,
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        description: params.description ?? null,
        difficulty: params.difficulty,
        cardCount: params.cards.length,
        createdAt: now,
        updatedAt: now,
        cards: params.cards.map((c: any, idx: number) => ({
          id: `card_${deckId}_${idx + 1}`,
          deckId,
          userId: params.userId,
          frontQuestion: c.frontQuestion,
          backAnswer: c.backAnswer,
          topicName: c.topicName ?? null,
          subjectName: c.subjectName ?? null,
          difficulty: c.difficulty,
          explanation: c.explanation ?? null,
          sourceReference: c.sourceReference ?? null,
          masteryStatus: FlashcardMasteryStatus.NEW,
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: null,
          lastReviewedAt: null,
          createdAt: now,
          updatedAt: now,
        })),
      };
      decksStore.push(row);
      return row;
    });

    vi.spyOn(aiRepository, 'listFlashcardDecksForUser').mockImplementation(async (userId: string) => {
      const items = decksStore.filter((d) => d.userId === userId);
      return { items, total: items.length };
    });

    vi.spyOn(aiRepository, 'findFlashcardDeckForUser').mockImplementation(
      async (id: string, userId: string) =>
        decksStore.find((d) => d.id === id && d.userId === userId) ?? null,
    );

    vi.spyOn(aiRepository, 'findFlashcardForUser').mockImplementation(
      async (cardId: string, userId: string) => {
        for (const deck of decksStore) {
          if (deck.userId !== userId) continue;
          const card = deck.cards.find((c: any) => c.id === cardId);
          if (card) return card;
        }
        return null;
      },
    );

    vi.spyOn(aiRepository, 'updateFlashcardMastery').mockImplementation(
      async (cardId: string, userId: string, update: any) => {
        for (const deck of decksStore) {
          if (deck.userId !== userId) continue;
          const card = deck.cards.find((c: any) => c.id === cardId);
          if (card) {
            Object.assign(card, update, { updatedAt: new Date() });
            return card;
          }
        }
        return null;
      },
    );

    vi.spyOn(aiRepository, 'deleteFlashcardDeck').mockImplementation(
      async (id: string, userId: string) => {
        const before = decksStore.length;
        decksStore = decksStore.filter((d) => !(d.id === id && d.userId === userId));
        return decksStore.length < before;
      },
    );

    // Quizzes
    vi.spyOn(aiRepository, 'createGeneratedQuiz').mockImplementation(async (params: any) => {
      const now = new Date();
      const quizId = `quiz_${quizzesStore.length + 1}`;
      const row = {
        id: quizId,
        userId: params.userId,
        resourceId: params.resourceId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        questionType: params.questionType,
        difficulty: params.difficulty,
        questionCount: params.questions.length,
        isAiGenerated: true,
        lastScore: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        questions: params.questions.map((q: any, idx: number) => ({
          id: `q_${quizId}_${idx + 1}`,
          quizId,
          userId: params.userId,
          questionType: q.questionType,
          difficulty: q.difficulty,
          stem: q.stem,
          optionsJson: q.options ?? null,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          sourceReference: q.sourceReference ?? null,
          isAiGenerated: true,
          userAnswer: null,
          isCorrect: null,
          sortOrder: idx,
          createdAt: now,
          updatedAt: now,
        })),
      };
      quizzesStore.push(row);
      return row;
    });

    vi.spyOn(aiRepository, 'listGeneratedQuizzesForUser').mockImplementation(async (userId: string) => {
      const items = quizzesStore.filter((q) => q.userId === userId);
      return { items, total: items.length };
    });

    vi.spyOn(aiRepository, 'findGeneratedQuizForUser').mockImplementation(
      async (quizId: string, userId: string) =>
        quizzesStore.find((q) => q.id === quizId && q.userId === userId) ?? null,
    );

    vi.spyOn(aiRepository, 'recordQuizSubmission').mockImplementation(async (params: any) => {
      const quiz = quizzesStore.find(
        (q) => q.id === params.quizId && q.userId === params.userId,
      );
      for (const u of params.updates) {
        const q = quiz.questions.find((item: any) => item.id === u.questionId);
        if (q) {
          q.userAnswer = u.userAnswer;
          q.isCorrect = u.isCorrect;
        }
      }
      quiz.lastScore = params.scorePercent;
      quiz.completedAt = new Date();
      return quiz;
    });

    vi.spyOn(aiRepository, 'deleteGeneratedQuiz').mockImplementation(
      async (quizId: string, userId: string) => {
        const before = quizzesStore.length;
        quizzesStore = quizzesStore.filter(
          (q) => !(q.id === quizId && q.userId === userId),
        );
        return quizzesStore.length < before;
      },
    );

    // Revision
    vi.spyOn(aiRepository, 'listRevisionItemsForUser').mockImplementation(async (userId: string) =>
      revisionStore.filter((r) => r.userId === userId),
    );

    vi.spyOn(aiRepository, 'createRevisionItems').mockImplementation(
      async (userId: string, items: any[]) => {
        const now = new Date();
        const created = items.map((item) => {
          const row = {
            id: `rev_${revisionStore.length + 1}`,
            userId,
            resourceId: item.resourceId ?? null,
            subjectId: item.subjectId ?? null,
            topicId: item.topicId ?? null,
            itemType: item.itemType ?? RevisionItemType.CONCEPT,
            title: item.title,
            summary: item.summary,
            sourceReference: item.sourceReference ?? null,
            priorityScore: item.priorityScore ?? 70,
            status: RevisionItemStatus.DUE,
            nextReviewAt: new Date(now.getTime() + 86400000),
            createdAt: now,
            updatedAt: now,
          };
          revisionStore.push(row);
          return row;
        });
        return created;
      },
    );

    vi.spyOn(aiRepository, 'updateRevisionItemStatus').mockImplementation(
      async (itemId: string, userId: string, status: RevisionItemStatus) => {
        const item = revisionStore.find((r) => r.id === itemId && r.userId === userId);
        if (!item) return null;
        item.status = status;
        return item;
      },
    );

    vi.spyOn(aiRepository, 'getRevisionSignalsForUser').mockImplementation(async () => ({
      revisionFlashcards: [],
      incorrectQuestions: [],
    }));
  });

  it('allows loginless guest access with isolated device header and honestly reports unconfigured providers with 503', async () => {
    const prevGeminiKey = env.ai.geminiApiKey;
    const prevGroqKey = env.ai.groqApiKey;
    const prevOpenRouterKey = env.ai.openrouterApiKey;
    (env.ai as { geminiApiKey: string | undefined }).geminiApiKey = undefined;
    (env.ai as { groqApiKey: string | undefined }).groqApiKey = undefined;
    (env.ai as { openrouterApiKey: string | undefined }).openrouterApiKey = undefined;
    try {
      const guestStatus = await request(app)
        .get('/api/v1/ai/status')
        .set('X-Device-Id', 'web_test_device_ai_status_123456');
      expect(guestStatus.status).toBe(200);
      expect(guestStatus.body.data.configured).toBe(false);

      const statusRes = await request(app)
        .get('/api/v1/ai/status')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.configured).toBe(false);
      expect(statusRes.body.data.provider).toBe('gemini');

      const askRes = await request(app)
        .post('/api/v1/ai/tutor/ask')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ question: 'Explain Carnot cycle step by step' });
      expect(askRes.status).toBe(503);
      expect(askRes.body.error.code).toBe('AI_NOT_CONFIGURED');
    } finally {
      (env.ai as { geminiApiKey: string | undefined }).geminiApiKey = prevGeminiKey;
      (env.ai as { groqApiKey: string | undefined }).groqApiKey = prevGroqKey;
      (env.ai as { openrouterApiKey: string | undefined }).openrouterApiKey = prevOpenRouterKey;
    }
  });

  it('supports AI Doubt Tutor Q&A, follow-ups, search, saving, bookmarking, and user isolation', async () => {
    vi.spyOn(aiProvider, 'generateText').mockResolvedValueOnce({
      text: '### Step-by-Step Solution\nDelta U = Q - W describes energy conservation [Thermodynamics Lecture Notes, Page 1].',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 120,
      outputTokens: 60,
      latencyMs: 250,
    });

    const firstAsk = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        question: 'Explain the First Law of Thermodynamics',
        resourceId: 'res_physics_1',
        explanationLevel: 'BEGINNER',
        learningCategory: 'COMPETITIVE',
        explanationStyle: 'STEP_BY_STEP',
        saveConversation: true,
      });

    expect(firstAsk.status).toBe(201);
    const conv = firstAsk.body.data.conversation;
    expect(conv.isSaved).toBe(true);
    expect(conv.messages).toHaveLength(2);
    expect(conv.messages[1].citations[0].pageNumber).toBe(1);

    // Follow-up action (MATH_STEPS uses reasoning model)
    const textSpy = vi.spyOn(aiProvider, 'generateText').mockResolvedValueOnce({
      text: 'Using dU = dQ - P dV step-by-step integration...',
      providerUsed: 'gemini',
      modelUsed: env.ai.reasoningModel,
      inputTokens: 160,
      outputTokens: 80,
      latencyMs: 320,
    });

    const followUp = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        conversationId: conv.id,
        question: 'Show the mathematical derivation',
        followUpAction: 'MATH_STEPS',
      });
    expect(followUp.status).toBe(201);
    expect(textSpy).toHaveBeenCalledWith(
      expect.objectContaining({ model: env.ai.reasoningModel }),
    );
    expect(followUp.body.data.conversation.messages).toHaveLength(4);

    // Bookmark assistant message & search conversations
    const assistantMsgId = followUp.body.data.conversation.messages[1].id;
    const bmRes = await request(app)
      .patch(`/api/v1/ai/messages/${assistantMsgId}/bookmark`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isBookmarked: true });
    expect(bmRes.status).toBe(200);

    const searchRes = await request(app)
      .get('/api/v1/ai/conversations?search=Thermodynamics&savedOnly=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    // Student B cannot access Student A conversation
    const crossUser = await request(app)
      .get(`/api/v1/ai/conversations/${conv.id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossUser.status).toBe(404);
  });

  it('generates AI Notes from extracted PDF content, edits, and regenerates a single section', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        title: 'Thermodynamics Formula & Core Notes',
        sections: [
          {
            id: 'sec-1',
            heading: 'First Law of Thermodynamics',
            body: 'Energy conservation equation: $\\Delta U = Q - W$.',
            sourceBacked: true,
            pageRefs: [1],
          },
          {
            id: 'sec-2',
            heading: 'Carnot Efficiency',
            body: 'Maximum efficiency $\\eta = 1 - T_c / T_h$.',
            sourceBacked: true,
            pageRefs: [2],
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 200,
      outputTokens: 150,
      latencyMs: 310,
    });

    const genRes = await request(app)
      .post('/api/v1/ai/notes/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        resourceId: 'res_physics_1',
        noteFormat: NoteOutputFormat.FORMULA_SHEET,
      });

    expect(genRes.status).toBe(201);
    const note = genRes.body.data.note;
    expect(note.sections).toHaveLength(2);
    expect(note.contentMarkdown).toContain('First Law of Thermodynamics');

    // Regenerate sec-2 only
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        heading: 'Carnot Cycle & Kelvin Efficiency',
        body: 'Refined derivation with Kelvin temperature limits T_c and T_h.',
        pageRefs: [2],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 140,
      outputTokens: 90,
      latencyMs: 210,
    });

    const regenRes = await request(app)
      .post(`/api/v1/ai/notes/${note.id}/regenerate-section`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sectionId: 'sec-2',
        instruction: 'Mention Kelvin scale explicitly',
      });
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.note.sections[0].heading).toBe('First Law of Thermodynamics');
    expect(regenRes.body.data.note.sections[1].heading).toBe('Carnot Cycle & Kelvin Efficiency');
  });

  it('generates Mind Maps and regenerates an individual branch while preserving siblings', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        title: 'Thermodynamics Concept Tree',
        rootNode: {
          id: 'root',
          label: 'Thermodynamics',
          nodeType: 'ROOT',
          children: [
            {
              id: 'b1',
              label: 'First Law',
              nodeType: 'SUBTOPIC',
              formula: 'dU = dQ - dW',
              children: [],
            },
            {
              id: 'b2',
              label: 'Carnot Cycle',
              nodeType: 'SUBTOPIC',
              children: [],
            },
          ],
        },
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 150,
      outputTokens: 120,
      latencyMs: 240,
    });

    const mapRes = await request(app)
      .post('/api/v1/ai/mind-maps/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ resourceId: 'res_physics_1', maxDepth: 3 });

    expect(mapRes.status).toBe(201);
    const mapId = mapRes.body.data.mindMap.id;

    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        id: 'b2',
        label: 'Carnot Heat Engine',
        nodeType: 'SUBTOPIC',
        formula: 'eta = 1 - Tc/Th',
        children: [
          {
            id: 'b2-1',
            label: 'Isothermal Expansion',
            nodeType: 'CONCEPT',
            children: [],
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 110,
      outputTokens: 90,
      latencyMs: 180,
    });

    const branchRes = await request(app)
      .post(`/api/v1/ai/mind-maps/${mapId}/regenerate-branch`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ nodeId: 'b2', instruction: 'Add cycle processes' });

    expect(branchRes.status).toBe(200);
    const root = branchRes.body.data.mindMap.rootNode;
    expect(root.children[0].label).toBe('First Law');
    expect(root.children[1].label).toBe('Carnot Heat Engine');
    expect(root.children[1].children).toHaveLength(1);
  });

  it('generates Flashcard Decks and updates SM-2 spaced repetition mastery', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        title: 'Thermodynamics Recall Deck',
        description: 'Core equations and efficiency rules',
        cards: [
          {
            frontQuestion: 'State the First Law equation for a closed system.',
            backAnswer: 'Delta U = Q - W',
            topicName: 'First Law',
            subjectName: 'Physics',
            difficulty: DifficultyLevel.MEDIUM,
            explanation: 'Heat added minus work done by system equals internal energy change.',
            sourceReference: 'Thermodynamics Lecture Notes, Page 1',
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 130,
      outputTokens: 110,
      latencyMs: 210,
    });

    const deckRes = await request(app)
      .post('/api/v1/ai/flashcards/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ resourceId: 'res_physics_1', cardCount: 5 });

    expect(deckRes.status).toBe(201);
    const card = deckRes.body.data.deck.cards[0];
    expect(card.masteryStatus).toBe('NEW');

    const knownRes = await request(app)
      .patch(`/api/v1/ai/flashcards/${card.id}/mastery`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ masteryStatus: 'KNOWN', quality: 5 });
    expect(knownRes.status).toBe(200);
    expect(knownRes.body.data.card.masteryStatus).toBe('KNOWN');
    expect(knownRes.body.data.card.intervalDays).toBe(1);
    expect(knownRes.body.data.card.repetitions).toBe(1);
  });

  it('generates AI Practice Quizzes tagged isAiGenerated=true, grades answers, and feeds weak RevisionItems', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        title: 'Thermodynamics Practice Quiz',
        questions: [
          {
            questionType: AIQuizQuestionType.MCQ_SINGLE,
            difficulty: DifficultyLevel.MEDIUM,
            stem: 'What is Carnot efficiency if Th = 600K and Tc = 300K?',
            options: [
              { key: 'A', text: '25%' },
              { key: 'B', text: '50%' },
              { key: 'C', text: '75%' },
              { key: 'D', text: '100%' },
            ],
            correctAnswer: 'B',
            explanation: 'eta = 1 - 300/600 = 0.5 = 50%.',
            sourceReference: 'Page 2',
          },
          {
            questionType: AIQuizQuestionType.NUMERICAL,
            difficulty: DifficultyLevel.EASY,
            stem: 'If Q = 500J and W = 200J, compute Delta U in Joules.',
            options: null,
            correctAnswer: '300',
            explanation: 'Delta U = Q - W = 500 - 200 = 300 J.',
            sourceReference: 'Page 1',
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 180,
      outputTokens: 160,
      latencyMs: 260,
    });

    const quizRes = await request(app)
      .post('/api/v1/ai/quizzes/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        resourceId: 'res_physics_1',
        questionType: 'MIXED',
        questionCount: 2,
      });

    expect(quizRes.status).toBe(201);
    const quiz = quizRes.body.data.quiz;
    expect(quiz.isAiGenerated).toBe(true);
    expect(quiz.questions).toHaveLength(2);

    const submitRes = await request(app)
      .post(`/api/v1/ai/quizzes/${quiz.id}/submit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        answers: [
          { questionId: quiz.questions[0].id, answer: 'B' },
          { questionId: quiz.questions[1].id, answer: '999' },
        ],
      });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.quiz.lastScore).toBe(50);

    // Wrong answer automatically populated weak topic RevisionItem
    const revRes = await request(app)
      .get('/api/v1/ai/revision')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.items).toHaveLength(1);
    expect(revRes.body.data.items[0].itemType).toBe('WEAK_TOPIC');

    const revUpdate = await request(app)
      .patch(`/api/v1/ai/revision/${revRes.body.data.items[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'MASTERED' });
    expect(revUpdate.status).toBe(200);
    expect(revUpdate.body.data.item.status).toBe('MASTERED');
  });

  it('grounds Document Chat in retrieved chunks with citations and handles unextracted or unauthorized docs honestly', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        answer: 'According to Page 2, maximum efficiency is eta = 1 - Tc / Th.',
        insufficientSource: false,
        citations: [
          {
            resourceId: 'res_physics_1',
            resourceTitle: 'Thermodynamics Lecture Notes',
            pageNumber: 2,
            snippet: 'Carnot efficiency eta = 1 - Tc / Th',
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 170,
      outputTokens: 90,
      latencyMs: 220,
    });

    const chatRes = await request(app)
      .post('/api/v1/ai/document-chat/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        resourceIds: ['res_physics_1'],
        question: 'What is the formula for Carnot efficiency?',
      });

    expect(chatRes.status).toBe(201);
    expect(chatRes.body.data.insufficientSource).toBe(false);
    const messages = chatRes.body.data.conversation.messages;
    expect(messages[1].citations[0].pageNumber).toBe(2);

    // Empty extracted content returns honest insufficientSource without calling AI
    const generateSpy = vi.spyOn(aiProvider, 'generateStructured');
    const emptyDocRes = await request(app)
      .post('/api/v1/ai/document-chat/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        resourceIds: ['res_empty_1'],
        question: 'Summarize chapter 1',
      });
    expect(emptyDocRes.status).toBe(201);
    expect(emptyDocRes.body.data.insufficientSource).toBe(true);
    expect(generateSpy).not.toHaveBeenCalled();

    // Student B cannot query Student A's resource
    const crossDoc = await request(app)
      .post('/api/v1/ai/document-chat/ask')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        resourceIds: ['res_physics_1'],
        question: 'Read private notes',
      });
    expect(crossDoc.status).toBe(404);
  });

  it('enforces daily AI request limit cleanly with 429 RATE_LIMITED', async () => {
    usageCount = env.ai.dailyRequestLimit;
    const limitedRes = await request(app)
      .post('/api/v1/ai/tutor/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: 'Another question beyond daily limit' });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe('RATE_LIMITED');
  });

  it('prepares a 7-day weekly test from studied and weak topics without login', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        title: 'Weekly Review: Electrochemistry & Weak Topics',
        questions: [
          {
            questionType: 'MCQ_SINGLE',
            difficulty: 'MEDIUM',
            stem: 'What does Nernst equation relate?',
            options: [
              { key: 'A', text: 'Cell potential and concentration' },
              { key: 'B', text: 'Pressure and volume' },
              { key: 'C', text: 'Mass and energy' },
              { key: 'D', text: 'Wave speed' },
            ],
            correctAnswer: 'A',
            explanation: 'Nernst relates electrode potential to ion concentrations.',
          },
        ],
      },
      rawText: '{}',
      providerUsed: 'gemini',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 120,
      outputTokens: 180,
      latencyMs: 250,
    });

    const weeklyRes = await request(app)
      .post('/api/v1/ai/weekly-test/prepare')
      .set('X-Device-Id', 'web_device_weekly_test_123456')
      .send({
        studiedTopics: ['Electrochemistry', 'Chemical Kinetics'],
        weakTopics: ['Nernst Equation'],
        questionCount: 5,
      });

    expect(weeklyRes.status).toBe(201);
    expect(weeklyRes.body.data.quiz.title).toContain('Weekly');
    expect(weeklyRes.body.data.quiz.questions).toHaveLength(1);
  });
});
