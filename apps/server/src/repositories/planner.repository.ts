import {
  LearnerCategory,
  NotificationCategory,
  PreferredStudySlot,
  Prisma,
  ReminderTriggerType,
  RevisionRating,
  RevisionScheduleStatus,
  RevisionSourceKind,
  StudyActivityType,
  StudyPlanKind,
  StudyPlanStatus,
  StudyTaskStatus,
  SyllabusTopicStatus,
  TaskPriority,
} from '@prisma/client';
import type {
  ExamCountdownDTO,
  LearningGoalDTO,
  RevisionScheduleDTO,
  StudyAvailabilityDTO,
  StudyPlanDTO,
  StudyPlanTaskDTO,
  StudyReminderDTO,
  StudySessionDTO,
  SyllabusProgressDTO,
} from '@universal-ai-learning/shared';
import { prisma } from '../config/database';

function parseStringArray(val: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(val) ? (val as unknown[]).map((x) => String(x)) : [];
}

export function mapLearningGoalDTO(row: {
  id: string;
  goalCategory: LearnerCategory;
  educationLevel: string;
  courseOrDegree: string;
  examId: string | null;
  targetTitle: string;
  examDate: Date | null;
  targetScore: string | null;
  subjectsJson: Prisma.JsonValue | null;
  completedChaptersJson: Prisma.JsonValue | null;
  pendingChaptersJson: Prisma.JsonValue | null;
  strongSubjectsJson: Prisma.JsonValue | null;
  weakSubjectsJson: Prisma.JsonValue | null;
  skillTagsJson: Prisma.JsonValue | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  exam?: { name: string } | null;
}): LearningGoalDTO {
  return {
    id: row.id,
    goalCategory: row.goalCategory,
    educationLevel: row.educationLevel,
    courseOrDegree: row.courseOrDegree,
    examId: row.examId,
    examName: row.exam?.name ?? null,
    targetTitle: row.targetTitle,
    examDate: row.examDate ? row.examDate.toISOString().slice(0, 10) : null,
    targetScore: row.targetScore,
    subjects: parseStringArray(row.subjectsJson),
    completedChapters: parseStringArray(row.completedChaptersJson),
    pendingChapters: parseStringArray(row.pendingChaptersJson),
    strongSubjects: parseStringArray(row.strongSubjectsJson),
    weakSubjects: parseStringArray(row.weakSubjectsJson),
    skillTags: parseStringArray(row.skillTagsJson),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapStudyAvailabilityDTO(row: {
  id: string;
  dailyStudyHours: number;
  preferredSlot: PreferredStudySlot;
  preferredStartTime: string | null;
  weeklyHolidaysJson: Prisma.JsonValue | null;
  unavailableDatesJson: Prisma.JsonValue | null;
  updatedAt: Date;
}): StudyAvailabilityDTO {
  return {
    id: row.id,
    dailyStudyHours: row.dailyStudyHours,
    preferredSlot: row.preferredSlot,
    preferredStartTime: row.preferredStartTime,
    weeklyHolidays: parseStringArray(row.weeklyHolidaysJson),
    unavailableDates: parseStringArray(row.unavailableDatesJson),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapStudyTaskDTO(row: {
  id: string;
  planId: string;
  subjectId: string | null;
  subjectName: string;
  chapterTitle: string | null;
  topicTitle: string;
  activityType: StudyActivityType;
  estimatedMinutes: number;
  priority: TaskPriority;
  scheduledDate: Date;
  timeSlotLabel: string | null;
  status: StudyTaskStatus;
  linkedResourceId: string | null;
  linkedDppOrTestRef: string | null;
  adaptationReason: string | null;
  completedAt: Date | null;
}): StudyPlanTaskDTO {
  return {
    id: row.id,
    planId: row.planId,
    subjectId: row.subjectId,
    subjectName: row.subjectName,
    chapterTitle: row.chapterTitle,
    topicTitle: row.topicTitle,
    activityType: row.activityType,
    estimatedMinutes: row.estimatedMinutes,
    priority: row.priority,
    scheduledDate: row.scheduledDate.toISOString().slice(0, 10),
    timeSlotLabel: row.timeSlotLabel,
    status: row.status,
    linkedResourceId: row.linkedResourceId,
    linkedDppOrTestRef: row.linkedDppOrTestRef,
    adaptationReason: row.adaptationReason,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

export function mapStudyPlanDTO(row: {
  id: string;
  goalId: string | null;
  examId: string | null;
  title: string;
  planKind: StudyPlanKind;
  startDate: Date;
  targetDate: Date;
  dailyTargetMinutes: number;
  status: StudyPlanStatus;
  explanation: string | null;
  createdAt: Date;
  updatedAt: Date;
  tasks: Parameters<typeof mapStudyTaskDTO>[0][];
}): StudyPlanDTO {
  return {
    id: row.id,
    goalId: row.goalId,
    examId: row.examId,
    title: row.title,
    planKind: row.planKind,
    startDate: row.startDate.toISOString().slice(0, 10),
    targetDate: row.targetDate.toISOString().slice(0, 10),
    dailyTargetMinutes: row.dailyTargetMinutes,
    status: row.status,
    explanation: row.explanation,
    tasks: row.tasks.map(mapStudyTaskDTO),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapStudySessionDTO(row: {
  id: string;
  planTaskId: string | null;
  subjectName: string;
  topicTitle: string;
  activityType: StudyActivityType;
  durationMinutes: number;
  focusRating: number | null;
  notes: string | null;
  startedAt: Date;
  endedAt: Date | null;
}): StudySessionDTO {
  return {
    id: row.id,
    planTaskId: row.planTaskId,
    subjectName: row.subjectName,
    topicTitle: row.topicTitle,
    activityType: row.activityType,
    durationMinutes: row.durationMinutes,
    focusRating: row.focusRating,
    notes: row.notes,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
  };
}

export function mapSyllabusProgressDTO(row: {
  id: string;
  subjectName: string;
  chapterTitle: string;
  topicTitle: string;
  status: SyllabusTopicStatus;
  practiceAttempts: number;
  practiceAccuracy: Prisma.Decimal | number | null;
  revisionCount: number;
  selfDifficulty: number | null;
  lastPracticedAt: Date | null;
  updatedAt: Date;
}): SyllabusProgressDTO {
  return {
    id: row.id,
    subjectName: row.subjectName,
    chapterTitle: row.chapterTitle,
    topicTitle: row.topicTitle,
    status: row.status,
    practiceAttempts: row.practiceAttempts,
    practiceAccuracy: row.practiceAccuracy !== null ? Number(row.practiceAccuracy) : null,
    revisionCount: row.revisionCount,
    selfDifficulty: row.selfDifficulty,
    lastPracticedAt: row.lastPracticedAt ? row.lastPracticedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapRevisionScheduleDTO(row: {
  id: string;
  sourceKind: RevisionSourceKind;
  sourceRefId: string;
  title: string;
  subjectName: string | null;
  topicName: string | null;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: Date;
  status: RevisionScheduleStatus;
  lastRating: RevisionRating | null;
  reviewCount: number;
  correctReviews: number;
}): RevisionScheduleDTO {
  return {
    id: row.id,
    sourceKind: row.sourceKind,
    sourceRefId: row.sourceRefId,
    title: row.title,
    subjectName: row.subjectName,
    topicName: row.topicName,
    easeFactor: row.easeFactor,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    dueAt: row.dueAt.toISOString(),
    status: row.status,
    lastRating: row.lastRating,
    reviewCount: row.reviewCount,
    correctReviews: row.correctReviews,
  };
}

export function mapReminderDTO(row: {
  id: string;
  triggerType: ReminderTriggerType;
  title: string;
  body: string;
  scheduledFor: Date;
  isSent: boolean;
}): StudyReminderDTO {
  return {
    id: row.id,
    triggerType: row.triggerType,
    title: row.title,
    body: row.body,
    scheduledFor: row.scheduledFor.toISOString(),
    isSent: row.isSent,
  };
}

export class PlannerRepository {
  // Goals
  async upsertGoal(params: {
    userId: string;
    goalId?: string | null;
    goalCategory: LearnerCategory;
    educationLevel: string;
    courseOrDegree: string;
    examId?: string | null;
    targetTitle: string;
    examDate?: Date | null;
    targetScore?: string | null;
    subjects: string[];
    completedChapters: string[];
    pendingChapters: string[];
    strongSubjects: string[];
    weakSubjects: string[];
    skillTags: string[];
  }) {
    if (params.goalId) {
      const existing = await prisma.learningGoal.findFirst({
        where: { id: params.goalId, userId: params.userId },
      });
      if (existing) {
        return prisma.learningGoal.update({
          where: { id: existing.id },
          data: {
            goalCategory: params.goalCategory,
            educationLevel: params.educationLevel,
            courseOrDegree: params.courseOrDegree,
            examId: params.examId ?? null,
            targetTitle: params.targetTitle,
            examDate: params.examDate ?? null,
            targetScore: params.targetScore ?? null,
            subjectsJson: params.subjects,
            completedChaptersJson: params.completedChapters,
            pendingChaptersJson: params.pendingChapters,
            strongSubjectsJson: params.strongSubjects,
            weakSubjectsJson: params.weakSubjects,
            skillTagsJson: params.skillTags,
          },
          include: { exam: { select: { name: true } } },
        });
      }
    }

    await prisma.learningGoal.updateMany({
      where: { userId: params.userId, isActive: true },
      data: { isActive: false },
    });

    return prisma.learningGoal.create({
      data: {
        userId: params.userId,
        goalCategory: params.goalCategory,
        educationLevel: params.educationLevel,
        courseOrDegree: params.courseOrDegree,
        examId: params.examId ?? null,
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
      },
      include: { exam: { select: { name: true } } },
    });
  }

  async listGoalsForUser(userId: string) {
    return prisma.learningGoal.findMany({
      where: { userId },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
      include: { exam: { select: { name: true } } },
    });
  }

  async getActiveGoalForUser(userId: string) {
    return prisma.learningGoal.findFirst({
      where: { userId, isActive: true },
      orderBy: { updatedAt: 'desc' },
      include: { exam: { select: { name: true } } },
    });
  }

  // Availability
  async upsertAvailability(params: {
    userId: string;
    dailyStudyHours: number;
    preferredSlot: PreferredStudySlot;
    preferredStartTime?: string | null;
    weeklyHolidays: string[];
    unavailableDates: string[];
  }) {
    return prisma.studyAvailability.upsert({
      where: { userId: params.userId },
      update: {
        dailyStudyHours: params.dailyStudyHours,
        preferredSlot: params.preferredSlot,
        preferredStartTime: params.preferredStartTime ?? null,
        weeklyHolidaysJson: params.weeklyHolidays,
        unavailableDatesJson: params.unavailableDates,
      },
      create: {
        userId: params.userId,
        dailyStudyHours: params.dailyStudyHours,
        preferredSlot: params.preferredSlot,
        preferredStartTime: params.preferredStartTime ?? null,
        weeklyHolidaysJson: params.weeklyHolidays,
        unavailableDatesJson: params.unavailableDates,
      },
    });
  }

  async getAvailabilityForUser(userId: string) {
    return prisma.studyAvailability.findUnique({ where: { userId } });
  }

  // Plans & Tasks
  async createStudyPlanWithTasks(params: {
    userId: string;
    goalId?: string | null;
    examId?: string | null;
    title: string;
    planKind: StudyPlanKind;
    startDate: Date;
    targetDate: Date;
    dailyTargetMinutes: number;
    explanation?: string | null;
    tasks: Array<{
      subjectId?: string | null;
      subjectName: string;
      chapterTitle?: string | null;
      topicTitle: string;
      activityType: StudyActivityType;
      estimatedMinutes: number;
      priority: TaskPriority;
      scheduledDate: Date;
      timeSlotLabel?: string | null;
      linkedResourceId?: string | null;
      linkedDppOrTestRef?: string | null;
      adaptationReason?: string | null;
    }>;
  }) {
    return prisma.studyPlan.create({
      data: {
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
        tasks: {
          create: params.tasks.map((t) => ({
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
          })),
        },
      },
      include: { tasks: { orderBy: [{ scheduledDate: 'asc' }, { priority: 'desc' }] } },
    });
  }

  async listStudyPlansForUser(userId: string) {
    return prisma.studyPlan.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { tasks: { orderBy: [{ scheduledDate: 'asc' }, { priority: 'desc' }] } },
    });
  }

  async findStudyPlanForUser(planId: string, userId: string) {
    return prisma.studyPlan.findFirst({
      where: { id: planId, userId },
      include: { tasks: { orderBy: [{ scheduledDate: 'asc' }, { priority: 'desc' }] } },
    });
  }

  async findTaskForUser(taskId: string, userId: string) {
    return prisma.studyPlanTask.findFirst({
      where: { id: taskId, userId },
    });
  }

  async updateTask(
    taskId: string,
    userId: string,
    data: {
      status?: StudyTaskStatus;
      scheduledDate?: Date;
      estimatedMinutes?: number;
      priority?: TaskPriority;
      adaptationReason?: string | null;
      completedAt?: Date | null;
    },
  ) {
    const existing = await this.findTaskForUser(taskId, userId);
    if (!existing) return null;
    return prisma.studyPlanTask.update({
      where: { id: taskId },
      data,
    });
  }

  async updateStudyPlanExplanation(planId: string, userId: string, explanation: string) {
    const existing = await prisma.studyPlan.findFirst({ where: { id: planId, userId } });
    if (!existing) return null;
    return prisma.studyPlan.update({
      where: { id: planId },
      data: { explanation },
      include: { tasks: { orderBy: [{ scheduledDate: 'asc' }, { priority: 'desc' }] } },
    });
  }

  async deleteStudyPlan(planId: string, userId: string): Promise<boolean> {
    const res = await prisma.studyPlan.deleteMany({ where: { id: planId, userId } });
    return res.count > 0;
  }

  // Study Sessions & Syllabus Progress
  async createStudySession(params: {
    userId: string;
    planTaskId?: string | null;
    subjectName: string;
    topicTitle: string;
    activityType: StudyActivityType;
    durationMinutes: number;
    focusRating?: number | null;
    notes?: string | null;
  }) {
    const now = new Date();
    const startedAt = new Date(now.getTime() - params.durationMinutes * 60_000);
    return prisma.studySession.create({
      data: {
        userId: params.userId,
        planTaskId: params.planTaskId ?? null,
        subjectName: params.subjectName,
        topicTitle: params.topicTitle,
        activityType: params.activityType,
        durationMinutes: params.durationMinutes,
        focusRating: params.focusRating ?? null,
        notes: params.notes ?? null,
        startedAt,
        endedAt: now,
      },
    });
  }

  async listStudySessionsForUser(userId: string) {
    return prisma.studySession.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: 100,
    });
  }

  async upsertSyllabusProgress(params: {
    userId: string;
    subjectName: string;
    chapterTitle: string;
    topicTitle: string;
    status: SyllabusTopicStatus;
    selfDifficulty?: number | null;
  }) {
    return prisma.syllabusProgress.upsert({
      where: {
        userId_subjectName_chapterTitle_topicTitle: {
          userId: params.userId,
          subjectName: params.subjectName,
          chapterTitle: params.chapterTitle,
          topicTitle: params.topicTitle,
        },
      },
      update: {
        status: params.status,
        ...(params.selfDifficulty !== undefined
          ? { selfDifficulty: params.selfDifficulty }
          : {}),
      },
      create: {
        userId: params.userId,
        subjectName: params.subjectName,
        chapterTitle: params.chapterTitle,
        topicTitle: params.topicTitle,
        status: params.status,
        selfDifficulty: params.selfDifficulty ?? null,
      },
    });
  }

  async listSyllabusProgressForUser(userId: string) {
    return prisma.syllabusProgress.findMany({
      where: { userId },
      orderBy: [{ subjectName: 'asc' }, { chapterTitle: 'asc' }, { topicTitle: 'asc' }],
    });
  }

  async createMilestone(params: {
    userId: string;
    goalId: string;
    title: string;
    targetDate: Date;
    isCompleted?: boolean;
  }) {
    return prisma.examMilestone.create({
      data: {
        userId: params.userId,
        goalId: params.goalId,
        title: params.title,
        targetDate: params.targetDate,
        isCompleted: params.isCompleted ?? false,
      },
    });
  }

  async listMilestonesForGoal(userId: string, goalId: string) {
    return prisma.examMilestone.findMany({
      where: { userId, goalId },
      orderBy: { targetDate: 'asc' },
    });
  }

  // Spaced Revision Schedules (duplicate-safe via unique userId+sourceKind+sourceRefId)
  async upsertRevisionSchedule(params: {
    userId: string;
    sourceKind: RevisionSourceKind;
    sourceRefId: string;
    title: string;
    subjectName?: string | null;
    topicName?: string | null;
    dueAt: Date;
  }) {
    return prisma.revisionSchedule.upsert({
      where: {
        userId_sourceKind_sourceRefId: {
          userId: params.userId,
          sourceKind: params.sourceKind,
          sourceRefId: params.sourceRefId,
        },
      },
      update: {
        title: params.title,
        ...(params.subjectName ? { subjectName: params.subjectName } : {}),
        ...(params.topicName ? { topicName: params.topicName } : {}),
      },
      create: {
        userId: params.userId,
        sourceKind: params.sourceKind,
        sourceRefId: params.sourceRefId,
        title: params.title,
        subjectName: params.subjectName ?? null,
        topicName: params.topicName ?? null,
        dueAt: params.dueAt,
        status: RevisionScheduleStatus.DUE,
      },
    });
  }

  async listRevisionSchedulesForUser(userId: string) {
    return prisma.revisionSchedule.findMany({
      where: { userId },
      orderBy: [{ dueAt: 'asc' }],
    });
  }

  async findRevisionScheduleForUser(id: string, userId: string) {
    return prisma.revisionSchedule.findFirst({ where: { id, userId } });
  }

  async recordRevisionRating(params: {
    scheduleId: string;
    userId: string;
    rating: RevisionRating;
    notes?: string | null;
    easeFactor: number;
    intervalDays: number;
    repetitions: number;
    dueAt: Date;
    status: RevisionScheduleStatus;
    isCorrect: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.revisionAttempt.create({
        data: {
          scheduleId: params.scheduleId,
          userId: params.userId,
          rating: params.rating,
          notes: params.notes ?? null,
        },
      });
      return tx.revisionSchedule.update({
        where: { id: params.scheduleId },
        data: {
          easeFactor: params.easeFactor,
          intervalDays: params.intervalDays,
          repetitions: params.repetitions,
          dueAt: params.dueAt,
          status: params.status,
          lastRating: params.rating,
          reviewCount: { increment: 1 },
          ...(params.isCorrect ? { correctReviews: { increment: 1 } } : {}),
        },
      });
    });
  }

  // Reminders & Notifications Integration (Part 11 Prep)
  async createReminderWithNotification(params: {
    userId: string;
    triggerType: ReminderTriggerType;
    title: string;
    body: string;
    scheduledFor: Date;
    deepLink?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const reminder = await tx.studyReminder.create({
        data: {
          userId: params.userId,
          triggerType: params.triggerType,
          title: params.title.slice(0, 160),
          body: params.body.slice(0, 500),
          scheduledFor: params.scheduledFor,
        },
      });
      await tx.notification.create({
        data: {
          userId: params.userId,
          category: NotificationCategory.REMINDER,
          title: params.title.slice(0, 160),
          body: params.body.slice(0, 500),
          deepLink: params.deepLink ?? '/planner',
        },
      });
      return reminder;
    });
  }

  async listRemindersForUser(userId: string) {
    return prisma.studyReminder.findMany({
      where: { userId },
      orderBy: { scheduledFor: 'asc' },
      take: 30,
    });
  }

  // Signals from Part 7 & Part 8
  async collectLearningSignalsForUser(userId: string) {
    const [flashcards, incorrectQuestions, bookmarks, testResponses, testAttempts, dppSets] =
      await Promise.all([
        prisma.flashcard.findMany({
          where: { userId },
          take: 50,
          orderBy: { updatedAt: 'desc' },
        }),
        prisma.incorrectQuestion.findMany({
          where: { userId, mastered: false },
          take: 50,
          include: { question: { include: { subject: true, topic: true } } },
        }),
        prisma.questionBookmark.findMany({
          where: { userId },
          take: 40,
          include: { question: { include: { subject: true, topic: true } } },
        }),
        prisma.testResponse.findMany({
          where: { userId },
          include: { question: { include: { subject: true, chapter: true, topic: true } } },
        }),
        prisma.testAttempt.findMany({
          where: { userId, status: { not: 'IN_PROGRESS' } },
          orderBy: { submittedAt: 'asc' },
        }),
        prisma.dailyPracticeSet.findMany({
          where: { userId, status: 'COMPLETED' },
        }),
      ]);

    return {
      flashcards,
      incorrectQuestions,
      bookmarks,
      testResponses,
      testAttempts,
      dppSets,
    };
  }
}

export const plannerRepository = new PlannerRepository();
export type { ExamCountdownDTO };
