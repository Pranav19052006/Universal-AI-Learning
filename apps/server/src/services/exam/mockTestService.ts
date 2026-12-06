import {
  AIFeatureType,
  DifficultyLevel,
  IncorrectSourceType,
  MockTestKind,
  QuestionType,
  QuestionVerificationStatus,
  RevisionItemType,
  TestAttemptStatus,
} from '@prisma/client';
import type {
  ExamPerformanceAnalyticsDTO,
  MockTestDTO,
  TestAttemptDTO,
  TestResponseDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository } from '../../repositories/ai.repository';
import {
  examRepository,
  mapTestAttemptDTO,
  mapTestResponseDTO,
} from '../../repositories/exam.repository';
import { AppError } from '../../utils/AppError';
import { aiExamQuestionsStructuredSchema } from '../../validators/exam.validator';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';
import { evaluationService } from './evaluationService';

export class MockTestService {
  async createMockTest(params: {
    userId: string;
    examId: string;
    title: string;
    testKind: MockTestKind;
    durationMinutes: number;
    instructions?: string | null;
    questionIds?: string[];
    subjectId?: string | null;
    chapterId?: string | null;
    questionCount: number;
    isPyqOnly: boolean;
    useAiMock: boolean;
    topicPrompt?: string;
    sections?: Array<{
      title: string;
      subjectId?: string | null;
      questionCount: number;
      positiveMarks: number;
      negativeMarks: number;
    }>;
  }): Promise<MockTestDTO> {
    const examConfig = await examRepository.findExamConfigById(params.examId);
    if (!examConfig) {
      throw new AppError(404, 'NOT_FOUND', 'Configured examination not found');
    }

    let questionIds = [...(params.questionIds ?? [])];

    if (questionIds.length === 0 && !params.useAiMock) {
      const bank = await examRepository.listQuestions({
        examId: params.examId,
        subjectId: params.subjectId ?? undefined,
        chapterId: params.chapterId ?? undefined,
        isPyq: params.isPyqOnly ? true : undefined,
        page: 1,
        limit: params.questionCount,
      });
      questionIds = bank.items.map((q) => q.id);

      if (questionIds.length === 0 && !params.isPyqOnly) {
        const anyBank = await examRepository.listQuestions({
          page: 1,
          limit: params.questionCount,
        });
        questionIds = anyBank.items.map((q) => q.id);
      }
    }

    if (params.useAiMock && questionIds.length < params.questionCount) {
      const needed = params.questionCount - questionIds.length;
      const structured = await runLoggedAI(
        { userId: params.userId, feature: AIFeatureType.QUIZ },
        async () => {
          const out = await aiProvider.generateStructured({
            systemInstruction: [
              'Generate exam-level mock test questions. Tag strictly as AI-generated practice.',
              STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
              'Return valid JSON { "questions": [...] }.',
            ].join('\n'),
            prompt: `Exam: ${examConfig.name}. Kind: ${params.testKind}. Count: ${needed}. Focus: ${params.topicPrompt || params.title}.`,
            schema: aiExamQuestionsStructuredSchema,
            temperature: 0.35,
          });
          return {
            result: out,
            providerUsed: out.providerUsed,
            modelUsed: out.modelUsed,
            inputTokens: out.inputTokens,
            outputTokens: out.outputTokens,
            latencyMs: out.latencyMs,
          };
        },
      );

      for (const item of structured.data.questions.slice(0, needed)) {
        const createdQ = await examRepository.createQuestion({
          userId: params.userId,
          examId: params.examId,
          subjectId: params.subjectId ?? null,
          chapterId: params.chapterId ?? null,
          subtopic: item.subtopic ?? null,
          questionType: item.questionType as QuestionType,
          difficulty: item.difficulty ?? DifficultyLevel.MEDIUM,
          stemMarkdown: item.stemMarkdown,
          options: item.options ?? [],
          correctAnswerKey: item.correctAnswerKey,
          explanationMarkdown: item.explanationMarkdown,
          marks: examConfig.positiveMarks,
          negativeMarks: examConfig.negativeMarks,
          recommendedTimeSeconds: 90,
          isPyq: false,
          isAiGenerated: true,
          verificationStatus: QuestionVerificationStatus.AI_GENERATED,
        });
        questionIds.push(createdQ.id);
      }
    }

    if (questionIds.length === 0) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No questions available to assemble this mock test.',
      );
    }

    const sections =
      params.sections && params.sections.length > 0
        ? params.sections
        : examConfig.sections.length > 0
          ? examConfig.sections.map((s) => ({
              title: s.title,
              subjectId: s.subjectId,
              questionCount: s.questionCount,
              positiveMarks: s.positiveMarks,
              negativeMarks: s.negativeMarks,
            }))
          : [
              {
                title: 'Section A — Core Paper',
                subjectId: params.subjectId ?? null,
                questionCount: questionIds.length,
                positiveMarks: examConfig.positiveMarks,
                negativeMarks: examConfig.negativeMarks,
              },
            ];

    const totalMarks = sections.reduce(
      (sum, s) => sum + s.questionCount * s.positiveMarks,
      0,
    );

    const created = await examRepository.createMockTest({
      examId: params.examId,
      createdByUserId: params.userId,
      title: params.title,
      testKind: params.testKind,
      durationMinutes: params.durationMinutes,
      totalMarks: Math.max(totalMarks, questionIds.length * examConfig.positiveMarks),
      instructions: params.instructions ?? examConfig.instructions,
      questionIds,
      isAiGenerated: params.useAiMock,
      sections,
    });

    return {
      id: created.id,
      examId: created.examId,
      examName: created.exam.name,
      title: created.title,
      testKind: created.testKind,
      durationMinutes: created.durationMinutes,
      totalMarks: Number(created.totalMarks),
      questionCount: created.questionCount,
      instructions: created.instructions,
      isAiGenerated: created.isAiGenerated,
      sections: created.sections.map((s) => ({
        id: s.id,
        title: s.title,
        subjectId: s.subjectId,
        questionCount: s.questionCount,
        positiveMarks: Number(s.positiveMarks),
        negativeMarks: Number(s.negativeMarks),
        sortOrder: s.sortOrder,
      })),
      createdAt: created.createdAt.toISOString(),
    };
  }

  async listMockTests(examId?: string, testKind?: MockTestKind): Promise<MockTestDTO[]> {
    return examRepository.listMockTests(examId, testKind);
  }

  async getMockTestInstructions(mockTestId: string): Promise<MockTestDTO> {
    const m = await examRepository.findMockTestById(mockTestId);
    if (!m) {
      throw new AppError(404, 'NOT_FOUND', 'Mock test not found');
    }
    return {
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
    };
  }

  async startAttempt(params: {
    userId: string;
    mockTestId?: string | null;
    examId?: string | null;
    mode?: 'DPP' | 'CHAPTER' | 'PYQ' | 'MOCK';
    title?: string;
  }): Promise<TestAttemptDTO> {
    let mockTest = params.mockTestId
      ? await examRepository.findMockTestById(params.mockTestId)
      : null;

    if (params.mockTestId && !mockTest) {
      throw new AppError(404, 'NOT_FOUND', 'Mock test not found');
    }

    let resolvedExamId = mockTest?.examId ?? params.examId ?? null;
    if (!resolvedExamId) {
      const exams = await examRepository.listConfigurableExams();
      if (exams.length === 0) {
        throw new AppError(404, 'NOT_FOUND', 'No configured exams available to start attempt');
      }
      resolvedExamId = exams[0].id;
    }

    const examConfig = await examRepository.findExamConfigById(resolvedExamId);
    if (!examConfig) {
      throw new AppError(404, 'NOT_FOUND', 'Configured examination not found');
    }

    let questionIds: string[] = [];
    if (mockTest && Array.isArray(mockTest.questionIdsJson)) {
      questionIds = (mockTest.questionIdsJson as unknown[]).map((x) => String(x));
    } else {
      const bank = await examRepository.listQuestions({
        examId: resolvedExamId,
        isPyq: params.mode === 'PYQ' ? true : undefined,
        page: 1,
        limit: 20,
      });
      questionIds = bank.items.map((q) => q.id);
      if (questionIds.length === 0) {
        const fallback = await examRepository.listQuestions({ page: 1, limit: 20 });
        questionIds = fallback.items.map((q) => q.id);
      }
    }

    if (questionIds.length === 0) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No questions available in the question bank to start this test.',
      );
    }

    const questions = await examRepository.findQuestionsByIds(questionIds);
    const durationMinutes = mockTest?.durationMinutes ?? examConfig.durationMinutes;
    const endsAt = new Date(Date.now() + durationMinutes * 60_000);

    const sectionsSnapshot =
      mockTest && mockTest.sections.length > 0
        ? mockTest.sections.map((s) => ({
            id: s.id,
            title: s.title,
            positiveMarks: Number(s.positiveMarks),
            negativeMarks: Number(s.negativeMarks),
          }))
        : examConfig.sections.map((s) => ({
            id: s.id,
            title: s.title,
            positiveMarks: s.positiveMarks,
            negativeMarks: s.negativeMarks,
          }));

    const sectionMap = new Map<string, string | null>();
    if (mockTest && mockTest.sections.length > 0) {
      let cursor = 0;
      for (const sec of mockTest.sections) {
        for (let i = 0; i < sec.questionCount && cursor < questions.length; i += 1) {
          sectionMap.set(questions[cursor].id, sec.id);
          cursor += 1;
        }
      }
    }

    const defaultPositive = sectionsSnapshot[0]?.positiveMarks ?? examConfig.positiveMarks;
    const maxScore = questions.reduce((sum, q) => {
      const secId = sectionMap.get(q.id);
      const sec = sectionsSnapshot.find((s) => s.id === secId);
      return sum + (sec?.positiveMarks ?? defaultPositive ?? Number(q.marks));
    }, 0);

    const configSnapshot: TestAttemptDTO['configSnapshot'] = {
      durationMinutes,
      totalMarks: Number(maxScore.toFixed(2)),
      positiveMarks: examConfig.positiveMarks,
      negativeMarks: examConfig.negativeMarks,
      syllabusVersion: examConfig.syllabusVersion,
      instructions: mockTest?.instructions ?? examConfig.instructions,
      sections: sectionsSnapshot,
    };

    const attempt = await examRepository.createTestAttempt({
      userId: params.userId,
      examId: examConfig.id,
      mockTestId: mockTest?.id ?? null,
      title: params.title ?? mockTest?.title ?? `${examConfig.name} (${params.mode ?? 'MOCK'})`,
      endsAt,
      maxScore,
      configSnapshot,
      questionIds: questions.map((q) => q.id),
      sectionMap,
    });

    return mapTestAttemptDTO(attempt, questions);
  }

  async listAttempts(userId: string): Promise<TestAttemptDTO[]> {
    const rows = await examRepository.listAttemptsForUser(userId);
    return rows.map((r) => mapTestAttemptDTO(r));
  }

  async getAttempt(userId: string, attemptId: string): Promise<TestAttemptDTO> {
    const row = await examRepository.findAttemptForUser(attemptId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Test attempt not found');
    }

    // Auto-submit cleanly if timer elapsed while still IN_PROGRESS
    if (row.status === TestAttemptStatus.IN_PROGRESS && Date.now() > row.endsAt.getTime()) {
      return this.submitAttempt(userId, attemptId, { forceAutoSubmit: true });
    }

    const questionIds = Array.isArray(row.answersSnapshotJson)
      ? (row.answersSnapshotJson as unknown[]).map((x) => String(x))
      : row.responses.map((r) => r.questionId);
    const questions = await examRepository.findQuestionsByIds(questionIds);
    return mapTestAttemptDTO(row, questions);
  }

  async saveResponse(
    userId: string,
    attemptId: string,
    payload: {
      questionId: string;
      sectionId?: string | null;
      selectedAnswer?: string | null;
      isMarkedForReview?: boolean;
      timeSpentSeconds?: number;
    },
  ): Promise<{ response?: TestResponseDTO; autoSubmittedAttempt?: TestAttemptDTO }> {
    const attempt = await examRepository.findAttemptForUser(attemptId, userId);
    if (!attempt) {
      throw new AppError(404, 'NOT_FOUND', 'Test attempt not found');
    }

    if (attempt.status !== TestAttemptStatus.IN_PROGRESS) {
      throw new AppError(409, 'CONFLICT', 'This test attempt has already been submitted.');
    }

    if (Date.now() > attempt.endsAt.getTime()) {
      const evaluated = await this.submitAttempt(userId, attemptId, {
        forceAutoSubmit: true,
      });
      return { autoSubmittedAttempt: evaluated };
    }

    const saved = await examRepository.upsertTestResponse({
      attemptId,
      userId,
      ...payload,
    });

    return { response: mapTestResponseDTO(saved) };
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    options?: {
      forceAutoSubmit?: boolean;
      responses?: Array<{
        questionId: string;
        selectedAnswer: string | null;
        isMarkedForReview?: boolean;
        timeSpentSeconds?: number;
      }>;
    },
  ): Promise<TestAttemptDTO> {
    let attempt = await examRepository.findAttemptForUser(attemptId, userId);
    if (!attempt) {
      throw new AppError(404, 'NOT_FOUND', 'Test attempt not found');
    }

    if (attempt.status !== TestAttemptStatus.IN_PROGRESS) {
      const qIds = Array.isArray(attempt.answersSnapshotJson)
        ? (attempt.answersSnapshotJson as unknown[]).map((x) => String(x))
        : attempt.responses.map((r) => r.questionId);
      const questions = await examRepository.findQuestionsByIds(qIds);
      return mapTestAttemptDTO(attempt, questions);
    }

    if (options?.responses && options.responses.length > 0) {
      for (const item of options.responses) {
        await examRepository.upsertTestResponse({
          attemptId,
          userId,
          questionId: item.questionId,
          selectedAnswer: item.selectedAnswer,
          isMarkedForReview: item.isMarkedForReview,
          timeSpentSeconds: item.timeSpentSeconds,
        });
      }
      attempt = (await examRepository.findAttemptForUser(attemptId, userId))!;
    }

    const questionIds = Array.isArray(attempt.answersSnapshotJson)
      ? (attempt.answersSnapshotJson as unknown[]).map((x) => String(x))
      : attempt.responses.map((r) => r.questionId);
    const questions = await examRepository.findQuestionsByIds(questionIds);

    const dto = mapTestAttemptDTO(attempt, questions);
    const answerByQuestionId = new Map(
      attempt.responses.map((r) => [
        r.questionId,
        { selectedAnswer: r.selectedAnswer, sectionId: r.sectionId },
      ]),
    );

    const report = await evaluationService.evaluateAttempt({
      questions,
      answerByQuestionId,
      configSnapshot: dto.configSnapshot,
    });

    const isAutoSubmitted =
      Boolean(options?.forceAutoSubmit) || Date.now() > attempt.endsAt.getTime();
    const submittedAt = new Date();

    const finalized = await examRepository.finalizeAttemptEvaluation({
      attemptId,
      userId,
      status: isAutoSubmitted ? TestAttemptStatus.AUTO_SUBMITTED : TestAttemptStatus.EVALUATED,
      submittedAt,
      totalScore: report.totalScore,
      maxScore: report.maxScore,
      accuracyPercent: report.accuracyPercent,
      correctCount: report.correctCount,
      incorrectCount: report.incorrectCount,
      unansweredCount: report.unansweredCount,
      hasAiEstimatedSubjective: report.hasAiEstimatedSubjective,
      topicBreakdown: report.topicBreakdown,
      subjectBreakdown: report.subjectBreakdown,
      responseEvaluations: report.evaluations,
    });

    const missedIds = report.evaluations
      .filter((ev) => ev.isCorrect === false)
      .map((ev) => ev.questionId);

    if (missedIds.length > 0) {
      await examRepository.recordIncorrectQuestions({
        userId,
        questionIds: missedIds,
        sourceType: IncorrectSourceType.MOCK_TEST,
        attemptId,
      });

      const weakQuestions = questions.filter((q) => missedIds.includes(q.id)).slice(0, 5);
      await aiRepository
        .createRevisionItems(
          userId,
          weakQuestions.map((q) => ({
            subjectId: q.subjectId,
            topicId: q.topicId,
            itemType: RevisionItemType.WEAK_TOPIC,
            title: `Exam Mistake: ${q.stemMarkdown.slice(0, 110)}`,
            summary: q.explanationMarkdown || `Correct answer: ${q.correctAnswerKey}`,
            sourceReference: q.source?.examinationName ?? dto.title,
            priorityScore: 90,
          })),
        )
        .catch(() => undefined);
    }

    return mapTestAttemptDTO(finalized, questions);
  }

  async getPerformanceAnalytics(userId: string): Promise<ExamPerformanceAnalyticsDTO> {
    const { attempts, dppSets, responses, incorrects } =
      await examRepository.getAnalyticsDataForUser(userId);

    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let unansweredQuestions = 0;
    let totalTimeSeconds = 0;

    const subjectAgg = new Map<
      string,
      { score: number; maxScore: number; correct: number; total: number }
    >();
    const chapterAgg = new Map<string, { correct: number; total: number }>();
    const topicAgg = new Map<string, { correct: number; total: number }>();

    for (const resp of responses) {
      totalTimeSeconds += resp.timeSpentSeconds;
      if (resp.isCorrect === true) correctAnswers += 1;
      else if (resp.isCorrect === false) incorrectAnswers += 1;
      else unansweredQuestions += 1;

      const sName = resp.question.subject?.name ?? 'General';
      const sEntry = subjectAgg.get(sName) ?? {
        score: 0,
        maxScore: 0,
        correct: 0,
        total: 0,
      };
      sEntry.score += Number(resp.marksAwarded ?? 0);
      sEntry.maxScore += Number(resp.question.marks);
      sEntry.total += 1;
      if (resp.isCorrect === true) sEntry.correct += 1;
      subjectAgg.set(sName, sEntry);

      const cTitle = resp.question.chapter?.title ?? 'Core Chapter';
      const cEntry = chapterAgg.get(cTitle) ?? { correct: 0, total: 0 };
      cEntry.total += 1;
      if (resp.isCorrect === true) cEntry.correct += 1;
      chapterAgg.set(cTitle, cEntry);

      const tTitle = resp.question.topic?.title ?? resp.question.subtopic ?? 'General';
      const tEntry = topicAgg.get(tTitle) ?? { correct: 0, total: 0 };
      tEntry.total += 1;
      if (resp.isCorrect === true) tEntry.correct += 1;
      topicAgg.set(tTitle, tEntry);
    }

    const totalQuestionsAttempted = correctAnswers + incorrectAnswers;
    const overallAccuracyPercent =
      totalQuestionsAttempted > 0
        ? Number(((correctAnswers / totalQuestionsAttempted) * 100).toFixed(2))
        : 0;
    const avgTimePerQuestionSeconds =
      responses.length > 0 ? Math.round(totalTimeSeconds / responses.length) : 0;

    const topicPerformance = Array.from(topicAgg.entries()).map(([topicName, v]) => ({
      topicName,
      correct: v.correct,
      total: v.total,
      accuracyPercent: v.total > 0 ? Number(((v.correct / v.total) * 100).toFixed(2)) : 0,
    }));

    const strongTopics = topicPerformance
      .filter((t) => t.accuracyPercent >= 75)
      .map((t) => t.topicName);
    const weakTopics = topicPerformance
      .filter((t) => t.accuracyPercent < 60)
      .map((t) => t.topicName);

    return {
      totalTests: attempts.length,
      totalDpps: dppSets.length,
      totalQuestionsAttempted,
      correctAnswers,
      incorrectAnswers,
      unansweredQuestions,
      overallAccuracyPercent,
      avgTimePerQuestionSeconds,
      scoreProgression: attempts.map((a) => {
        const totalS = Number(a.totalScore ?? 0);
        const maxS = Math.max(1, Number(a.maxScore));
        return {
          attemptId: a.id,
          title: a.title,
          scorePercent: Number(((totalS / maxS) * 100).toFixed(2)),
          accuracyPercent: Number(a.accuracyPercent ?? 0),
          date: (a.submittedAt ?? a.startedAt).toISOString(),
        };
      }),
      subjectPerformance: Array.from(subjectAgg.entries()).map(([subjectName, v]) => ({
        subjectName,
        score: Number(v.score.toFixed(2)),
        maxScore: Number(v.maxScore.toFixed(2)),
        correct: v.correct,
        total: v.total,
        accuracyPercent: v.total > 0 ? Number(((v.correct / v.total) * 100).toFixed(2)) : 0,
      })),
      chapterPerformance: Array.from(chapterAgg.entries()).map(([chapterTitle, v]) => ({
        chapterTitle,
        correct: v.correct,
        total: v.total,
        accuracyPercent: v.total > 0 ? Number(((v.correct / v.total) * 100).toFixed(2)) : 0,
      })),
      topicPerformance,
      strongTopics,
      weakTopics,
      frequentlyIncorrectConcepts: incorrects.slice(0, 10).map((iq) => ({
        questionId: iq.questionId,
        stem: iq.question.stemMarkdown.slice(0, 120),
        topicName: iq.question.topicTitle ?? iq.question.subtopic ?? 'General',
        timesMissed: iq.timesMissed,
      })),
      comparativeNotice:
        'Peer rank and percentile estimates are not calculated because insufficient comparative multi-candidate attempt data exists.',
    };
  }
}

export const mockTestService = new MockTestService();
