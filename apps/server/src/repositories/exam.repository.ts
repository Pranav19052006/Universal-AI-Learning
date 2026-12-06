import {
  DifficultyLevel,
  DppKind,
  IncorrectSourceType,
  LearnerCategory,
  MockTestKind,
  Prisma,
  QuestionType,
  QuestionVerificationStatus,
  ReviewStatus,
  SessionExecutionStatus,
  TestAttemptStatus,
} from '@prisma/client';
import type {
  ConfigurableExamDTO,
  DailyPracticeSetDTO,
  ExamQuestionType,
  IncorrectQuestionDTO,
  MockTestDTO,
  QuestionBookmarkDTO,
  QuestionCollectionDTO,
  QuestionDTO,
  QuestionGenerationBatchDTO,
  QuestionGeneratorDifficultyMode,
  QuestionGeneratorFocusMode,
  QuestionGeneratorSourceMode,
  QuestionOptionDTO,
  TestAttemptDTO,
  TestResponseDTO,
  TestResultReportDTO,
} from '@universal-ai-learning/shared';
import { prisma } from '../config/database';

function parseStringArray(val: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(val) ? (val as unknown[]).map((x) => String(x)) : [];
}

function parseJsonObject<T>(val: Prisma.JsonValue | null | undefined, fallback: T): T {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as unknown as T)
    : fallback;
}

export const questionWithRelationsInclude = {
  exam: true,
  subject: true,
  chapter: true,
  topic: true,
  options: { orderBy: { sortOrder: 'asc' as const } },
  source: true,
  verification: true,
} as const;

export type QuestionWithRelations = Prisma.QuestionGetPayload<{
  include: typeof questionWithRelationsInclude;
}>;

export function mapQuestionDTO(
  row: QuestionWithRelations,
  options?: { includeAnswers?: boolean; bookmarkedIds?: Set<string> },
): QuestionDTO {
  const includeAnswers = options?.includeAnswers ?? true;
  const fallbackOptions = Array.isArray(row.optionsJson)
    ? (row.optionsJson as Array<{ key?: string; optionKey?: string; text?: string; optionText?: string }>).map(
        (o) => ({
          optionKey: o.optionKey ?? o.key ?? '',
          optionText: o.optionText ?? o.text ?? '',
        }),
      )
    : [];

  const mappedOptions: QuestionOptionDTO[] =
    row.options.length > 0
      ? row.options.map((o) => ({
          id: o.id,
          optionKey: o.optionKey,
          optionText: o.optionText,
          ...(includeAnswers ? { isCorrect: o.isCorrect } : {}),
        }))
      : fallbackOptions;

  return {
    id: row.id,
    examId: row.examId,
    examName: row.exam?.name ?? null,
    subjectId: row.subjectId,
    subjectName: row.subject?.name ?? null,
    chapterId: row.chapterId,
    chapterTitle: row.chapter?.title ?? null,
    topicId: row.topicId,
    topicTitle: row.topic?.title ?? null,
    subtopic: row.subtopic,
    customExamName: row.customExamName,
    customSubjectName: row.customSubjectName,
    customChapters: parseStringArray(row.customChapterNamesJson),
    customTopicName: row.customTopicName,
    generationBatchId: row.generationBatchId,
    isFlaggedIncorrect: row.isFlaggedIncorrect,
    reportReason: row.reportReason,
    questionType: row.questionType as ExamQuestionType,
    difficulty: row.difficulty,
    stemMarkdown: row.stemMarkdown,
    options: mappedOptions,
    ...(includeAnswers
      ? {
          correctAnswerKey: row.correctAnswerKey,
          acceptedAnswers: parseStringArray(row.acceptedAnswersJson),
          explanationMarkdown: row.explanationMarkdown,
        }
      : {
          explanationMarkdown: null,
        }),
    marks: Number(row.marks),
    negativeMarks: Number(row.negativeMarks),
    recommendedTimeSeconds: row.recommendedTimeSeconds,
    isPyq: row.isPyq,
    pyqYear: row.pyqYear,
    isAiGenerated: row.isAiGenerated,
    verificationStatus: row.verificationStatus,
    reviewStatus: row.reviewStatus,
    source: row.source
      ? {
          sourceName: row.source.sourceName,
          examinationName: row.source.examinationName,
          year: row.source.year,
          shiftOrPaper: row.source.shiftOrPaper,
          attributionNote: row.source.attributionNote,
          isLicensedOrAuthorized: row.source.isLicensedOrAuthorized,
        }
      : null,
    isBookmarked: options?.bookmarkedIds?.has(row.id) ?? false,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapTestResponseDTO(row: {
  id: string;
  questionId: string;
  sectionId: string | null;
  selectedAnswer: string | null;
  isMarkedForReview: boolean;
  timeSpentSeconds: number;
  isCorrect: boolean | null;
  marksAwarded: Prisma.Decimal | number | null;
  aiEstimatedScore: Prisma.Decimal | number | null;
  isAiEstimated: boolean;
  evaluationNote: string | null;
}): TestResponseDTO {
  return {
    id: row.id,
    questionId: row.questionId,
    sectionId: row.sectionId,
    selectedAnswer: row.selectedAnswer,
    isMarkedForReview: row.isMarkedForReview,
    timeSpentSeconds: row.timeSpentSeconds,
    isCorrect: row.isCorrect,
    marksAwarded: row.marksAwarded !== null ? Number(row.marksAwarded) : null,
    aiEstimatedScore: row.aiEstimatedScore !== null ? Number(row.aiEstimatedScore) : null,
    isAiEstimated: row.isAiEstimated,
    evaluationNote: row.evaluationNote,
  };
}

export function mapTestResultReportDTO(row: {
  id: string;
  attemptId: string;
  totalScore: Prisma.Decimal | number;
  maxScore: Prisma.Decimal | number;
  accuracyPercent: Prisma.Decimal | number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  hasAiEstimatedSubjective: boolean;
  topicBreakdownJson: Prisma.JsonValue | null;
  subjectBreakdownJson: Prisma.JsonValue | null;
  completedAt: Date;
}): TestResultReportDTO {
  const totalScore = Number(row.totalScore);
  const maxScore = Number(row.maxScore);
  const percentageScore =
    maxScore > 0 ? Number(Math.max(0, (totalScore / maxScore) * 100).toFixed(2)) : 0;
  const topicBreakdown = Array.isArray(row.topicBreakdownJson)
    ? (row.topicBreakdownJson as unknown as TestResultReportDTO['topicBreakdown'])
    : [];
  const subjectBreakdown = Array.isArray(row.subjectBreakdownJson)
    ? (row.subjectBreakdownJson as unknown as TestResultReportDTO['subjectBreakdown'])
    : [];
  const chapterBreakdown = topicBreakdown.map((item) => ({
    chapterTitle: item.topicName,
    correct: item.correct,
    total: item.total,
    accuracyPercent: item.accuracyPercent,
  }));
  const weakTopics = topicBreakdown
    .filter((item) => item.accuracyPercent < 70)
    .map((item) => item.topicName);
  const recommendedActions =
    weakTopics.length > 0
      ? [
          `Revise weak chapters/topics (${weakTopics.slice(0, 3).join(', ')}) in Revision Centre`,
          'Generate targeted Short Notes or Mind Maps for missed concepts',
          'Attempt a focused 10-question practice quiz after revising mistakes',
        ]
      : [
          'Strong performance across all tested chapters!',
          'Try a timed full-syllabus Mock Exam or increase difficulty to HARD',
        ];

  return {
    id: row.id,
    attemptId: row.attemptId,
    totalScore,
    maxScore,
    percentageScore,
    accuracyPercent: Number(row.accuracyPercent),
    correctCount: row.correctCount,
    incorrectCount: row.incorrectCount,
    unansweredCount: row.unansweredCount,
    hasAiEstimatedSubjective: row.hasAiEstimatedSubjective,
    topicBreakdown,
    subjectBreakdown,
    chapterBreakdown,
    weakTopics,
    recommendedActions,
    completedAt: row.completedAt.toISOString(),
  };
}

export class ExamRepository {
  // Configurable Exams
  async listConfigurableExams(category?: LearnerCategory, search?: string): Promise<ConfigurableExamDTO[]> {
    const exams = await prisma.exam.findMany({
      where: {
        isActive: true,
        ...(category ? { category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { conductingBody: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        subjects: { orderBy: { sortOrder: 'asc' } },
        examSubjects: {
          include: { subject: true },
          orderBy: { sortOrder: 'asc' },
        },
        examSections: {
          include: { subject: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    return exams.map((exam) => {
      const cfg = parseJsonObject<Record<string, unknown>>(exam.configJson, {});
      const subjectsMap = new Map<
        string,
        { id: string; code: string; name: string; weightagePercent: number | null }
      >();
      for (const s of exam.subjects) {
        subjectsMap.set(s.id, { id: s.id, code: s.code, name: s.name, weightagePercent: null });
      }
      for (const es of exam.examSubjects) {
        subjectsMap.set(es.subject.id, {
          id: es.subject.id,
          code: es.subject.code,
          name: es.subject.name,
          weightagePercent: es.weightagePercent !== null ? Number(es.weightagePercent) : null,
        });
      }

      return {
        id: exam.id,
        code: exam.code,
        name: exam.name,
        category: exam.category,
        conductingBody: exam.conductingBody,
        syllabusVersion: String(cfg.syllabusVersion ?? '1.0'),
        durationMinutes: exam.durationMinutes,
        totalMarks: Number(exam.totalMarks),
        positiveMarks: Number(exam.positiveMarks),
        negativeMarks: Number(exam.negativeMarks),
        instructions: typeof cfg.instructions === 'string' ? cfg.instructions : null,
        distribution: cfg,
        subjects: Array.from(subjectsMap.values()),
        sections: exam.examSections.map((sec) => ({
          id: sec.id,
          title: sec.title,
          subjectId: sec.subjectId,
          subjectName: sec.subject?.name ?? null,
          questionCount: sec.questionCount,
          positiveMarks: Number(sec.positiveMarks),
          negativeMarks: Number(sec.negativeMarks),
          allowedQuestionTypes: parseStringArray(
            sec.allowedQuestionTypesJson,
          ) as ExamQuestionType[],
          sortOrder: sec.sortOrder,
        })),
      };
    });
  }

  async findExamConfigById(examId: string): Promise<ConfigurableExamDTO | null> {
    const all = await this.listConfigurableExams();
    return all.find((e) => e.id === examId) ?? null;
  }

  async upsertExamConfig(params: {
    code: string;
    name: string;
    category: LearnerCategory;
    conductingBody?: string | null;
    syllabusVersion: string;
    durationMinutes: number;
    totalMarks: number;
    positiveMarks: number;
    negativeMarks: number;
    instructions?: string | null;
    sections?: Array<{
      title: string;
      subjectId?: string | null;
      questionCount: number;
      positiveMarks: number;
      negativeMarks: number;
      allowedQuestionTypes: string[];
    }>;
  }): Promise<ConfigurableExamDTO> {
    const cfg = {
      syllabusVersion: params.syllabusVersion,
      instructions: params.instructions ?? null,
    };

    const exam = await prisma.exam.upsert({
      where: { code: params.code },
      update: {
        name: params.name,
        category: params.category,
        conductingBody: params.conductingBody ?? null,
        durationMinutes: params.durationMinutes,
        totalMarks: new Prisma.Decimal(params.totalMarks),
        positiveMarks: new Prisma.Decimal(params.positiveMarks),
        negativeMarks: new Prisma.Decimal(params.negativeMarks),
        configJson: cfg,
      },
      create: {
        code: params.code,
        name: params.name,
        category: params.category,
        conductingBody: params.conductingBody ?? null,
        durationMinutes: params.durationMinutes,
        totalMarks: new Prisma.Decimal(params.totalMarks),
        positiveMarks: new Prisma.Decimal(params.positiveMarks),
        negativeMarks: new Prisma.Decimal(params.negativeMarks),
        configJson: cfg,
      },
    });

    if (params.sections) {
      await prisma.examSection.deleteMany({ where: { examId: exam.id } });
      if (params.sections.length > 0) {
        await prisma.examSection.createMany({
          data: params.sections.map((s, idx) => ({
            examId: exam.id,
            subjectId: s.subjectId ?? null,
            title: s.title,
            questionCount: s.questionCount,
            positiveMarks: new Prisma.Decimal(s.positiveMarks),
            negativeMarks: new Prisma.Decimal(s.negativeMarks),
            allowedQuestionTypesJson: s.allowedQuestionTypes,
            sortOrder: idx,
          })),
        });
      }
    }

    const updated = await this.findExamConfigById(exam.id);
    if (!updated) throw new Error('Failed to retrieve upserted exam config');
    return updated;
  }

  // Question Bank & PYQ
  async createQuestion(params: {
    userId?: string | null;
    examId?: string | null;
    subjectId?: string | null;
    chapterId?: string | null;
    topicId?: string | null;
    subtopic?: string | null;
    customExamName?: string | null;
    customSubjectName?: string | null;
    customChapters?: string[];
    customTopicName?: string | null;
    generationBatchId?: string | null;
    questionType: QuestionType;
    difficulty: DifficultyLevel;
    stemMarkdown: string;
    options: Array<{ optionKey: string; optionText: string; isCorrect: boolean }>;
    correctAnswerKey: string;
    acceptedAnswers?: string[];
    explanationMarkdown?: string | null;
    marks: number;
    negativeMarks: number;
    recommendedTimeSeconds: number;
    isPyq: boolean;
    pyqYear?: number | null;
    isAiGenerated: boolean;
    verificationStatus: QuestionVerificationStatus;
    reviewStatus?: ReviewStatus;
    source?: {
      sourceName: string;
      examinationName: string;
      year?: number | null;
      shiftOrPaper?: string | null;
      attributionNote?: string | null;
      isLicensedOrAuthorized: boolean;
    } | null;
  }): Promise<QuestionWithRelations> {
    return prisma.question.create({
      data: {
        createdByUserId: params.userId ?? null,
        examId: params.examId ?? null,
        subjectId: params.subjectId ?? null,
        chapterId: params.chapterId ?? null,
        topicId: params.topicId ?? null,
        subtopic: params.subtopic ?? null,
        customExamName: params.customExamName ?? null,
        customSubjectName: params.customSubjectName ?? null,
        customChapterNamesJson: params.customChapters ?? [],
        customTopicName: params.customTopicName ?? null,
        generationBatchId: params.generationBatchId ?? null,
        questionType: params.questionType,
        difficulty: params.difficulty,
        stemMarkdown: params.stemMarkdown,
        optionsJson: params.options.map((o) => ({
          key: o.optionKey,
          text: o.optionText,
        })),
        correctAnswerKey: params.correctAnswerKey,
        acceptedAnswersJson: params.acceptedAnswers ?? [],
        explanationMarkdown: params.explanationMarkdown ?? null,
        marks: new Prisma.Decimal(params.marks),
        negativeMarks: new Prisma.Decimal(params.negativeMarks),
        recommendedTimeSeconds: params.recommendedTimeSeconds,
        isPyq: params.isPyq,
        pyqYear: params.pyqYear ?? null,
        isAiGenerated: params.isAiGenerated,
        verificationStatus: params.verificationStatus,
        reviewStatus: params.reviewStatus ?? ReviewStatus.APPROVED,
        ...(params.options.length > 0
          ? {
              options: {
                create: params.options.map((opt, idx) => ({
                  optionKey: opt.optionKey,
                  optionText: opt.optionText,
                  isCorrect: opt.isCorrect,
                  sortOrder: idx,
                })),
              },
            }
          : {}),
        ...(params.source
          ? {
              source: {
                create: {
                  sourceName: params.source.sourceName,
                  examinationName: params.source.examinationName,
                  year: params.source.year ?? params.pyqYear ?? null,
                  shiftOrPaper: params.source.shiftOrPaper ?? null,
                  attributionNote: params.source.attributionNote ?? null,
                  isLicensedOrAuthorized: params.source.isLicensedOrAuthorized,
                },
              },
            }
          : {}),
        verification: {
          create: {
            status: params.verificationStatus,
            verifiedAt:
              params.verificationStatus === QuestionVerificationStatus.VERIFIED_PYQ
                ? new Date()
                : null,
          },
        },
      },
      include: questionWithRelationsInclude,
    });
  }

  async listQuestions(params: {
    examId?: string;
    subjectId?: string;
    chapterId?: string;
    topicId?: string;
    difficulty?: DifficultyLevel;
    questionType?: QuestionType;
    isPyq?: boolean;
    pyqYear?: number;
    verificationStatus?: QuestionVerificationStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const where: Prisma.QuestionWhereInput = {
      reviewStatus: { not: ReviewStatus.ARCHIVED },
      ...(params.examId ? { examId: params.examId } : {}),
      ...(params.subjectId ? { subjectId: params.subjectId } : {}),
      ...(params.chapterId ? { chapterId: params.chapterId } : {}),
      ...(params.topicId ? { topicId: params.topicId } : {}),
      ...(params.difficulty ? { difficulty: params.difficulty } : {}),
      ...(params.questionType ? { questionType: params.questionType } : {}),
      ...(params.isPyq !== undefined ? { isPyq: params.isPyq } : {}),
      ...(params.pyqYear ? { pyqYear: params.pyqYear } : {}),
      ...(params.verificationStatus ? { verificationStatus: params.verificationStatus } : {}),
      ...(params.search
        ? {
            OR: [
              { stemMarkdown: { contains: params.search } },
              { subtopic: { contains: params.search } },
              {
                source: {
                  is: { examinationName: { contains: params.search } },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.question.findMany({
        where,
        orderBy: [{ isPyq: 'desc' }, { pyqYear: 'desc' }, { createdAt: 'desc' }],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: questionWithRelationsInclude,
      }),
      prisma.question.count({ where }),
    ]);

    return { items, total };
  }

  async findQuestionsByIds(ids: string[]): Promise<QuestionWithRelations[]> {
    if (ids.length === 0) return [];
    const rows = await prisma.question.findMany({
      where: { id: { in: ids } },
      include: questionWithRelationsInclude,
    });
    const map = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => map.get(id)).filter((x): x is QuestionWithRelations => Boolean(x));
  }

  async findQuestionById(id: string): Promise<QuestionWithRelations | null> {
    return prisma.question.findUnique({
      where: { id },
      include: questionWithRelationsInclude,
    });
  }

  // DPP Sets
  async createDppSet(params: {
    userId: string;
    examId?: string | null;
    title: string;
    dppKind: DppKind;
    subjectIds: string[];
    chapterIds: string[];
    difficulty: DifficultyLevel;
    timeLimitMinutes: number;
    dailyTargetCount: number;
    questionIds: string[];
  }) {
    return prisma.dailyPracticeSet.create({
      data: {
        userId: params.userId,
        examId: params.examId ?? null,
        title: params.title,
        dppKind: params.dppKind,
        subjectIdsJson: params.subjectIds,
        chapterIdsJson: params.chapterIds,
        difficulty: params.difficulty,
        questionCount: params.questionIds.length,
        timeLimitMinutes: params.timeLimitMinutes,
        dailyTargetCount: params.dailyTargetCount,
        status: SessionExecutionStatus.IN_PROGRESS,
        questions: {
          create: params.questionIds.map((qId, idx) => ({
            questionId: qId,
            sortOrder: idx,
          })),
        },
      },
      include: {
        exam: true,
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { question: { include: questionWithRelationsInclude } },
        },
      },
    });
  }

  async listDppSetsForUser(userId: string) {
    return prisma.dailyPracticeSet.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      include: {
        exam: true,
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { question: { include: questionWithRelationsInclude } },
        },
      },
    });
  }

  async findDppSetForUser(id: string, userId: string) {
    return prisma.dailyPracticeSet.findFirst({
      where: { id, userId },
      include: {
        exam: true,
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { question: { include: questionWithRelationsInclude } },
        },
      },
    });
  }

  async completeDppSet(params: {
    dppSetId: string;
    userId: string;
    score: number;
    maxScore: number;
    accuracyPercent: number;
    updates: Array<{ itemId: string; userAnswer: string; isCorrect: boolean; marksAwarded: number }>;
  }) {
    return prisma.$transaction(async (tx) => {
      for (const u of params.updates) {
        await tx.dailyPracticeQuestion.update({
          where: { id: u.itemId },
          data: {
            userAnswer: u.userAnswer,
            isCorrect: u.isCorrect,
            marksAwarded: new Prisma.Decimal(u.marksAwarded),
          },
        });
      }
      return tx.dailyPracticeSet.update({
        where: { id: params.dppSetId },
        data: {
          status: SessionExecutionStatus.COMPLETED,
          score: new Prisma.Decimal(params.score),
          maxScore: new Prisma.Decimal(params.maxScore),
          accuracyPercent: new Prisma.Decimal(params.accuracyPercent),
          completedAt: new Date(),
        },
        include: {
          exam: true,
          questions: {
            orderBy: { sortOrder: 'asc' },
            include: { question: { include: questionWithRelationsInclude } },
          },
        },
      });
    });
  }

  // Mock Tests & Attempts
  async createMockTest(params: {
    examId: string;
    createdByUserId?: string | null;
    title: string;
    testKind: MockTestKind;
    durationMinutes: number;
    totalMarks: number;
    instructions?: string | null;
    questionIds: string[];
    isAiGenerated: boolean;
    sections: Array<{
      title: string;
      subjectId?: string | null;
      questionCount: number;
      positiveMarks: number;
      negativeMarks: number;
    }>;
  }) {
    return prisma.mockTest.create({
      data: {
        examId: params.examId,
        createdByUserId: params.createdByUserId ?? null,
        title: params.title,
        testKind: params.testKind,
        durationMinutes: params.durationMinutes,
        totalMarks: new Prisma.Decimal(params.totalMarks),
        questionCount: params.questionIds.length,
        instructions: params.instructions ?? null,
        questionIdsJson: params.questionIds,
        isAiGenerated: params.isAiGenerated,
        isPublished: true,
        sections: {
          create: params.sections.map((s, idx) => ({
            title: s.title,
            subjectId: s.subjectId ?? null,
            questionCount: s.questionCount,
            positiveMarks: new Prisma.Decimal(s.positiveMarks),
            negativeMarks: new Prisma.Decimal(s.negativeMarks),
            sortOrder: idx,
          })),
        },
      },
      include: {
        exam: true,
        sections: { orderBy: { sortOrder: 'asc' } },
      },
    });
  }

  async listMockTests(examId?: string, testKind?: MockTestKind): Promise<MockTestDTO[]> {
    const rows = await prisma.mockTest.findMany({
      where: {
        isPublished: true,
        ...(examId ? { examId } : {}),
        ...(testKind ? { testKind } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        exam: true,
        sections: { orderBy: { sortOrder: 'asc' } },
      },
    });

    return rows.map((m) => ({
      id: m.id,
      examId: m.examId,
      examName: m.exam.name,
      title: m.title,
      testKind: m.testKind,
      durationMinutes: m.durationMinutes,
      totalMarks: Number(m.totalMarks),
      questionCount: m.questionCount,
      instructions: m.instructions,
      isAiGenerated: m.isAiGenerated,
      sections: m.sections.map((s) => ({
        id: s.id,
        title: s.title,
        subjectId: s.subjectId,
        questionCount: s.questionCount,
        positiveMarks: Number(s.positiveMarks),
        negativeMarks: Number(s.negativeMarks),
        sortOrder: s.sortOrder,
      })),
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async findMockTestById(id: string) {
    return prisma.mockTest.findUnique({
      where: { id },
      include: {
        exam: true,
        sections: { orderBy: { sortOrder: 'asc' } },
      },
    });
  }

  async createTestAttempt(params: {
    userId: string;
    examId: string;
    mockTestId?: string | null;
    title: string;
    endsAt: Date;
    maxScore: number;
    configSnapshot: TestAttemptDTO['configSnapshot'];
    questionIds: string[];
    sectionMap: Map<string, string | null>;
  }) {
    return prisma.testAttempt.create({
      data: {
        userId: params.userId,
        examId: params.examId,
        mockTestId: params.mockTestId ?? null,
        title: params.title,
        status: TestAttemptStatus.IN_PROGRESS,
        configSnapshotJson: params.configSnapshot as unknown as Prisma.InputJsonValue,
        endsAt: params.endsAt,
        maxScore: new Prisma.Decimal(params.maxScore),
        answersSnapshotJson: params.questionIds,
        responses: {
          create: params.questionIds.map((qId) => ({
            userId: params.userId,
            questionId: qId,
            sectionId: params.sectionMap.get(qId) ?? null,
            selectedAnswer: null,
            isMarkedForReview: false,
            timeSpentSeconds: 0,
          })),
        },
      },
      include: {
        exam: true,
        responses: true,
        result: true,
      },
    });
  }

  async listAttemptsForUser(userId: string) {
    return prisma.testAttempt.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      include: {
        exam: true,
        responses: true,
        result: true,
      },
    });
  }

  async findAttemptForUser(attemptId: string, userId: string) {
    return prisma.testAttempt.findFirst({
      where: { id: attemptId, userId },
      include: {
        exam: true,
        responses: true,
        result: true,
      },
    });
  }

  async upsertTestResponse(params: {
    attemptId: string;
    userId: string;
    questionId: string;
    sectionId?: string | null;
    selectedAnswer?: string | null;
    isMarkedForReview?: boolean;
    timeSpentSeconds?: number;
  }) {
    return prisma.testResponse.upsert({
      where: {
        attemptId_questionId: {
          attemptId: params.attemptId,
          questionId: params.questionId,
        },
      },
      update: {
        ...(params.selectedAnswer !== undefined ? { selectedAnswer: params.selectedAnswer } : {}),
        ...(params.isMarkedForReview !== undefined
          ? { isMarkedForReview: params.isMarkedForReview }
          : {}),
        ...(params.timeSpentSeconds !== undefined
          ? { timeSpentSeconds: params.timeSpentSeconds }
          : {}),
        ...(params.sectionId !== undefined ? { sectionId: params.sectionId } : {}),
      },
      create: {
        attemptId: params.attemptId,
        userId: params.userId,
        questionId: params.questionId,
        sectionId: params.sectionId ?? null,
        selectedAnswer: params.selectedAnswer ?? null,
        isMarkedForReview: params.isMarkedForReview ?? false,
        timeSpentSeconds: params.timeSpentSeconds ?? 0,
      },
    });
  }

  async finalizeAttemptEvaluation(params: {
    attemptId: string;
    userId: string;
    status: TestAttemptStatus;
    submittedAt: Date;
    totalScore: number;
    maxScore: number;
    accuracyPercent: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    hasAiEstimatedSubjective: boolean;
    topicBreakdown: TestResultReportDTO['topicBreakdown'];
    subjectBreakdown: TestResultReportDTO['subjectBreakdown'];
    responseEvaluations: Array<{
      questionId: string;
      isCorrect: boolean | null;
      marksAwarded: number;
      aiEstimatedScore?: number | null;
      isAiEstimated: boolean;
      evaluationNote?: string | null;
    }>;
  }) {
    return prisma.$transaction(async (tx) => {
      for (const ev of params.responseEvaluations) {
        await tx.testResponse.updateMany({
          where: {
            attemptId: params.attemptId,
            userId: params.userId,
            questionId: ev.questionId,
          },
          data: {
            isCorrect: ev.isCorrect,
            marksAwarded: new Prisma.Decimal(ev.marksAwarded),
            aiEstimatedScore:
              ev.aiEstimatedScore !== null && ev.aiEstimatedScore !== undefined
                ? new Prisma.Decimal(ev.aiEstimatedScore)
                : null,
            isAiEstimated: ev.isAiEstimated,
            evaluationNote: ev.evaluationNote ?? null,
          },
        });
      }

      await tx.testResult.upsert({
        where: { attemptId: params.attemptId },
        update: {
          totalScore: new Prisma.Decimal(params.totalScore),
          maxScore: new Prisma.Decimal(params.maxScore),
          accuracyPercent: new Prisma.Decimal(params.accuracyPercent),
          correctCount: params.correctCount,
          incorrectCount: params.incorrectCount,
          unansweredCount: params.unansweredCount,
          hasAiEstimatedSubjective: params.hasAiEstimatedSubjective,
          topicBreakdownJson: params.topicBreakdown as unknown as Prisma.InputJsonValue,
          subjectBreakdownJson: params.subjectBreakdown as unknown as Prisma.InputJsonValue,
          completedAt: params.submittedAt,
        },
        create: {
          attemptId: params.attemptId,
          userId: params.userId,
          totalScore: new Prisma.Decimal(params.totalScore),
          maxScore: new Prisma.Decimal(params.maxScore),
          accuracyPercent: new Prisma.Decimal(params.accuracyPercent),
          correctCount: params.correctCount,
          incorrectCount: params.incorrectCount,
          unansweredCount: params.unansweredCount,
          hasAiEstimatedSubjective: params.hasAiEstimatedSubjective,
          topicBreakdownJson: params.topicBreakdown as unknown as Prisma.InputJsonValue,
          subjectBreakdownJson: params.subjectBreakdown as unknown as Prisma.InputJsonValue,
          completedAt: params.submittedAt,
        },
      });

      return tx.testAttempt.update({
        where: { id: params.attemptId },
        data: {
          status: params.status,
          submittedAt: params.submittedAt,
          totalScore: new Prisma.Decimal(params.totalScore),
          maxScore: new Prisma.Decimal(params.maxScore),
          accuracyPercent: new Prisma.Decimal(params.accuracyPercent),
        },
        include: {
          exam: true,
          responses: true,
          result: true,
        },
      });
    });
  }

  // Bookmarks, Collections & Incorrect Questions
  async createCollection(userId: string, name: string, description?: string | null): Promise<QuestionCollectionDTO> {
    const row = await prisma.questionCollection.create({
      data: { userId, name, description: description ?? null },
      include: { _count: { select: { bookmarks: true } } },
    });
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      itemCount: row._count.bookmarks,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listCollectionsForUser(userId: string): Promise<QuestionCollectionDTO[]> {
    const rows = await prisma.questionCollection.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { bookmarks: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      itemCount: row._count.bookmarks,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async upsertBookmark(params: {
    userId: string;
    questionId: string;
    collectionId?: string | null;
    personalNote?: string | null;
  }): Promise<QuestionBookmarkDTO> {
    const row = await prisma.questionBookmark.upsert({
      where: {
        userId_questionId: {
          userId: params.userId,
          questionId: params.questionId,
        },
      },
      update: {
        ...(params.collectionId !== undefined ? { collectionId: params.collectionId } : {}),
        ...(params.personalNote !== undefined ? { personalNote: params.personalNote } : {}),
      },
      create: {
        userId: params.userId,
        questionId: params.questionId,
        collectionId: params.collectionId ?? null,
        personalNote: params.personalNote ?? null,
      },
      include: {
        question: { include: questionWithRelationsInclude },
      },
    });
    return {
      id: row.id,
      questionId: row.questionId,
      collectionId: row.collectionId,
      personalNote: row.personalNote,
      question: mapQuestionDTO(row.question, {
        includeAnswers: true,
        bookmarkedIds: new Set([row.questionId]),
      }),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listBookmarksForUser(userId: string): Promise<QuestionBookmarkDTO[]> {
    const rows = await prisma.questionBookmark.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        question: { include: questionWithRelationsInclude },
      },
    });
    const bookmarkedIds = new Set(rows.map((r) => r.questionId));
    return rows.map((row) => ({
      id: row.id,
      questionId: row.questionId,
      collectionId: row.collectionId,
      personalNote: row.personalNote,
      question: mapQuestionDTO(row.question, { includeAnswers: true, bookmarkedIds }),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async deleteBookmark(userId: string, questionId: string): Promise<boolean> {
    const result = await prisma.questionBookmark.deleteMany({
      where: { userId, questionId },
    });
    return result.count > 0;
  }

  async recordIncorrectQuestions(params: {
    userId: string;
    questionIds: string[];
    sourceType: IncorrectSourceType;
    attemptId?: string | null;
    dppSetId?: string | null;
  }): Promise<void> {
    for (const qId of params.questionIds) {
      await prisma.incorrectQuestion.upsert({
        where: {
          userId_questionId: { userId: params.userId, questionId: qId },
        },
        update: {
          timesMissed: { increment: 1 },
          lastMissedAt: new Date(),
          mastered: false,
          sourceType: params.sourceType,
          ...(params.attemptId ? { attemptId: params.attemptId } : {}),
          ...(params.dppSetId ? { dppSetId: params.dppSetId } : {}),
        },
        create: {
          userId: params.userId,
          questionId: qId,
          sourceType: params.sourceType,
          attemptId: params.attemptId ?? null,
          dppSetId: params.dppSetId ?? null,
          timesMissed: 1,
          lastMissedAt: new Date(),
          mastered: false,
        },
      });
    }
  }

  async listIncorrectQuestionsForUser(userId: string): Promise<IncorrectQuestionDTO[]> {
    const rows = await prisma.incorrectQuestion.findMany({
      where: { userId },
      orderBy: [{ mastered: 'asc' }, { lastMissedAt: 'desc' }],
      include: {
        question: { include: questionWithRelationsInclude },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      questionId: row.questionId,
      attemptId: row.attemptId,
      dppSetId: row.dppSetId,
      sourceType: row.sourceType,
      timesMissed: row.timesMissed,
      lastMissedAt: row.lastMissedAt.toISOString(),
      mastered: row.mastered,
      notes: row.notes,
      question: mapQuestionDTO(row.question, { includeAnswers: true }),
    }));
  }

  async updateIncorrectQuestion(
    userId: string,
    id: string,
    data: { mastered?: boolean; notes?: string | null },
  ): Promise<IncorrectQuestionDTO | null> {
    const existing = await prisma.incorrectQuestion.findFirst({
      where: { id, userId },
    });
    if (!existing) return null;
    const updated = await prisma.incorrectQuestion.update({
      where: { id },
      data: {
        ...(data.mastered !== undefined ? { mastered: data.mastered } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        question: { include: questionWithRelationsInclude },
      },
    });
    return {
      id: updated.id,
      questionId: updated.questionId,
      attemptId: updated.attemptId,
      dppSetId: updated.dppSetId,
      sourceType: updated.sourceType,
      timesMissed: updated.timesMissed,
      lastMissedAt: updated.lastMissedAt.toISOString(),
      mastered: updated.mastered,
      notes: updated.notes,
      question: mapQuestionDTO(updated.question, { includeAnswers: true }),
    };
  }

  async getAnalyticsDataForUser(userId: string) {
    const [attempts, dppSets, responses, incorrects] = await Promise.all([
      prisma.testAttempt.findMany({
        where: { userId, status: { not: TestAttemptStatus.IN_PROGRESS } },
        orderBy: { submittedAt: 'asc' },
        include: { result: true },
      }),
      prisma.dailyPracticeSet.findMany({
        where: { userId, status: SessionExecutionStatus.COMPLETED },
      }),
      prisma.testResponse.findMany({
        where: { userId, attempt: { status: { not: TestAttemptStatus.IN_PROGRESS } } },
        include: {
          question: {
            include: { subject: true, chapter: true, topic: true },
          },
        },
      }),
      this.listIncorrectQuestionsForUser(userId),
    ]);

    return { attempts, dppSets, responses, incorrects };
  }

  async createGenerationBatch(params: {
    userId: string;
    title: string;
    examName: string;
    subjectName: string;
    chapters: string[];
    topics: string[];
    difficultyMode: QuestionGeneratorDifficultyMode;
    questionTypes: ExamQuestionType[];
    sourceMode: QuestionGeneratorSourceMode;
    focusMode: QuestionGeneratorFocusMode;
    resourceId?: string | null;
    questionIds: string[];
    providerUsed?: string | null;
    modelUsed?: string | null;
  }): Promise<QuestionGenerationBatchDTO> {
    const row = await prisma.questionGenerationBatch.create({
      data: {
        userId: params.userId,
        title: params.title,
        examName: params.examName,
        subjectName: params.subjectName,
        chaptersJson: params.chapters,
        topicsJson: params.topics,
        difficultyMode: params.difficultyMode,
        questionTypesJson: params.questionTypes,
        sourceMode: params.sourceMode,
        focusMode: params.focusMode,
        resourceId: params.resourceId ?? null,
        questionCount: params.questionIds.length,
        questionIdsJson: params.questionIds,
        providerUsed: params.providerUsed ?? null,
        modelUsed: params.modelUsed ?? null,
      },
    });
    return this.mapGenerationBatchDTO(row);
  }

  async attachQuestionsToBatch(batchId: string, questionIds: string[]): Promise<void> {
    if (questionIds.length === 0) return;
    await prisma.questionGenerationBatch.update({
      where: { id: batchId },
      data: {
        questionIdsJson: questionIds,
        questionCount: questionIds.length,
      },
    });
  }

  async listGenerationBatchesForUser(userId: string): Promise<QuestionGenerationBatchDTO[]> {
    const rows = await prisma.questionGenerationBatch.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return rows.map((r) => this.mapGenerationBatchDTO(r));
  }

  async getGenerationBatchByIdForUser(
    userId: string,
    batchId: string,
  ): Promise<{ batch: QuestionGenerationBatchDTO; questions: QuestionDTO[] } | null> {
    const row = await prisma.questionGenerationBatch.findFirst({
      where: { id: batchId, userId },
    });
    if (!row) return null;
    const ids = parseStringArray(row.questionIdsJson);
    const questions =
      ids.length > 0
        ? await prisma.question.findMany({
            where: { id: { in: ids } },
            include: questionWithRelationsInclude,
          })
        : [];
    const byId = new Map(questions.map((q) => [q.id, q]));
    const ordered = ids
      .map((id) => byId.get(id))
      .filter((q): q is QuestionWithRelations => Boolean(q))
      .map((q) => mapQuestionDTO(q, { includeAnswers: true }));

    return {
      batch: { ...this.mapGenerationBatchDTO(row), questions: ordered },
      questions: ordered,
    };
  }

  async reportQuestion(questionId: string, reason: string): Promise<QuestionDTO | null> {
    const existing = await prisma.question.findUnique({ where: { id: questionId } });
    if (!existing) return null;
    const updated = await prisma.question.update({
      where: { id: questionId },
      data: {
        isFlaggedIncorrect: true,
        reportReason: reason,
      },
      include: questionWithRelationsInclude,
    });
    return mapQuestionDTO(updated, { includeAnswers: true });
  }

  async recordIncorrectPracticeQuestion(
    userId: string,
    questionId: string,
    notes?: string | null,
  ): Promise<void> {
    await prisma.incorrectQuestion.upsert({
      where: {
        userId_questionId: {
          userId,
          questionId,
        },
      },
      update: {
        timesMissed: { increment: 1 },
        lastMissedAt: new Date(),
        mastered: false,
        ...(notes ? { notes } : {}),
      },
      create: {
        userId,
        questionId,
        sourceType: IncorrectSourceType.AI_PRACTICE,
        timesMissed: 1,
        notes: notes ?? null,
      },
    });
  }

  private mapGenerationBatchDTO(row: {
    id: string;
    title: string;
    examName: string;
    subjectName: string;
    chaptersJson: Prisma.JsonValue | null;
    topicsJson: Prisma.JsonValue | null;
    difficultyMode: string;
    questionTypesJson: Prisma.JsonValue | null;
    sourceMode: string;
    focusMode: string;
    resourceId: string | null;
    questionCount: number;
    questionIdsJson: Prisma.JsonValue | null;
    providerUsed: string | null;
    modelUsed: string | null;
    createdAt: Date;
  }): QuestionGenerationBatchDTO {
    return {
      id: row.id,
      title: row.title,
      examName: row.examName,
      subjectName: row.subjectName,
      chapters: parseStringArray(row.chaptersJson),
      topics: parseStringArray(row.topicsJson),
      difficultyMode: row.difficultyMode as QuestionGeneratorDifficultyMode,
      questionTypes: parseStringArray(row.questionTypesJson) as ExamQuestionType[],
      sourceMode: row.sourceMode as QuestionGeneratorSourceMode,
      focusMode: row.focusMode as QuestionGeneratorFocusMode,
      resourceId: row.resourceId,
      questionCount: row.questionCount,
      questionIds: parseStringArray(row.questionIdsJson),
      providerUsed: row.providerUsed,
      modelUsed: row.modelUsed,
      createdAt: row.createdAt.toISOString(),
    };
  }
}

export const examRepository = new ExamRepository();

export function mapDppSetDTO(
  row: Awaited<ReturnType<ExamRepository['createDppSet']>>,
): DailyPracticeSetDTO {
  return {
    id: row.id,
    title: row.title,
    dppKind: row.dppKind,
    examId: row.examId,
    examName: row.exam?.name ?? null,
    difficulty: row.difficulty,
    questionCount: row.questionCount,
    timeLimitMinutes: row.timeLimitMinutes,
    dailyTargetCount: row.dailyTargetCount,
    status: row.status,
    score: row.score !== null ? Number(row.score) : null,
    maxScore: row.maxScore !== null ? Number(row.maxScore) : null,
    accuracyPercent: row.accuracyPercent !== null ? Number(row.accuracyPercent) : null,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    items: row.questions.map((dq) => ({
      id: dq.id,
      sortOrder: dq.sortOrder,
      question: mapQuestionDTO(dq.question, {
        includeAnswers: row.status === SessionExecutionStatus.COMPLETED,
      }),
      userAnswer: dq.userAnswer,
      isCorrect: dq.isCorrect,
      marksAwarded: dq.marksAwarded !== null ? Number(dq.marksAwarded) : null,
    })),
  };
}

export function mapTestAttemptDTO(
  row: Awaited<ReturnType<ExamRepository['createTestAttempt']>>,
  questions?: QuestionWithRelations[],
): TestAttemptDTO {
  const isFinished = row.status !== TestAttemptStatus.IN_PROGRESS;
  const snapshot = parseJsonObject<TestAttemptDTO['configSnapshot']>(row.configSnapshotJson, {
    durationMinutes: row.exam.durationMinutes,
    totalMarks: Number(row.maxScore),
    positiveMarks: Number(row.exam.positiveMarks),
    negativeMarks: Number(row.exam.negativeMarks),
    syllabusVersion: '1.0',
    instructions: null,
    sections: [],
  });

  return {
    id: row.id,
    mockTestId: row.mockTestId,
    examId: row.examId,
    examName: row.exam.name,
    title: row.title,
    status: row.status,
    configSnapshot: snapshot,
    startedAt: row.startedAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    totalScore: row.totalScore !== null ? Number(row.totalScore) : null,
    maxScore: Number(row.maxScore),
    accuracyPercent: row.accuracyPercent !== null ? Number(row.accuracyPercent) : null,
    responses: row.responses.map(mapTestResponseDTO),
    questions: questions
      ? questions.map((q) => mapQuestionDTO(q, { includeAnswers: isFinished }))
      : undefined,
    resultReport: row.result ? mapTestResultReportDTO(row.result) : null,
  };
}
