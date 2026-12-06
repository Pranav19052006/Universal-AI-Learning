import {
  AIFeatureType,
  ReminderTriggerType,
  StudyActivityType,
  StudyPlanKind,
  StudyTaskStatus,
  SyllabusTopicStatus,
  TaskPriority,
} from '@prisma/client';
import type {
  AdaptiveRescheduleProposalDTO,
  ExamCountdownDTO,
  LearningGoalDTO,
  StudyAvailabilityDTO,
  StudyPlanDTO,
  StudyPlanTaskDTO,
  StudySessionDTO,
  SyllabusProgressDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import {
  mapLearningGoalDTO,
  mapStudyAvailabilityDTO,
  mapStudyPlanDTO,
  mapStudySessionDTO,
  mapStudyTaskDTO,
  mapSyllabusProgressDTO,
  plannerRepository,
} from '../../repositories/planner.repository';
import { AppError } from '../../utils/AppError';
import { aiStudyPlanSuggestionsSchema } from '../../validators/planner.validator';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';

const WEEKDAY_NAMES = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

function isUnavailableDay(
  date: Date,
  weeklyHolidays: string[],
  unavailableDates: string[],
): boolean {
  const dayName = WEEKDAY_NAMES[date.getUTCDay()];
  const isoDate = date.toISOString().slice(0, 10);
  return (
    weeklyHolidays.map((d) => d.toUpperCase()).includes(dayName) ||
    unavailableDates.includes(isoDate)
  );
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export class StudyPlannerService {
  async saveGoal(
    userId: string,
    payload: Omit<Parameters<typeof plannerRepository.upsertGoal>[0], 'userId' | 'examDate'> & {
      examDate?: string | null;
    },
  ): Promise<LearningGoalDTO> {
    const parsedDate = payload.examDate ? new Date(payload.examDate) : null;
    const saved = await plannerRepository.upsertGoal({
      ...payload,
      userId,
      examDate: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null,
    });

    // Seed initial SyllabusProgress rows for pending & completed chapters without duplicates
    const primarySubject = payload.subjects[0] ?? payload.targetTitle;
    for (const ch of payload.pendingChapters) {
      await plannerRepository.upsertSyllabusProgress({
        userId,
        subjectName: primarySubject,
        chapterTitle: ch,
        topicTitle: ch,
        status: SyllabusTopicStatus.NOT_STARTED,
      });
    }
    for (const ch of payload.completedChapters) {
      await plannerRepository.upsertSyllabusProgress({
        userId,
        subjectName: primarySubject,
        chapterTitle: ch,
        topicTitle: ch,
        status: SyllabusTopicStatus.COMPLETED,
      });
    }

    if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
      const daysLeft = Math.max(
        0,
        Math.ceil((parsedDate.getTime() - Date.now()) / 86_400_000),
      );
      await plannerRepository
        .createReminderWithNotification({
          userId,
          triggerType: ReminderTriggerType.EXAM_COUNTDOWN,
          title: `Exam Goal Set: ${payload.targetTitle}`,
          body: `${daysLeft} days remaining until ${parsedDate.toISOString().slice(0, 10)}. Keep your syllabus milestones on track.`,
          scheduledFor: new Date(),
          deepLink: '/planner/countdown',
        })
        .catch(() => undefined);
    }

    return mapLearningGoalDTO(saved);
  }

  async listGoals(userId: string): Promise<LearningGoalDTO[]> {
    const rows = await plannerRepository.listGoalsForUser(userId);
    return rows.map(mapLearningGoalDTO);
  }

  async saveAvailability(
    userId: string,
    payload: Omit<Parameters<typeof plannerRepository.upsertAvailability>[0], 'userId'>,
  ): Promise<StudyAvailabilityDTO> {
    const saved = await plannerRepository.upsertAvailability({ userId, ...payload });
    return mapStudyAvailabilityDTO(saved);
  }

  async getAvailability(userId: string): Promise<StudyAvailabilityDTO | null> {
    const row = await plannerRepository.getAvailabilityForUser(userId);
    return row ? mapStudyAvailabilityDTO(row) : null;
  }

  async generatePlan(params: {
    userId: string;
    goalId?: string | null;
    examId?: string | null;
    title?: string;
    planKind: StudyPlanKind;
    startDate?: string;
    daysCount: number;
    useAiSuggestions: boolean;
  }): Promise<StudyPlanDTO> {
    const [goal, availability, signals] = await Promise.all([
      params.goalId
        ? plannerRepository
            .listGoalsForUser(params.userId)
            .then((list) => list.find((g) => g.id === params.goalId) ?? null)
        : plannerRepository.getActiveGoalForUser(params.userId),
      plannerRepository.getAvailabilityForUser(params.userId),
      plannerRepository.collectLearningSignalsForUser(params.userId),
    ]);

    const dailyMinutes = Math.round((availability?.dailyStudyHours ?? 2) * 60);
    const weeklyHolidays = availability
      ? Array.isArray(availability.weeklyHolidaysJson)
        ? (availability.weeklyHolidaysJson as string[])
        : ['SUNDAY']
      : ['SUNDAY'];
    const unavailableDates = availability
      ? Array.isArray(availability.unavailableDatesJson)
        ? (availability.unavailableDatesJson as string[])
        : []
      : [];
    const slotLabel = availability?.preferredSlot ?? 'EVENING';

    const startDate = params.startDate ? new Date(params.startDate) : new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    const targetDate = addDays(startDate, params.daysCount - 1);

    // Build candidate tasks honoring weak subjects, pending chapters & missed questions
    const candidates: Array<{
      subjectName: string;
      chapterTitle: string | null;
      topicTitle: string;
      activityType: StudyActivityType;
      estimatedMinutes: number;
      priority: TaskPriority;
    }> = [];

    let explanation = `Generated realistic ${params.planKind.replace(/_/g, ' ')} schedule capped at ${dailyMinutes} mins/day, skipping configured holidays (${weeklyHolidays.join(', ') || 'None'}).`;

    if (params.useAiSuggestions && aiProvider.isConfigured()) {
      const aiData = await runLoggedAI(
        { userId: params.userId, feature: AIFeatureType.REVISION },
        async () => {
          const out = await aiProvider.generateStructured({
            systemInstruction: [
              'Generate realistic study tasks respecting daily minute limits. Use clear, student-friendly explanation and topic titles without technical jargon or raw Markdown/LaTeX artifacts.',
              STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
              'Return JSON { "explanation": string, "tasks": [{ "subjectName": string, "chapterTitle"?: string, "topicTitle": string, "activityType": "LEARN_CONCEPT"|"WATCH_LECTURE"|"READ_NOTES"|"SOLVE_PRACTICE"|"COMPLETE_DPP"|"TAKE_MOCK_TEST"|"REVISE_CHAPTER"|"REVIEW_MISTAKES", "estimatedMinutes": number, "priority": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL" }] }.',
            ].join('\n'),
            prompt: `Goal: ${goal?.targetTitle ?? 'General Study'}. Weak subjects: ${JSON.stringify(goal?.weakSubjectsJson ?? [])}. Pending chapters: ${JSON.stringify(goal?.pendingChaptersJson ?? [])}. Daily limit: ${dailyMinutes} mins. Days: ${params.daysCount}.`,
            schema: aiStudyPlanSuggestionsSchema,
            temperature: 0.3,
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
      explanation = aiData.data.explanation;
      for (const t of aiData.data.tasks) {
        candidates.push({
          subjectName: t.subjectName,
          chapterTitle: t.chapterTitle ?? null,
          topicTitle: t.topicTitle,
          activityType: t.activityType ?? StudyActivityType.LEARN_CONCEPT,
          estimatedMinutes: Math.min(dailyMinutes, t.estimatedMinutes ?? 45),
          priority: t.priority ?? TaskPriority.MEDIUM,
        });
      }
    } else {
      const weakSubjects = goal?.weakSubjectsJson
        ? (goal.weakSubjectsJson as string[])
        : [];
      const subjects = goal?.subjectsJson
        ? (goal.subjectsJson as string[])
        : ['Core Study'];
      const pendingChapters = goal?.pendingChaptersJson
        ? (goal.pendingChaptersJson as string[])
        : [];

      // Prioritize missed questions -> Review Mistakes
      if (signals.incorrectQuestions.length > 0) {
        candidates.push({
          subjectName:
            signals.incorrectQuestions[0].question.subject?.name ?? subjects[0] ?? 'Core',
          chapterTitle: 'Mistake Bank Review',
          topicTitle: `Review ${Math.min(5, signals.incorrectQuestions.length)} Incorrect Questions`,
          activityType: StudyActivityType.REVIEW_MISTAKES,
          estimatedMinutes: Math.min(45, dailyMinutes),
          priority: TaskPriority.HIGH,
        });
      }

      // Schedule weak subjects first, then pending chapters, then DPP/Mock
      for (const ws of weakSubjects) {
        candidates.push({
          subjectName: ws,
          chapterTitle: `${ws} Foundation`,
          topicTitle: `Concept & Practice Drill: ${ws}`,
          activityType: StudyActivityType.SOLVE_PRACTICE,
          estimatedMinutes: Math.min(60, dailyMinutes),
          priority: TaskPriority.HIGH,
        });
      }

      for (const ch of pendingChapters) {
        const subj = subjects[candidates.length % subjects.length] ?? 'Core';
        candidates.push({
          subjectName: subj,
          chapterTitle: ch,
          topicTitle: `Learn & Notes: ${ch}`,
          activityType: StudyActivityType.LEARN_CONCEPT,
          estimatedMinutes: Math.min(45, dailyMinutes),
          priority: TaskPriority.MEDIUM,
        });
        candidates.push({
          subjectName: subj,
          chapterTitle: ch,
          topicTitle: `Daily DPP: ${ch}`,
          activityType: StudyActivityType.COMPLETE_DPP,
          estimatedMinutes: Math.min(30, dailyMinutes),
          priority: TaskPriority.MEDIUM,
        });
      }

      if (candidates.length === 0) {
        for (const s of subjects) {
          candidates.push({
            subjectName: s,
            chapterTitle: `${s} Core Unit`,
            topicTitle: `Study & Active Recall: ${s}`,
            activityType: StudyActivityType.LEARN_CONCEPT,
            estimatedMinutes: Math.min(45, dailyMinutes),
            priority: TaskPriority.MEDIUM,
          });
          candidates.push({
            subjectName: s,
            chapterTitle: `${s} Practice`,
            topicTitle: `Revision & Mock Practice: ${s}`,
            activityType: StudyActivityType.REVISE_CHAPTER,
            estimatedMinutes: Math.min(30, dailyMinutes),
            priority: TaskPriority.MEDIUM,
          });
        }
      }
    }

    // Distribute across available non-holiday days strictly respecting dailyMinutes capacity
    const scheduledTasks: Parameters<typeof plannerRepository.createStudyPlanWithTasks>[0]['tasks'] =
      [];
    let cursorIdx = 0;

    for (let dayOffset = 0; dayOffset < params.daysCount; dayOffset += 1) {
      const dayDate = addDays(startDate, dayOffset);
      if (isUnavailableDay(dayDate, weeklyHolidays, unavailableDates)) {
        continue;
      }

      let remainingMinutes = dailyMinutes;
      let attemptsThisDay = 0;
      while (remainingMinutes >= 20 && attemptsThisDay < candidates.length) {
        const template = candidates[cursorIdx % candidates.length];
        cursorIdx += 1;
        attemptsThisDay += 1;

        const duration = Math.min(template.estimatedMinutes, remainingMinutes);
        if (duration < 15) break;

        scheduledTasks.push({
          subjectName: template.subjectName,
          chapterTitle: template.chapterTitle,
          topicTitle: template.topicTitle,
          activityType: template.activityType,
          estimatedMinutes: duration,
          priority: template.priority,
          scheduledDate: dayDate,
          timeSlotLabel: slotLabel,
        });
        remainingMinutes -= duration;
      }
    }

    if (scheduledTasks.length === 0) {
      // Fallback: guarantee at least one task if all days fell on holidays
      scheduledTasks.push({
        subjectName: candidates[0]?.subjectName ?? 'Core Study',
        chapterTitle: candidates[0]?.chapterTitle ?? null,
        topicTitle: candidates[0]?.topicTitle ?? 'Focused Study Session',
        activityType: candidates[0]?.activityType ?? StudyActivityType.LEARN_CONCEPT,
        estimatedMinutes: Math.min(45, dailyMinutes),
        priority: TaskPriority.MEDIUM,
        scheduledDate: startDate,
        timeSlotLabel: slotLabel,
      });
    }

    const plan = await plannerRepository.createStudyPlanWithTasks({
      userId: params.userId,
      goalId: goal?.id ?? params.goalId ?? null,
      examId: goal?.examId ?? params.examId ?? null,
      title:
        params.title ??
        `${goal?.targetTitle ?? 'Study'} — ${params.planKind.replace(/_/g, ' ')} Plan`,
      planKind: params.planKind,
      startDate,
      targetDate,
      dailyTargetMinutes: dailyMinutes,
      explanation,
      tasks: scheduledTasks,
    });

    await plannerRepository
      .createReminderWithNotification({
        userId: params.userId,
        triggerType: ReminderTriggerType.UPCOMING_TASK,
        title: `New Study Plan Created: ${plan.title}`,
        body: `${scheduledTasks.length} realistic tasks scheduled within ${dailyMinutes} mins/day.`,
        scheduledFor: startDate,
        deepLink: '/planner',
      })
      .catch(() => undefined);

    return mapStudyPlanDTO(plan);
  }

  async listPlans(userId: string): Promise<StudyPlanDTO[]> {
    const rows = await plannerRepository.listStudyPlansForUser(userId);
    return rows.map(mapStudyPlanDTO);
  }

  async updateTask(
    userId: string,
    taskId: string,
    payload: {
      status?: StudyTaskStatus;
      scheduledDate?: string;
      estimatedMinutes?: number;
      priority?: TaskPriority;
      focusRating?: number;
      sessionNotes?: string;
    },
  ): Promise<StudyPlanTaskDTO> {
    const existing = await plannerRepository.findTaskForUser(taskId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Study plan task not found');
    }

    const nextDate = payload.scheduledDate ? new Date(payload.scheduledDate) : undefined;
    const completedAt =
      payload.status === StudyTaskStatus.COMPLETED
        ? new Date()
        : payload.status
          ? null
          : undefined;

    const updateData: Parameters<typeof plannerRepository.updateTask>[2] = {};
    if (payload.status !== undefined) updateData.status = payload.status;
    if (nextDate && !Number.isNaN(nextDate.getTime())) updateData.scheduledDate = nextDate;
    if (payload.estimatedMinutes !== undefined) updateData.estimatedMinutes = payload.estimatedMinutes;
    if (payload.priority !== undefined) updateData.priority = payload.priority;
    if (completedAt !== undefined) updateData.completedAt = completedAt;

    const updated = await plannerRepository.updateTask(taskId, userId, updateData);
    if (!updated) throw new AppError(404, 'NOT_FOUND', 'Study plan task not found');

    if (payload.status === StudyTaskStatus.COMPLETED) {
      await plannerRepository.createStudySession({
        userId,
        planTaskId: updated.id,
        subjectName: updated.subjectName,
        topicTitle: updated.topicTitle,
        activityType: updated.activityType,
        durationMinutes: updated.estimatedMinutes,
        focusRating: payload.focusRating ?? 4,
        notes: payload.sessionNotes ?? 'Completed scheduled planner task.',
      });

      // Mark syllabus chapter IN_PROGRESS (never auto-master merely on opening/completing one reading task!)
      if (updated.chapterTitle) {
        const nextSylStatus =
          updated.activityType === StudyActivityType.SOLVE_PRACTICE ||
          updated.activityType === StudyActivityType.COMPLETE_DPP ||
          updated.activityType === StudyActivityType.REVISE_CHAPTER
            ? SyllabusTopicStatus.IN_PROGRESS
            : SyllabusTopicStatus.IN_PROGRESS;
        await plannerRepository.upsertSyllabusProgress({
          userId,
          subjectName: updated.subjectName,
          chapterTitle: updated.chapterTitle,
          topicTitle: updated.topicTitle,
          status: nextSylStatus,
        });
      }
    } else if (payload.status === StudyTaskStatus.MISSED) {
      await plannerRepository
        .createReminderWithNotification({
          userId,
          triggerType: ReminderTriggerType.MISSED_TASK,
          title: `Missed Study Task: ${updated.topicTitle}`,
          body: `Task scheduled for ${updated.scheduledDate.toISOString().slice(0, 10)} was marked missed. Run Adaptive Rescheduler to rebalance without overload.`,
          scheduledFor: new Date(),
          deepLink: '/planner',
        })
        .catch(() => undefined);
    }

    return mapStudyTaskDTO(updated);
  }

  async adaptPlan(params: {
    userId: string;
    planId: string;
    confirmApply: boolean;
    reasonOverride?: string;
  }): Promise<{
    proposal: AdaptiveRescheduleProposalDTO;
    appliedPlan?: StudyPlanDTO;
  }> {
    const plan = await plannerRepository.findStudyPlanForUser(params.planId, params.userId);
    if (!plan) {
      throw new AppError(404, 'NOT_FOUND', 'Study plan not found');
    }

    const availability = await plannerRepository.getAvailabilityForUser(params.userId);
    const dailyCapacityMinutes = Math.round((availability?.dailyStudyHours ?? 2) * 60);
    const weeklyHolidays = availability
      ? Array.isArray(availability.weeklyHolidaysJson)
        ? (availability.weeklyHolidaysJson as string[])
        : ['SUNDAY']
      : ['SUNDAY'];
    const unavailableDates = availability
      ? Array.isArray(availability.unavailableDatesJson)
        ? (availability.unavailableDatesJson as string[])
        : []
      : [];

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    // Completed tasks are NEVER touched or deleted; only MISSED or past-due PENDING tasks move cleanly
    const missedOrStale = plan.tasks.filter(
      (t) =>
        t.status === StudyTaskStatus.MISSED ||
        (t.status === StudyTaskStatus.PENDING && t.scheduledDate < today),
    );

    const proposedChanges: AdaptiveRescheduleProposalDTO['proposedChanges'] = [];
    let targetDayOffset = 0;

    // Track minutes already booked on upcoming dates by future PENDING/IN_PROGRESS tasks
    const bookedMinutesByDate = new Map<string, number>();
    for (const t of plan.tasks) {
      if (t.status === StudyTaskStatus.PENDING || t.status === StudyTaskStatus.IN_PROGRESS) {
        const dKey = t.scheduledDate.toISOString().slice(0, 10);
        bookedMinutesByDate.set(
          dKey,
          (bookedMinutesByDate.get(dKey) ?? 0) + t.estimatedMinutes,
        );
      }
    }

    for (const task of missedOrStale) {
      let chosenDate = addDays(today, targetDayOffset);
      for (let guard = 0; guard < 30; guard += 1) {
        chosenDate = addDays(today, targetDayOffset);
        const iso = chosenDate.toISOString().slice(0, 10);
        const used = bookedMinutesByDate.get(iso) ?? 0;
        if (
          !isUnavailableDay(chosenDate, weeklyHolidays, unavailableDates) &&
          used + task.estimatedMinutes <= dailyCapacityMinutes
        ) {
          bookedMinutesByDate.set(iso, used + task.estimatedMinutes);
          break;
        }
        targetDayOffset += 1;
      }

      proposedChanges.push({
        taskId: task.id,
        topicTitle: task.topicTitle,
        fromDate: task.scheduledDate.toISOString().slice(0, 10),
        toDate: chosenDate.toISOString().slice(0, 10),
        action: 'RESCHEDULE',
      });
    }

    const reasonSummary =
      params.reasonOverride ??
      (proposedChanges.length > 0
        ? `Rebalancing ${proposedChanges.length} missed/overdue task(s) across upcoming available days while preserving all completed tasks and respecting ${dailyCapacityMinutes} mins/day limit.`
        : `Schedule is currently aligned with your ${dailyCapacityMinutes} mins/day availability.`);

    const proposal: AdaptiveRescheduleProposalDTO = {
      planId: plan.id,
      requiresConfirmation: !params.confirmApply && proposedChanges.length > 0,
      dailyCapacityMinutes,
      reasonSummary,
      proposedChanges,
    };

    if (!params.confirmApply) {
      return { proposal };
    }

    for (const change of proposedChanges) {
      await plannerRepository.updateTask(change.taskId, params.userId, {
        scheduledDate: new Date(change.toDate),
        status: StudyTaskStatus.PENDING,
        adaptationReason: reasonSummary.slice(0, 290),
      });
    }

    const updatedPlan = await plannerRepository.updateStudyPlanExplanation(
      plan.id,
      params.userId,
      reasonSummary,
    );

    return {
      proposal,
      appliedPlan: updatedPlan ? mapStudyPlanDTO(updatedPlan) : mapStudyPlanDTO(plan),
    };
  }

  async deletePlan(userId: string, planId: string): Promise<void> {
    const deleted = await plannerRepository.deleteStudyPlan(planId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Study plan not found');
    }
  }

  async logSession(
    userId: string,
    payload: Omit<Parameters<typeof plannerRepository.createStudySession>[0], 'userId'>,
  ): Promise<StudySessionDTO> {
    const created = await plannerRepository.createStudySession({ userId, ...payload });
    return mapStudySessionDTO(created);
  }

  async listSessions(userId: string): Promise<StudySessionDTO[]> {
    const rows = await plannerRepository.listStudySessionsForUser(userId);
    return rows.map(mapStudySessionDTO);
  }

  async updateSyllabusProgress(
    userId: string,
    payload: Omit<Parameters<typeof plannerRepository.upsertSyllabusProgress>[0], 'userId'>,
  ): Promise<SyllabusProgressDTO> {
    const row = await plannerRepository.upsertSyllabusProgress({ userId, ...payload });
    return mapSyllabusProgressDTO(row);
  }

  async listSyllabusProgress(userId: string): Promise<SyllabusProgressDTO[]> {
    const rows = await plannerRepository.listSyllabusProgressForUser(userId);
    return rows.map(mapSyllabusProgressDTO);
  }

  async createMilestone(
    userId: string,
    payload: { goalId: string; title: string; targetDate: string; isCompleted?: boolean },
  ) {
    const targetDate = new Date(payload.targetDate);
    if (Number.isNaN(targetDate.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid milestone target date');
    }
    const row = await plannerRepository.createMilestone({
      userId,
      goalId: payload.goalId,
      title: payload.title,
      targetDate,
      isCompleted: payload.isCompleted,
    });
    return {
      id: row.id,
      title: row.title,
      targetDate: row.targetDate.toISOString().slice(0, 10),
      isCompleted: row.isCompleted,
    };
  }

  async getExamCountdown(userId: string): Promise<ExamCountdownDTO> {
    const [goal, syllabus] = await Promise.all([
      plannerRepository.getActiveGoalForUser(userId),
      plannerRepository.listSyllabusProgressForUser(userId),
    ]);

    const milestones = goal
      ? await plannerRepository.listMilestonesForGoal(userId, goal.id)
      : [];

    const examDate = goal?.examDate ? goal.examDate.toISOString().slice(0, 10) : null;
    const daysRemaining =
      goal?.examDate !== null && goal?.examDate !== undefined
        ? Math.max(0, Math.ceil((goal.examDate.getTime() - Date.now()) / 86_400_000))
        : null;

    const totalItems = syllabus.length;
    const notStartedCount = syllabus.filter(
      (s) => s.status === SyllabusTopicStatus.NOT_STARTED,
    ).length;
    const inProgressCount = syllabus.filter(
      (s) => s.status === SyllabusTopicStatus.IN_PROGRESS,
    ).length;
    const completedCount = syllabus.filter(
      (s) => s.status === SyllabusTopicStatus.COMPLETED,
    ).length;
    const needsRevisionCount = syllabus.filter(
      (s) => s.status === SyllabusTopicStatus.NEEDS_REVISION,
    ).length;

    const completionPercent =
      totalItems > 0 ? Number(((completedCount / totalItems) * 100).toFixed(1)) : 0;

    return {
      goalTitle: goal?.targetTitle ?? 'No Active Examination Goal Configured',
      examDate,
      daysRemaining,
      totalItems,
      notStartedCount,
      inProgressCount,
      completedCount,
      needsRevisionCount,
      completionPercent,
      milestones: milestones.map((m) => ({
        id: m.id,
        title: m.title,
        targetDate: m.targetDate.toISOString().slice(0, 10),
        isCompleted: m.isCompleted,
      })),
    };
  }
}

export const studyPlannerService = new StudyPlannerService();
