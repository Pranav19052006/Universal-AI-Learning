import {
  AccountStatus,
  LearnerCategory,
  PreferredStudySlot,
  Prisma,
  RevisionRating,
  RevisionScheduleStatus,
  RoleCode,
  StudyPlanStatus,
  StudyTaskStatus,
  SyllabusTopicStatus,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import { plannerRepository } from '../repositories/planner.repository';
import { signAccessToken } from '../utils/crypto';

function makeStudent(id: string, email: string): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999996${id.slice(-4)}`,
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
    profile: null,
    settings: null,
  };
}

describe('Part 9 — Smart Study Planner, Revision Engine & Analytics API', () => {
  const app = createApp();
  const studentA = makeStudent('stu_pl_0001', 'studenta_pl@example.com');
  const studentB = makeStudent('stu_pl_0002', 'studentb_pl@example.com');

  const tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
  const tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;

  let goalsStore: any[] = [];
  let availabilityStore: Map<string, any> = new Map();
  let plansStore: any[] = [];
  let sessionsStore: any[] = [];
  let syllabusStore: any[] = [];
  let milestonesStore: any[] = [];
  let revisionsStore: any[] = [];
  let remindersStore: any[] = [];
  let signalsStore: any = {};

  beforeEach(() => {
    vi.restoreAllMocks();
    goalsStore = [];
    availabilityStore = new Map();
    plansStore = [];
    sessionsStore = [];
    syllabusStore = [];
    milestonesStore = [];
    revisionsStore = [];
    remindersStore = [];

    signalsStore = {
      flashcards: [
        {
          id: 'fc_1',
          frontQuestion: 'State Faraday Law of Electromagnetic Induction',
          subjectName: 'Physics',
          topicName: 'Electromagnetic Induction',
          masteryStatus: 'REVISION',
          nextReviewAt: new Date(Date.now() - 3600_000),
        },
      ],
      incorrectQuestions: [
        {
          id: 'inc_1',
          questionId: 'q_inc_1',
          timesMissed: 3,
          question: {
            id: 'q_inc_1',
            stemMarkdown: 'Calculate mutual inductance of two coaxial solenoids.',
            recommendedTimeSeconds: 90,
            subject: { name: 'Physics' },
            topic: { title: 'Electromagnetic Induction' },
            subtopic: 'Mutual Inductance',
          },
        },
      ],
      bookmarks: [],
      testResponses: [
        {
          isCorrect: false,
          timeSpentSeconds: 180,
          question: {
            recommendedTimeSeconds: 90,
            subject: { name: 'Physics' },
            chapter: { title: 'Electrostatics & Magnetism' },
            topic: { title: 'Electromagnetic Induction' },
          },
        },
        {
          isCorrect: false,
          timeSpentSeconds: 150,
          question: {
            recommendedTimeSeconds: 90,
            subject: { name: 'Physics' },
            chapter: { title: 'Electrostatics & Magnetism' },
            topic: { title: 'Electromagnetic Induction' },
          },
        },
      ],
      testAttempts: [
        {
          id: 'att_p9_1',
          title: 'Physics Mock 1',
          totalScore: new Prisma.Decimal(40),
          maxScore: new Prisma.Decimal(100),
          accuracyPercent: new Prisma.Decimal(40),
          submittedAt: new Date(),
          startedAt: new Date(),
        },
      ],
      dppSets: [],
    };

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id: string) => {
      if (id === studentA.id) return studentA;
      if (id === studentB.id) return studentB;
      return null;
    });

    vi.spyOn(prisma.topicMastery, 'upsert').mockResolvedValue({} as any);

    vi.spyOn(plannerRepository, 'upsertGoal').mockImplementation(async (params: any) => {
      const now = new Date();
      const row = {
        id: `goal_${goalsStore.length + 1}`,
        userId: params.userId,
        examId: params.examId ?? null,
        goalCategory: params.goalCategory,
        educationLevel: params.educationLevel,
        courseOrDegree: params.courseOrDegree,
        targetTitle: params.targetTitle,
        examDate: params.examDate ?? null,
        targetScore: params.targetScore ?? null,
        subjectsJson: params.subjects,
        completedChaptersJson: params.completedChapters,
        pendingChaptersJson: params.pendingChapters,
        strongSubjectsJson: params.strongSubjects,
        weakSubjectsJson: params.weakSubjects,
        skillTagsJson: params.skillTags,
        isActive: true,
        exam: null,
        createdAt: now,
        updatedAt: now,
      };
      goalsStore.forEach((g) => {
        if (g.userId === params.userId) g.isActive = false;
      });
      goalsStore.push(row);
      return row;
    });

    vi.spyOn(plannerRepository, 'listGoalsForUser').mockImplementation(async (userId: string) =>
      goalsStore.filter((g) => g.userId === userId),
    );
    vi.spyOn(plannerRepository, 'getActiveGoalForUser').mockImplementation(
      async (userId: string) =>
        goalsStore.find((g) => g.userId === userId && g.isActive) ?? null,
    );

    vi.spyOn(plannerRepository, 'upsertAvailability').mockImplementation(async (params: any) => {
      const row = {
        id: `avail_${params.userId}`,
        userId: params.userId,
        dailyStudyHours: params.dailyStudyHours,
        preferredSlot: params.preferredSlot ?? PreferredStudySlot.EVENING,
        preferredStartTime: params.preferredStartTime ?? null,
        weeklyHolidaysJson: params.weeklyHolidays,
        unavailableDatesJson: params.unavailableDates,
        updatedAt: new Date(),
      };
      availabilityStore.set(params.userId, row);
      return row;
    });
    vi.spyOn(plannerRepository, 'getAvailabilityForUser').mockImplementation(
      async (userId: string) => availabilityStore.get(userId) ?? null,
    );

    vi.spyOn(plannerRepository, 'createStudyPlanWithTasks').mockImplementation(
      async (params: any) => {
        const now = new Date();
        const planId = `plan_${plansStore.length + 1}`;
        const row = {
          id: planId,
          userId: params.userId,
          goalId: params.goalId ?? null,
          examId: params.examId ?? null,
          title: params.title,
          planKind: params.planKind,
          startDate: params.startDate,
          targetDate: params.targetDate,
          dailyTargetMinutes: params.dailyTargetMinutes,
          status: StudyPlanStatus.ACTIVE,
          explanation: params.explanation ?? null,
          createdAt: now,
          updatedAt: now,
          tasks: params.tasks.map((t: any, idx: number) => ({
            id: `task_${planId}_${idx + 1}`,
            planId,
            userId: params.userId,
            subjectId: t.subjectId ?? null,
            subjectName: t.subjectName,
            chapterTitle: t.chapterTitle ?? null,
            topicTitle: t.topicTitle,
            activityType: t.activityType,
            estimatedMinutes: t.estimatedMinutes,
            priority: t.priority,
            scheduledDate: t.scheduledDate,
            timeSlotLabel: t.timeSlotLabel ?? null,
            status: StudyTaskStatus.PENDING,
            linkedResourceId: t.linkedResourceId ?? null,
            linkedDppOrTestRef: t.linkedDppOrTestRef ?? null,
            adaptationReason: t.adaptationReason ?? null,
            completedAt: null,
          })),
        };
        plansStore.push(row);
        return row;
      },
    );

    vi.spyOn(plannerRepository, 'listStudyPlansForUser').mockImplementation(async (userId: string) =>
      plansStore.filter((p) => p.userId === userId),
    );
    vi.spyOn(plannerRepository, 'findStudyPlanForUser').mockImplementation(
      async (planId: string, userId: string) =>
        plansStore.find((p) => p.id === planId && p.userId === userId) ?? null,
    );
    vi.spyOn(plannerRepository, 'findTaskForUser').mockImplementation(
      async (taskId: string, userId: string) => {
        for (const p of plansStore) {
          if (p.userId !== userId) continue;
          const t = p.tasks.find((item: any) => item.id === taskId);
          if (t) return t;
        }
        return null;
      },
    );
    vi.spyOn(plannerRepository, 'updateTask').mockImplementation(
      async (taskId: string, userId: string, data: any) => {
        for (const p of plansStore) {
          if (p.userId !== userId) continue;
          const t = p.tasks.find((item: any) => item.id === taskId);
          if (t) {
            for (const [k, v] of Object.entries(data)) {
              if (v !== undefined) t[k] = v;
            }
            return t;
          }
        }
        return null;
      },
    );
    vi.spyOn(plannerRepository, 'updateStudyPlanExplanation').mockImplementation(
      async (planId: string, userId: string, explanation: string) => {
        const plan = plansStore.find((p) => p.id === planId && p.userId === userId);
        if (!plan) return null;
        plan.explanation = explanation;
        return plan;
      },
    );
    vi.spyOn(plannerRepository, 'deleteStudyPlan').mockImplementation(
      async (planId: string, userId: string) => {
        const before = plansStore.length;
        plansStore = plansStore.filter((p) => !(p.id === planId && p.userId === userId));
        return plansStore.length < before;
      },
    );

    vi.spyOn(plannerRepository, 'createStudySession').mockImplementation(async (params: any) => {
      const now = new Date();
      const row = {
        id: `sess_${sessionsStore.length + 1}`,
        userId: params.userId,
        planTaskId: params.planTaskId ?? null,
        subjectName: params.subjectName,
        topicTitle: params.topicTitle,
        activityType: params.activityType,
        durationMinutes: params.durationMinutes,
        focusRating: params.focusRating ?? null,
        notes: params.notes ?? null,
        startedAt: now,
        endedAt: now,
      };
      sessionsStore.push(row);
      return row;
    });
    vi.spyOn(plannerRepository, 'listStudySessionsForUser').mockImplementation(
      async (userId: string) => sessionsStore.filter((s) => s.userId === userId),
    );

    vi.spyOn(plannerRepository, 'upsertSyllabusProgress').mockImplementation(async (params: any) => {
      const existing = syllabusStore.find(
        (s) =>
          s.userId === params.userId &&
          s.subjectName === params.subjectName &&
          s.chapterTitle === params.chapterTitle &&
          s.topicTitle === params.topicTitle,
      );
      if (existing) {
        existing.status = params.status;
        if (params.selfDifficulty !== undefined) existing.selfDifficulty = params.selfDifficulty;
        existing.updatedAt = new Date();
        return existing;
      }
      const row = {
        id: `syl_${syllabusStore.length + 1}`,
        ...params,
        practiceAttempts: 0,
        practiceAccuracy: null,
        revisionCount: 0,
        selfDifficulty: params.selfDifficulty ?? null,
        lastPracticedAt: null,
        updatedAt: new Date(),
      };
      syllabusStore.push(row);
      return row;
    });
    vi.spyOn(plannerRepository, 'listSyllabusProgressForUser').mockImplementation(
      async (userId: string) => syllabusStore.filter((s) => s.userId === userId),
    );

    vi.spyOn(plannerRepository, 'createMilestone').mockImplementation(async (params: any) => {
      const row = { id: `ms_${milestonesStore.length + 1}`, ...params };
      milestonesStore.push(row);
      return row;
    });
    vi.spyOn(plannerRepository, 'listMilestonesForGoal').mockImplementation(
      async (userId: string, goalId: string) =>
        milestonesStore.filter((m) => m.userId === userId && m.goalId === goalId),
    );

    vi.spyOn(plannerRepository, 'upsertRevisionSchedule').mockImplementation(async (params: any) => {
      const existing = revisionsStore.find(
        (r) =>
          r.userId === params.userId &&
          r.sourceKind === params.sourceKind &&
          r.sourceRefId === params.sourceRefId,
      );
      if (existing) {
        existing.title = params.title;
        return existing;
      }
      const row = {
        id: `rev_${revisionsStore.length + 1}`,
        userId: params.userId,
        sourceKind: params.sourceKind,
        sourceRefId: params.sourceRefId,
        title: params.title,
        subjectName: params.subjectName ?? null,
        topicName: params.topicName ?? null,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 0,
        dueAt: params.dueAt,
        status: RevisionScheduleStatus.DUE,
        lastRating: null,
        reviewCount: 0,
        correctReviews: 0,
      };
      revisionsStore.push(row);
      return row;
    });
    vi.spyOn(plannerRepository, 'listRevisionSchedulesForUser').mockImplementation(
      async (userId: string) => revisionsStore.filter((r) => r.userId === userId),
    );
    vi.spyOn(plannerRepository, 'findRevisionScheduleForUser').mockImplementation(
      async (id: string, userId: string) =>
        revisionsStore.find((r) => r.id === id && r.userId === userId) ?? null,
    );
    vi.spyOn(plannerRepository, 'recordRevisionRating').mockImplementation(async (params: any) => {
      const item = revisionsStore.find(
        (r) => r.id === params.scheduleId && r.userId === params.userId,
      );
      item.easeFactor = params.easeFactor;
      item.intervalDays = params.intervalDays;
      item.repetitions = params.repetitions;
      item.dueAt = params.dueAt;
      item.status = params.status;
      item.lastRating = params.rating;
      item.reviewCount += 1;
      if (params.isCorrect) item.correctReviews += 1;
      return item;
    });

    vi.spyOn(plannerRepository, 'createReminderWithNotification').mockImplementation(
      async (params: any) => {
        const row = {
          id: `rem_${remindersStore.length + 1}`,
          ...params,
          isSent: false,
        };
        remindersStore.push(row);
        return row;
      },
    );
    vi.spyOn(plannerRepository, 'listRemindersForUser').mockImplementation(
      async (userId: string) => remindersStore.filter((r) => r.userId === userId),
    );

    vi.spyOn(plannerRepository, 'collectLearningSignalsForUser').mockImplementation(
      async () => signalsStore,
    );
  });

  it('creates study goal, sets availability, generates realistic plan, completes tasks, tracks syllabus, and adapts missed tasks with confirmation', async () => {
    const goalRes = await request(app)
      .post('/api/v1/planner/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        goalCategory: LearnerCategory.COMPETITIVE,
        educationLevel: 'Class 12',
        courseOrDegree: 'JEE Main 2027',
        targetTitle: 'JEE Main Physics & Calculus Mastery',
        examDate: new Date(Date.now() + 45 * 86_400_000).toISOString().slice(0, 10),
        targetScore: '99 percentile',
        subjects: ['Physics', 'Mathematics'],
        completedChapters: ['Kinematics'],
        pendingChapters: ['Electromagnetic Induction', 'Definite Integrals'],
        weakSubjects: ['Physics'],
      });
    expect(goalRes.status).toBe(201);

    const availRes = await request(app)
      .put('/api/v1/planner/availability')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        dailyStudyHours: 1.5, // 90 mins/day max cap
        preferredSlot: 'EVENING',
        weeklyHolidays: ['SUNDAY'],
      });
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.availability.dailyStudyHours).toBe(1.5);

    const upcomingMonday = new Date();
    const daysUntilMonday = (1 - upcomingMonday.getUTCDay() + 7) % 7 || 7;
    upcomingMonday.setUTCDate(upcomingMonday.getUTCDate() + daysUntilMonday);
    const startDateIso = upcomingMonday.toISOString().slice(0, 10);
    const upcomingSunday = new Date(upcomingMonday);
    upcomingSunday.setUTCDate(upcomingSunday.getUTCDate() + 6);
    const sundayIso = upcomingSunday.toISOString().slice(0, 10);

    const planRes = await request(app)
      .post('/api/v1/planner/plans/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        planKind: 'WEEKLY',
        daysCount: 7,
        startDate: startDateIso, // Upcoming Monday
      });
    expect(planRes.status).toBe(201);
    const plan = planRes.body.data.plan;
    expect(plan.dailyTargetMinutes).toBe(90);
    expect(plan.tasks.length).toBeGreaterThan(0);

    // Check daily sum never exceeds 90 mins & skips Sunday
    const byDate = new Map<string, number>();
    for (const t of plan.tasks) {
      expect(t.scheduledDate).not.toBe(sundayIso);
      byDate.set(t.scheduledDate, (byDate.get(t.scheduledDate) ?? 0) + t.estimatedMinutes);
    }
    for (const mins of byDate.values()) {
      expect(mins).toBeLessThanOrEqual(90);
    }

    // Complete first task -> creates StudySession + updates Syllabus
    const firstTaskId = plan.tasks[0].id;
    const compRes = await request(app)
      .patch(`/api/v1/planner/tasks/${firstTaskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'COMPLETED', focusRating: 5 });
    expect(compRes.status).toBe(200);
    expect(compRes.body.data.task.status).toBe('COMPLETED');

    // Mark second task MISSED -> triggers Adaptive Reschedule proposal requiring confirmation
    const secondTaskId = plan.tasks[1].id;
    await request(app)
      .patch(`/api/v1/planner/tasks/${secondTaskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'MISSED' });

    const proposeRes = await request(app)
      .post('/api/v1/planner/plans/adapt')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ planId: plan.id, confirmApply: false });
    expect(proposeRes.status).toBe(200);
    expect(proposeRes.body.data.proposal.requiresConfirmation).toBe(true);
    expect(proposeRes.body.data.proposal.proposedChanges).toHaveLength(1);

    const applyRes = await request(app)
      .post('/api/v1/planner/plans/adapt')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ planId: plan.id, confirmApply: true });
    expect(applyRes.status).toBe(200);
    const updatedTasks = applyRes.body.data.appliedPlan.tasks;
    // Completed task preserved!
    expect(updatedTasks.find((t: any) => t.id === firstTaskId).status).toBe('COMPLETED');
    // Missed task rescheduled to PENDING!
    expect(updatedTasks.find((t: any) => t.id === secondTaskId).status).toBe('PENDING');

    // Update syllabus & inspect exam countdown
    await request(app)
      .put('/api/v1/planner/syllabus')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        subjectName: 'Physics',
        chapterTitle: 'Electromagnetic Induction',
        topicTitle: 'Lenz Law',
        status: SyllabusTopicStatus.NEEDS_REVISION,
        selfDifficulty: 5,
      });

    const cdRes = await request(app)
      .get('/api/v1/planner/countdown')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(cdRes.status).toBe(200);
    expect(cdRes.body.data.countdown.needsRevisionCount).toBe(1);

    // Student B isolation check
    const crossTask = await request(app)
      .patch(`/api/v1/planner/tasks/${firstTaskId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ status: 'COMPLETED' });
    expect(crossTask.status).toBe(404);
  });

  it('syncs deduplicated revisions from flashcards & incorrect questions, rates spaced repetition, detects weak topics, and computes real analytics', async () => {
    const rev1 = await request(app)
      .get('/api/v1/planner/revisions')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(rev1.status).toBe(200);
    // Synced fc_1 (flashcard) + q_inc_1 (incorrect question) without duplicates
    const allItems = [
      ...rev1.body.data.summary.todayList,
      ...rev1.body.data.summary.overdueList,
      ...rev1.body.data.summary.upcomingList,
    ];
    expect(allItems.length).toBeGreaterThanOrEqual(2);

    // Calling again does not duplicate revision tasks!
    const rev2 = await request(app)
      .get('/api/v1/planner/revisions')
      .set('Authorization', `Bearer ${tokenA}`);
    const allItems2 = [
      ...rev2.body.data.summary.todayList,
      ...rev2.body.data.summary.overdueList,
      ...rev2.body.data.summary.upcomingList,
    ];
    expect(allItems2.length).toBe(allItems.length);

    // Rate a revision item GOOD -> increases interval/repetitions
    const targetRev = allItems[0];
    const rateRes = await request(app)
      .post(`/api/v1/planner/revisions/${targetRev.id}/rate`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ rating: RevisionRating.GOOD, notes: 'Recalled equation cleanly' });
    expect(rateRes.status).toBe(200);
    expect(rateRes.body.data.schedule.repetitions).toBe(1);

    // Weak topics detection
    const weakRes = await request(app)
      .get('/api/v1/planner/weak-topics')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(weakRes.status).toBe(200);
    expect(weakRes.body.data.weakTopics.length).toBeGreaterThan(0);
    expect(weakRes.body.data.weakTopics[0].topicName).toBe('Electromagnetic Induction');
    expect(weakRes.body.data.weakTopics[0].confidence).toBe('HIGH');

    // Comprehensive analytics & Study Assistant
    const anRes = await request(app)
      .get('/api/v1/planner/analytics')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(anRes.status).toBe(200);
    expect(anRes.body.data.analytics.examination.mockTestsCompleted).toBe(1);
    expect(anRes.body.data.analytics.honestyNotice).toContain('Unsupported rank');

    const asstRes = await request(app)
      .post('/api/v1/planner/assistant/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: 'What should I study today?', useAi: false });
    expect(asstRes.status).toBe(200);
    expect(asstRes.body.data.reply.answerMarkdown).toContain('Electromagnetic Induction');
  });
});
