import {
  AccountStatus,
  DifficultyLevel,
  DppKind,
  IncorrectSourceType,
  LearnerCategory,
  MockTestKind,
  Prisma,
  QuestionType,
  QuestionVerificationStatus,
  ReviewStatus,
  RoleCode,
  SessionExecutionStatus,
  TestAttemptStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { aiRepository } from '../repositories/ai.repository';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { examRepository } from '../repositories/exam.repository';
import { aiProvider } from '../services/ai/aiProvider';
import { signAccessToken } from '../utils/crypto';

function makeUser(id: string, email: string, roleCode: RoleCode): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999997${id.slice(-4)}`,
    passwordHash: 'hashed',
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
      id: `prof_${id}`,
      userId: id,
      fullName: `User ${id}`,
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

describe('Part 8 — Complete Examination Preparation Engine API', () => {
  const app = createApp();
  const studentA = makeUser('stu_ex_0001', 'studenta_ex@example.com', RoleCode.STUDENT);
  const studentB = makeUser('stu_ex_0002', 'studentb_ex@example.com', RoleCode.STUDENT);
  const educator = makeUser('edu_ex_0001', 'educator_ex@example.com', RoleCode.EDUCATOR);

  const tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
  const tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;
  const tokenEducator = signAccessToken(educator.id, 'EDUCATOR' as never).token;

  let examsStore: any[] = [];
  let questionsStore: any[] = [];
  let dppStore: any[] = [];
  let mockTestsStore: any[] = [];
  let attemptsStore: any[] = [];
  let collectionsStore: any[] = [];
  let bookmarksStore: any[] = [];
  let incorrectStore: any[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();

    examsStore = [
      {
        id: 'exam_jee_1',
        code: 'JEE-MAIN-MOCK',
        name: 'JEE Main Configurable Track',
        category: LearnerCategory.COMPETITIVE,
        conductingBody: 'NTA',
        syllabusVersion: '2026.1',
        durationMinutes: 180,
        totalMarks: 300,
        positiveMarks: 4,
        negativeMarks: 1,
        instructions: 'Read every question carefully.',
        distribution: null,
        subjects: [{ id: 'sub_phy', code: 'PHY', name: 'Physics', weightagePercent: 33.3 }],
        sections: [
          {
            id: 'sec_phy_1',
            title: 'Physics Section A',
            subjectId: 'sub_phy',
            subjectName: 'Physics',
            questionCount: 2,
            positiveMarks: 4,
            negativeMarks: 1,
            allowedQuestionTypes: ['MCQ_SINGLE', 'NUMERICAL'],
            sortOrder: 0,
          },
        ],
      },
      {
        id: 'exam_upsc_1',
        code: 'UPSC-PRELIMS',
        name: 'UPSC CSE Prelims Track',
        category: LearnerCategory.COMPETITIVE,
        conductingBody: 'UPSC',
        syllabusVersion: '2026.1',
        durationMinutes: 120,
        totalMarks: 200,
        positiveMarks: 2,
        negativeMarks: 0.66,
        instructions: 'Two-mark objective paper with 1/3 negative marking.',
        distribution: null,
        subjects: [{ id: 'sub_gs', code: 'GS', name: 'General Studies', weightagePercent: 100 }],
        sections: [
          {
            id: 'sec_gs_1',
            title: 'GS Paper I',
            subjectId: 'sub_gs',
            subjectName: 'General Studies',
            questionCount: 2,
            positiveMarks: 2,
            negativeMarks: 0.66,
            allowedQuestionTypes: ['MCQ_SINGLE'],
            sortOrder: 0,
          },
        ],
      },
    ];

    questionsStore = [];
    dppStore = [];
    mockTestsStore = [];
    attemptsStore = [];
    collectionsStore = [];
    bookmarksStore = [];
    incorrectStore = [];

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id: string) => {
      if (id === studentA.id) return studentA;
      if (id === studentB.id) return studentB;
      if (id === educator.id) return educator;
      return null;
    });

    vi.spyOn(aiRepository, 'createRevisionItems').mockResolvedValue([]);
    vi.spyOn(aiRepository, 'countDailyUsage').mockResolvedValue(0);
    vi.spyOn(aiRepository, 'logUsage').mockResolvedValue({ id: 'log_1' } as any);

    vi.spyOn(examRepository, 'listConfigurableExams').mockImplementation(
      async (category?: LearnerCategory, search?: string) =>
        examsStore.filter((e) => {
          if (category && e.category !== category) return false;
          if (search && !e.name.toLowerCase().includes(search.toLowerCase())) return false;
          return true;
        }),
    );

    vi.spyOn(examRepository, 'findExamConfigById').mockImplementation(
      async (examId: string) => examsStore.find((e) => e.id === examId) ?? null,
    );

    vi.spyOn(examRepository, 'upsertExamConfig').mockImplementation(async (params: any) => {
      const existing = examsStore.find((e) => e.code === params.code);
      if (existing) {
        Object.assign(existing, {
          name: params.name,
          category: params.category,
          positiveMarks: params.positiveMarks,
          negativeMarks: params.negativeMarks,
          durationMinutes: params.durationMinutes,
          totalMarks: params.totalMarks,
          syllabusVersion: params.syllabusVersion,
          instructions: params.instructions ?? null,
        });
        return existing;
      }
      const created = {
        id: `exam_${examsStore.length + 1}`,
        ...params,
        subjects: [],
        sections: (params.sections ?? []).map((s: any, idx: number) => ({
          id: `sec_${idx + 1}`,
          ...s,
          sortOrder: idx,
        })),
        distribution: null,
      };
      examsStore.push(created);
      return created;
    });

    vi.spyOn(examRepository, 'createQuestion').mockImplementation(async (params: any) => {
      const now = new Date();
      const qId = `q_${questionsStore.length + 1}`;
      const exam = examsStore.find((e) => e.id === params.examId) ?? null;
      const row = {
        id: qId,
        examId: params.examId ?? null,
        subjectId: params.subjectId ?? null,
        chapterId: params.chapterId ?? null,
        topicId: params.topicId ?? null,
        subtopic: params.subtopic ?? null,
        createdByUserId: params.userId ?? null,
        questionType: params.questionType,
        difficulty: params.difficulty,
        stemMarkdown: params.stemMarkdown,
        optionsJson: params.options.map((o: any) => ({ key: o.optionKey, text: o.optionText })),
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
        reviewStatus: ReviewStatus.APPROVED,
        createdAt: now,
        updatedAt: now,
        exam,
        subject: exam?.subjects[0] ? { id: exam.subjects[0].id, name: exam.subjects[0].name } : null,
        chapter: null,
        topic: null,
        options: params.options.map((o: any, idx: number) => ({
          id: `opt_${qId}_${idx}`,
          questionId: qId,
          optionKey: o.optionKey,
          optionText: o.optionText,
          isCorrect: o.isCorrect,
          sortOrder: idx,
        })),
        source: params.source
          ? {
              id: `src_${qId}`,
              questionId: qId,
              sourceName: params.source.sourceName,
              examinationName: params.source.examinationName,
              year: params.source.year ?? params.pyqYear ?? null,
              shiftOrPaper: params.source.shiftOrPaper ?? null,
              attributionNote: params.source.attributionNote ?? null,
              isLicensedOrAuthorized: params.source.isLicensedOrAuthorized,
              createdAt: now,
            }
          : null,
        verification: {
          id: `ver_${qId}`,
          questionId: qId,
          status: params.verificationStatus,
        },
      };
      questionsStore.push(row);
      return row;
    });

    vi.spyOn(examRepository, 'listQuestions').mockImplementation(async (params: any) => {
      const filtered = questionsStore.filter((q) => {
        if (params.examId && q.examId !== params.examId) return false;
        if (params.difficulty && q.difficulty !== params.difficulty) return false;
        if (params.questionType && q.questionType !== params.questionType) return false;
        if (params.isPyq !== undefined && q.isPyq !== params.isPyq) return false;
        if (params.pyqYear && q.pyqYear !== params.pyqYear) return false;
        if (params.verificationStatus && q.verificationStatus !== params.verificationStatus)
          return false;
        if (
          params.search &&
          !q.stemMarkdown.toLowerCase().includes(params.search.toLowerCase())
        )
          return false;
        return true;
      });
      return { items: filtered, total: filtered.length };
    });

    vi.spyOn(examRepository, 'findQuestionById').mockImplementation(
      async (id: string) => questionsStore.find((q) => q.id === id) ?? null,
    );

    vi.spyOn(examRepository, 'findQuestionsByIds').mockImplementation(async (ids: string[]) =>
      ids
        .map((id) => questionsStore.find((q) => q.id === id))
        .filter((x): x is any => Boolean(x)),
    );

    // DPP spies
    vi.spyOn(examRepository, 'createDppSet').mockImplementation(async (params: any) => {
      const now = new Date();
      const dppId = `dpp_${dppStore.length + 1}`;
      const exam = examsStore.find((e) => e.id === params.examId) ?? null;
      const row = {
        id: dppId,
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
        score: null,
        maxScore: null,
        accuracyPercent: null,
        startedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        exam,
        questions: params.questionIds.map((qId: string, idx: number) => ({
          id: `dq_${dppId}_${idx}`,
          dppSetId: dppId,
          questionId: qId,
          sortOrder: idx,
          userAnswer: null,
          isCorrect: null,
          marksAwarded: null,
          question: questionsStore.find((q) => q.id === qId),
        })),
      };
      dppStore.push(row);
      return row;
    });

    vi.spyOn(examRepository, 'listDppSetsForUser').mockImplementation(async (userId: string) =>
      dppStore.filter((d) => d.userId === userId),
    );

    vi.spyOn(examRepository, 'findDppSetForUser').mockImplementation(
      async (id: string, userId: string) =>
        dppStore.find((d) => d.id === id && d.userId === userId) ?? null,
    );

    vi.spyOn(examRepository, 'completeDppSet').mockImplementation(async (params: any) => {
      const dpp = dppStore.find((d) => d.id === params.dppSetId && d.userId === params.userId);
      for (const u of params.updates) {
        const qItem = dpp.questions.find((x: any) => x.id === u.itemId);
        if (qItem) {
          qItem.userAnswer = u.userAnswer;
          qItem.isCorrect = u.isCorrect;
          qItem.marksAwarded = new Prisma.Decimal(u.marksAwarded);
        }
      }
      dpp.status = SessionExecutionStatus.COMPLETED;
      dpp.score = new Prisma.Decimal(params.score);
      dpp.maxScore = new Prisma.Decimal(params.maxScore);
      dpp.accuracyPercent = new Prisma.Decimal(params.accuracyPercent);
      dpp.completedAt = new Date();
      return dpp;
    });

    // Mock Test & Attempt spies
    vi.spyOn(examRepository, 'createMockTest').mockImplementation(async (params: any) => {
      const now = new Date();
      const exam = examsStore.find((e) => e.id === params.examId);
      const mt = {
        id: `mt_${mockTestsStore.length + 1}`,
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
        createdAt: now,
        updatedAt: now,
        exam,
        sections: params.sections.map((s: any, idx: number) => ({
          id: `mtsec_${idx + 1}`,
          mockTestId: `mt_${mockTestsStore.length + 1}`,
          subjectId: s.subjectId ?? null,
          title: s.title,
          questionCount: s.questionCount,
          positiveMarks: new Prisma.Decimal(s.positiveMarks),
          negativeMarks: new Prisma.Decimal(s.negativeMarks),
          sortOrder: idx,
        })),
      };
      mockTestsStore.push(mt);
      return mt;
    });

    vi.spyOn(examRepository, 'listMockTests').mockImplementation(async () =>
      mockTestsStore.map((m) => ({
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
        sections: m.sections.map((s: any) => ({
          id: s.id,
          title: s.title,
          subjectId: s.subjectId,
          questionCount: s.questionCount,
          positiveMarks: Number(s.positiveMarks),
          negativeMarks: Number(s.negativeMarks),
          sortOrder: s.sortOrder,
        })),
        createdAt: m.createdAt.toISOString(),
      })),
    );

    vi.spyOn(examRepository, 'findMockTestById').mockImplementation(
      async (id: string) => mockTestsStore.find((m) => m.id === id) ?? null,
    );

    vi.spyOn(examRepository, 'createTestAttempt').mockImplementation(async (params: any) => {
      const now = new Date();
      const attemptId = `att_${attemptsStore.length + 1}`;
      const exam = examsStore.find((e) => e.id === params.examId);
      const row = {
        id: attemptId,
        userId: params.userId,
        examId: params.examId,
        mockTestId: params.mockTestId ?? null,
        title: params.title,
        status: TestAttemptStatus.IN_PROGRESS,
        configSnapshotJson: params.configSnapshot,
        startedAt: now,
        endsAt: params.endsAt,
        submittedAt: null,
        totalScore: null,
        maxScore: new Prisma.Decimal(params.maxScore),
        accuracyPercent: null,
        answersSnapshotJson: params.questionIds,
        createdAt: now,
        updatedAt: now,
        exam,
        responses: params.questionIds.map((qId: string, idx: number) => ({
          id: `resp_${attemptId}_${idx}`,
          attemptId,
          userId: params.userId,
          questionId: qId,
          sectionId: params.sectionMap.get(qId) ?? null,
          selectedAnswer: null,
          isMarkedForReview: false,
          timeSpentSeconds: 0,
          isCorrect: null,
          marksAwarded: null,
          aiEstimatedScore: null,
          isAiEstimated: false,
          evaluationNote: null,
        })),
        result: null,
      };
      attemptsStore.push(row);
      return row;
    });

    vi.spyOn(examRepository, 'listAttemptsForUser').mockImplementation(async (userId: string) =>
      attemptsStore.filter((a) => a.userId === userId),
    );

    vi.spyOn(examRepository, 'findAttemptForUser').mockImplementation(
      async (id: string, userId: string) =>
        attemptsStore.find((a) => a.id === id && a.userId === userId) ?? null,
    );

    vi.spyOn(examRepository, 'upsertTestResponse').mockImplementation(async (params: any) => {
      const attempt = attemptsStore.find(
        (a) => a.id === params.attemptId && a.userId === params.userId,
      );
      let resp = attempt.responses.find((r: any) => r.questionId === params.questionId);
      if (!resp) {
        resp = {
          id: `resp_${attempt.id}_${attempt.responses.length}`,
          attemptId: attempt.id,
          userId: params.userId,
          questionId: params.questionId,
          sectionId: params.sectionId ?? null,
          selectedAnswer: null,
          isMarkedForReview: false,
          timeSpentSeconds: 0,
          isCorrect: null,
          marksAwarded: null,
          aiEstimatedScore: null,
          isAiEstimated: false,
          evaluationNote: null,
        };
        attempt.responses.push(resp);
      }
      if (params.selectedAnswer !== undefined) resp.selectedAnswer = params.selectedAnswer;
      if (params.isMarkedForReview !== undefined)
        resp.isMarkedForReview = params.isMarkedForReview;
      if (params.timeSpentSeconds !== undefined) resp.timeSpentSeconds = params.timeSpentSeconds;
      return resp;
    });

    vi.spyOn(examRepository, 'finalizeAttemptEvaluation').mockImplementation(async (params: any) => {
      const attempt = attemptsStore.find(
        (a) => a.id === params.attemptId && a.userId === params.userId,
      );
      for (const ev of params.responseEvaluations) {
        const resp = attempt.responses.find((r: any) => r.questionId === ev.questionId);
        if (resp) {
          resp.isCorrect = ev.isCorrect;
          resp.marksAwarded = new Prisma.Decimal(ev.marksAwarded);
          resp.aiEstimatedScore =
            ev.aiEstimatedScore !== null && ev.aiEstimatedScore !== undefined
              ? new Prisma.Decimal(ev.aiEstimatedScore)
              : null;
          resp.isAiEstimated = ev.isAiEstimated;
          resp.evaluationNote = ev.evaluationNote ?? null;
        }
      }
      attempt.status = params.status;
      attempt.submittedAt = params.submittedAt;
      attempt.totalScore = new Prisma.Decimal(params.totalScore);
      attempt.maxScore = new Prisma.Decimal(params.maxScore);
      attempt.accuracyPercent = new Prisma.Decimal(params.accuracyPercent);
      attempt.result = {
        id: `res_${attempt.id}`,
        attemptId: attempt.id,
        userId: params.userId,
        totalScore: new Prisma.Decimal(params.totalScore),
        maxScore: new Prisma.Decimal(params.maxScore),
        accuracyPercent: new Prisma.Decimal(params.accuracyPercent),
        correctCount: params.correctCount,
        incorrectCount: params.incorrectCount,
        unansweredCount: params.unansweredCount,
        hasAiEstimatedSubjective: params.hasAiEstimatedSubjective,
        topicBreakdownJson: params.topicBreakdown,
        subjectBreakdownJson: params.subjectBreakdown,
        completedAt: params.submittedAt,
      };
      return attempt;
    });

    // Collections, Bookmarks & Incorrect
    vi.spyOn(examRepository, 'createCollection').mockImplementation(
      async (userId: string, name: string, description?: string | null) => {
        const col = {
          id: `col_${collectionsStore.length + 1}`,
          userId,
          name,
          description: description ?? null,
          itemCount: 0,
          createdAt: new Date().toISOString(),
        };
        collectionsStore.push(col);
        return col;
      },
    );

    vi.spyOn(examRepository, 'listCollectionsForUser').mockImplementation(async (userId: string) =>
      collectionsStore.filter((c) => c.userId === userId),
    );

    vi.spyOn(examRepository, 'upsertBookmark').mockImplementation(async (params: any) => {
      const q = questionsStore.find((item) => item.id === params.questionId);
      let bm = bookmarksStore.find(
        (b) => b.userId === params.userId && b.questionId === params.questionId,
      );
      if (bm) {
        if (params.collectionId !== undefined) bm.collectionId = params.collectionId;
        if (params.personalNote !== undefined) bm.personalNote = params.personalNote;
        return bm;
      }
      bm = {
        id: `bm_${bookmarksStore.length + 1}`,
        userId: params.userId,
        questionId: params.questionId,
        collectionId: params.collectionId ?? null,
        personalNote: params.personalNote ?? null,
        question: {
          ...q,
          isBookmarked: true,
          marks: Number(q.marks),
          negativeMarks: Number(q.negativeMarks),
          options: q.options,
          createdAt: q.createdAt.toISOString(),
        },
        createdAt: new Date().toISOString(),
      };
      bookmarksStore.push(bm);
      return bm;
    });

    vi.spyOn(examRepository, 'listBookmarksForUser').mockImplementation(async (userId: string) =>
      bookmarksStore.filter((b) => b.userId === userId),
    );

    vi.spyOn(examRepository, 'deleteBookmark').mockImplementation(
      async (userId: string, questionId: string) => {
        const before = bookmarksStore.length;
        bookmarksStore = bookmarksStore.filter(
          (b) => !(b.userId === userId && b.questionId === questionId),
        );
        return bookmarksStore.length < before;
      },
    );

    vi.spyOn(examRepository, 'recordIncorrectQuestions').mockImplementation(async (params: any) => {
      for (const qId of params.questionIds) {
        const existing = incorrectStore.find(
          (i) => i.userId === params.userId && i.questionId === qId,
        );
        const q = questionsStore.find((item) => item.id === qId);
        if (existing) {
          existing.timesMissed += 1;
          existing.lastMissedAt = new Date().toISOString();
          existing.mastered = false;
        } else {
          incorrectStore.push({
            id: `inc_${incorrectStore.length + 1}`,
            userId: params.userId,
            questionId: qId,
            attemptId: params.attemptId ?? null,
            dppSetId: params.dppSetId ?? null,
            sourceType: params.sourceType,
            timesMissed: 1,
            lastMissedAt: new Date().toISOString(),
            mastered: false,
            notes: null,
            question: {
              ...q,
              marks: Number(q.marks),
              negativeMarks: Number(q.negativeMarks),
              options: q.options,
              createdAt: q.createdAt.toISOString(),
            },
          });
        }
      }
    });

    vi.spyOn(examRepository, 'listIncorrectQuestionsForUser').mockImplementation(
      async (userId: string) => incorrectStore.filter((i) => i.userId === userId),
    );

    vi.spyOn(examRepository, 'updateIncorrectQuestion').mockImplementation(
      async (userId: string, id: string, data: any) => {
        const found = incorrectStore.find((i) => i.id === id && i.userId === userId);
        if (!found) return null;
        if (data.mastered !== undefined) found.mastered = data.mastered;
        if (data.notes !== undefined) found.notes = data.notes;
        return found;
      },
    );

    vi.spyOn(examRepository, 'getAnalyticsDataForUser').mockImplementation(async (userId: string) => {
      const attempts = attemptsStore.filter(
        (a) => a.userId === userId && a.status !== TestAttemptStatus.IN_PROGRESS,
      );
      const dpps = dppStore.filter(
        (d) => d.userId === userId && d.status === SessionExecutionStatus.COMPLETED,
      );
      const responses = attempts.flatMap((a) =>
        a.responses.map((r: any) => ({
          ...r,
          question: questionsStore.find((q) => q.id === r.questionId),
        })),
      );
      const incorrects = incorrectStore.filter((i) => i.userId === userId);
      return { attempts, dppSets: dpps, responses, incorrects };
    });
  });

  it('enforces PYQ verification distinctions and multi-filter retrieval', async () => {
    // Reject AI-generated question disguised as VERIFIED_PYQ
    const badRes = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'MCQ_SINGLE',
        difficulty: 'MEDIUM',
        stemMarkdown: 'Fake AI PYQ attempt',
        options: [
          { optionKey: 'A', optionText: '1', isCorrect: true },
          { optionKey: 'B', optionText: '2', isCorrect: false },
        ],
        correctAnswerKey: 'A',
        isPyq: true,
        isAiGenerated: true,
        verificationStatus: 'VERIFIED_PYQ',
      });
    expect(badRes.status).toBe(400);

    // Create a VERIFIED_PYQ question
    const pyqRes = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'MCQ_SINGLE',
        difficulty: 'MEDIUM',
        stemMarkdown: 'Calculate horizontal range for projectile velocity 20 m/s at 45 degrees.',
        options: [
          { optionKey: 'A', optionText: '40 m', isCorrect: true },
          { optionKey: 'B', optionText: '20 m', isCorrect: false },
        ],
        correctAnswerKey: 'A',
        explanationMarkdown: 'R = u^2 sin(2*45) / g = 400 / 10 = 40 m.',
        marks: 4,
        negativeMarks: 1,
        isPyq: true,
        pyqYear: 2023,
        isAiGenerated: false,
        verificationStatus: 'VERIFIED_PYQ',
        source: {
          sourceName: 'Official Demo Archive',
          examinationName: 'JEE Main',
          year: 2023,
          shiftOrPaper: 'Shift 1',
          isLicensedOrAuthorized: true,
        },
      });
    expect(pyqRes.status).toBe(201);
    expect(pyqRes.body.data.question.verificationStatus).toBe('VERIFIED_PYQ');

    // Create an AI_GENERATED practice question
    const aiQRes = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'NUMERICAL',
        difficulty: 'HARD',
        stemMarkdown: 'Find work done by constant force 10N displacing body by 5m.',
        correctAnswerKey: '50',
        explanationMarkdown: 'W = F * d = 10 * 5 = 50 J.',
        marks: 4,
        negativeMarks: 1,
        isPyq: false,
        isAiGenerated: true,
        verificationStatus: 'AI_GENERATED',
      });
    expect(aiQRes.status).toBe(201);
    expect(aiQRes.body.data.question.isPyq).toBe(false);

    // Filter strictly for PYQs from 2023
    const filterRes = await request(app)
      .get('/api/v1/exams/questions?isPyq=true&pyqYear=2023&verificationStatus=VERIFIED_PYQ')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data).toHaveLength(1);
    expect(filterRes.body.data[0].pyqYear).toBe(2023);
  });

  it('supports different marking schemes, freezes attempt config snapshot, auto-submits on expiry, and flags subjective AI scoring', async () => {
    // 1) Student cannot mutate Educator/Admin exam config
    const forbiddenCfg = await request(app)
      .post('/api/v1/exams/configs')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        code: 'NEW-EXAM',
        name: 'Unauthorized Config',
        category: 'COMPETITIVE',
      });
    expect(forbiddenCfg.status).toBe(403);

    // 2) Educator can configure a custom exam
    const eduCfg = await request(app)
      .post('/api/v1/exams/configs')
      .set('Authorization', `Bearer ${tokenEducator}`)
      .send({
        code: 'GATE-CS-MOCK',
        name: 'GATE Computer Science Configurable Test',
        category: 'COMPETITIVE',
        positiveMarks: 2,
        negativeMarks: 0.66,
        durationMinutes: 90,
        totalMarks: 100,
      });
    expect(eduCfg.status).toBe(201);

    // Populate JEE (+4/-1) questions: 1 correct objective, 1 incorrect objective, 1 descriptive subjective
    const q1 = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'MCQ_MULTI',
        difficulty: 'MEDIUM',
        stemMarkdown: 'Select all vector quantities.',
        options: [
          { optionKey: 'A', optionText: 'Velocity', isCorrect: true },
          { optionKey: 'B', optionText: 'Mass', isCorrect: false },
          { optionKey: 'C', optionText: 'Momentum', isCorrect: true },
        ],
        correctAnswerKey: 'A,C',
        marks: 4,
        negativeMarks: 1,
        isAiGenerated: false,
        verificationStatus: 'UNVERIFIED_IMPORTED',
      });
    const q2 = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'MCQ_SINGLE',
        difficulty: 'EASY',
        stemMarkdown: 'SI unit of force is:',
        options: [
          { optionKey: 'A', optionText: 'Joule', isCorrect: false },
          { optionKey: 'B', optionText: 'Newton', isCorrect: true },
        ],
        correctAnswerKey: 'B',
        marks: 4,
        negativeMarks: 1,
        isAiGenerated: false,
        verificationStatus: 'UNVERIFIED_IMPORTED',
      });
    const q3 = await request(app)
      .post('/api/v1/exams/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        questionType: 'DESCRIPTIVE',
        difficulty: 'MEDIUM',
        stemMarkdown: 'Explain conservation of angular momentum concisely.',
        correctAnswerKey: 'angular momentum remains conserved when external torque zero',
        marks: 4,
        negativeMarks: 0,
        isAiGenerated: false,
        verificationStatus: 'UNVERIFIED_IMPORTED',
      });

    // Create mock test
    const mtRes = await request(app)
      .post('/api/v1/exams/mock-tests')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        examId: 'exam_jee_1',
        title: 'JEE Mixed Objective + Subjective Paper',
        testKind: 'CUSTOM',
        durationMinutes: 60,
        questionIds: [q1.body.data.question.id, q2.body.data.question.id, q3.body.data.question.id],
      });
    expect(mtRes.status).toBe(201);

    // Start attempt
    const startRes = await request(app)
      .post('/api/v1/exams/attempts/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mockTestId: mtRes.body.data.mockTest.id });
    expect(startRes.status).toBe(201);
    const attemptId = startRes.body.data.attempt.id;

    // Modify exam config AFTER attempt started -> snapshot remains frozen!
    await examRepository.upsertExamConfig({
      code: 'JEE-MAIN-MOCK',
      name: 'JEE Main Modified Later',
      category: LearnerCategory.COMPETITIVE,
      syllabusVersion: '2027.0',
      durationMinutes: 180,
      totalMarks: 500,
      positiveMarks: 10,
      negativeMarks: 5,
    });

    // Save responses
    await request(app)
      .patch(`/api/v1/exams/attempts/${attemptId}/responses`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        questionId: q1.body.data.question.id,
        selectedAnswer: 'C, A', // multi-choice order independent
        isMarkedForReview: true,
        timeSpentSeconds: 30,
      });

    // Submit with q1 correct (+4), q2 wrong (-1), q3 subjective AI-estimated/heuristic
    const subRes = await request(app)
      .post(`/api/v1/exams/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        responses: [
          { questionId: q2.body.data.question.id, selectedAnswer: 'A', timeSpentSeconds: 20 },
          {
            questionId: q3.body.data.question.id,
            selectedAnswer: 'When external torque is zero angular momentum stays conserved',
            timeSpentSeconds: 45,
          },
        ],
      });
    expect(subRes.status).toBe(200);
    const evaluated = subRes.body.data.attempt;
    expect(evaluated.configSnapshot.positiveMarks).toBe(4); // Frozen snapshot respected!
    expect(evaluated.resultReport.hasAiEstimatedSubjective).toBe(true);
    expect(evaluated.responses.find((r: any) => r.questionId === q1.body.data.question.id).marksAwarded).toBe(4);
    expect(evaluated.responses.find((r: any) => r.questionId === q2.body.data.question.id).marksAwarded).toBe(-1);

    // Timer expiry auto-submit check
    const start2 = await request(app)
      .post('/api/v1/exams/attempts/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mockTestId: mtRes.body.data.mockTest.id });
    const expiredId = start2.body.data.attempt.id;
    // Simulate clock passing attempt endsAt
    attemptsStore.find((a) => a.id === expiredId).endsAt = new Date(Date.now() - 5000);
    const fetchExpired = await request(app)
      .get(`/api/v1/exams/attempts/${expiredId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(fetchExpired.status).toBe(200);
    expect(fetchExpired.body.data.attempt.status).toBe('AUTO_SUBMITTED');

    // Student B cannot view Student A's attempt
    const privacyRes = await request(app)
      .get(`/api/v1/exams/attempts/${attemptId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(privacyRes.status).toBe(404);
  });

  it('generates and grades AI DPPs, manages bookmarks/collections, and computes analytics honestly', async () => {
    vi.spyOn(aiProvider, 'generateStructured').mockResolvedValueOnce({
      data: {
        questions: [
          {
            questionType: 'MCQ_SINGLE',
            difficulty: 'EASY',
            stemMarkdown: 'What is acceleration due to gravity near Earth surface?',
            options: [
              { optionKey: 'A', optionText: '9.8 m/s^2', isCorrect: true },
              { optionKey: 'B', optionText: '1.6 m/s^2', isCorrect: false },
            ],
            correctAnswerKey: 'A',
            explanationMarkdown: 'Standard g = 9.8 m/s^2.',
          },
          {
            questionType: 'TRUE_FALSE',
            difficulty: 'EASY',
            stemMarkdown: 'Momentum is a scalar quantity.',
            options: [
              { optionKey: 'A', optionText: 'True', isCorrect: false },
              { optionKey: 'B', optionText: 'False', isCorrect: true },
            ],
            correctAnswerKey: 'B',
            explanationMarkdown: 'Momentum has both magnitude and direction.',
          },
        ],
      },
      rawText: '{}',
      modelUsed: 'gemini-3.5-flash',
      inputTokens: 100,
      outputTokens: 100,
      latencyMs: 200,
    });

    const dppRes = await request(app)
      .post('/api/v1/exams/dpp/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        dppKind: 'DAILY',
        examId: 'exam_jee_1',
        topicPrompt: 'Mechanics Basics',
        questionCount: 2,
        useAiGeneration: true,
      });
    expect(dppRes.status).toBe(201);
    const dpp = dppRes.body.data.dpp;
    expect(dpp.items).toHaveLength(2);
    expect(dpp.items[0].question.verificationStatus).toBe('AI_GENERATED');

    const submitDpp = await request(app)
      .post(`/api/v1/exams/dpp/${dpp.id}/submit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        answers: [
          { questionId: dpp.items[0].question.id, answer: 'A' },
          { questionId: dpp.items[1].question.id, answer: 'A' }, // wrong -> feeds IncorrectQuestion
        ],
      });
    expect(submitDpp.status).toBe(200);
    expect(submitDpp.body.data.dpp.accuracyPercent).toBe(50);

    // Collections & Bookmarks
    const colRes = await request(app)
      .post('/api/v1/exams/collections')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Tricky Mechanics', description: 'Revise before exam' });
    expect(colRes.status).toBe(201);

    const bmRes = await request(app)
      .post('/api/v1/exams/bookmarks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        questionId: dpp.items[1].question.id,
        collectionId: colRes.body.data.collection.id,
        personalNote: 'Remember momentum is a vector!',
      });
    expect(bmRes.status).toBe(201);

    const incRes = await request(app)
      .get('/api/v1/exams/incorrect')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(incRes.status).toBe(200);
    expect(incRes.body.data.items).toHaveLength(1);

    // Mark incorrect item mastered
    const masterRes = await request(app)
      .patch(`/api/v1/exams/incorrect/${incRes.body.data.items[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mastered: true, notes: 'Cleared after review' });
    expect(masterRes.status).toBe(200);
    expect(masterRes.body.data.item.mastered).toBe(true);

    // Analytics report
    const analyticsRes = await request(app)
      .get('/api/v1/exams/analytics')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.analytics.totalDpps).toBe(1);
    expect(analyticsRes.body.data.analytics.comparativeNotice).toContain(
      'not calculated',
    );
  });
});
