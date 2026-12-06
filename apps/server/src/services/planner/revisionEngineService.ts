import {
  ReminderTriggerType,
  RevisionRating,
  RevisionScheduleStatus,
  RevisionSourceKind,
} from '@prisma/client';
import type {
  RevisionCenterSummaryDTO,
  RevisionScheduleDTO,
} from '@universal-ai-learning/shared';
import {
  mapRevisionScheduleDTO,
  plannerRepository,
} from '../../repositories/planner.repository';
import { AppError } from '../../utils/AppError';

export function computeNextRevisionSchedule(params: {
  currentEase: number;
  currentIntervalDays: number;
  currentRepetitions: number;
  rating: RevisionRating;
}): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: Date;
  status: RevisionScheduleStatus;
  isCorrect: boolean;
} {
  const now = new Date();
  let ef = params.currentEase;
  let reps = params.currentRepetitions;
  let interval = params.currentIntervalDays;
  let isCorrect = true;

  if (params.rating === RevisionRating.AGAIN) {
    reps = 0;
    interval = 1;
    ef = Math.max(1.3, Number((ef - 0.2).toFixed(2)));
    isCorrect = false;
    const dueAt = new Date(now.getTime() + 2 * 60 * 60 * 1000); // review again shortly
    return {
      easeFactor: ef,
      intervalDays: interval,
      repetitions: reps,
      dueAt,
      status: RevisionScheduleStatus.DUE,
      isCorrect,
    };
  }

  if (params.rating === RevisionRating.DIFFICULT) {
    reps += 1;
    interval = Math.max(1, Math.round(interval * 1.2));
    ef = Math.max(1.3, Number((ef - 0.08).toFixed(2)));
  } else if (params.rating === RevisionRating.GOOD) {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.max(1, Math.round(interval * ef));
  } else {
    // EASY
    reps += 1;
    interval = reps === 1 ? 4 : Math.max(2, Math.round(interval * ef * 1.3));
    ef = Math.min(3.0, Number((ef + 0.1).toFixed(2)));
  }

  const dueAt = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
  return {
    easeFactor: ef,
    intervalDays: interval,
    repetitions: reps,
    dueAt,
    status: RevisionScheduleStatus.COMPLETED,
    isCorrect,
  };
}

export class RevisionEngineService {
  /**
   * Synchronizes revision schedules from Part 7 flashcards, Part 8 incorrect questions,
   * and bookmarks cleanly using unique constraints so duplicate tasks are never created.
   */
  async syncFromLearningSignals(userId: string): Promise<void> {
    const signals = await plannerRepository.collectLearningSignalsForUser(userId);
    const now = new Date();

    for (const card of signals.flashcards.slice(0, 20)) {
      if (card.masteryStatus === 'REVISION' || card.masteryStatus === 'NEW') {
        await plannerRepository.upsertRevisionSchedule({
          userId,
          sourceKind: RevisionSourceKind.FLASHCARD,
          sourceRefId: card.id,
          title: `Flashcard: ${card.frontQuestion.slice(0, 120)}`,
          subjectName: card.subjectName,
          topicName: card.topicName,
          dueAt: card.nextReviewAt ?? now,
        });
      }
    }

    for (const inc of signals.incorrectQuestions.slice(0, 25)) {
      await plannerRepository.upsertRevisionSchedule({
        userId,
        sourceKind: RevisionSourceKind.INCORRECT_QUESTION,
        sourceRefId: inc.questionId,
        title: `Incorrect Q: ${inc.question.stemMarkdown.slice(0, 120)}`,
        subjectName: inc.question.subject?.name ?? null,
        topicName: inc.question.topic?.title ?? inc.question.subtopic ?? null,
        dueAt: now,
      });
    }

    for (const bm of signals.bookmarks.slice(0, 15)) {
      await plannerRepository.upsertRevisionSchedule({
        userId,
        sourceKind: RevisionSourceKind.BOOKMARK,
        sourceRefId: bm.questionId,
        title: `Bookmarked Q: ${bm.question.stemMarkdown.slice(0, 120)}`,
        subjectName: bm.question.subject?.name ?? null,
        topicName: bm.question.topic?.title ?? bm.question.subtopic ?? null,
        dueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      });
    }
  }

  async getRevisionCenter(userId: string): Promise<RevisionCenterSummaryDTO> {
    await this.syncFromLearningSignals(userId);
    const rows = await plannerRepository.listRevisionSchedulesForUser(userId);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todayList: RevisionScheduleDTO[] = [];
    const overdueList: RevisionScheduleDTO[] = [];
    const upcomingList: RevisionScheduleDTO[] = [];
    const completedList: RevisionScheduleDTO[] = [];
    const repeatedlyForgotten: RevisionScheduleDTO[] = [];

    let totalReviews = 0;
    let totalCorrect = 0;

    for (const row of rows) {
      const dto = mapRevisionScheduleDTO(row);
      totalReviews += row.reviewCount;
      totalCorrect += row.correctReviews;

      if (row.lastRating === RevisionRating.AGAIN && row.reviewCount >= 1) {
        repeatedlyForgotten.push(dto);
      }

      if (row.status === RevisionScheduleStatus.COMPLETED && row.dueAt > endOfToday) {
        completedList.push(dto);
        upcomingList.push(dto);
      } else if (row.dueAt < startOfToday) {
        overdueList.push({ ...dto, status: 'OVERDUE' });
      } else if (row.dueAt <= endOfToday) {
        todayList.push(dto);
      } else {
        upcomingList.push(dto);
      }
    }

    if (overdueList.length > 0) {
      await plannerRepository
        .createReminderWithNotification({
          userId,
          triggerType: ReminderTriggerType.REVISION_DUE,
          title: `${overdueList.length} Overdue Revision Item(s)`,
          body: `You have overdue spaced-repetition concepts including "${overdueList[0].title}".`,
          scheduledFor: new Date(),
          deepLink: '/planner/revision',
        })
        .catch(() => undefined);
    }

    const revisionAccuracyPercent =
      totalReviews > 0 ? Number(((totalCorrect / totalReviews) * 100).toFixed(1)) : 0;

    return {
      todayList,
      overdueList,
      upcomingList,
      completedList,
      revisionAccuracyPercent,
      repeatedlyForgotten,
    };
  }

  async scheduleManualRevision(params: {
    userId: string;
    sourceKind: RevisionSourceKind;
    sourceRefId?: string;
    title: string;
    subjectName?: string | null;
    topicName?: string | null;
    dueInDays: number;
  }): Promise<RevisionScheduleDTO> {
    const refId =
      params.sourceRefId ??
      `manual_${params.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48)}`;
    const dueAt = new Date(Date.now() + params.dueInDays * 86_400_000);
    const created = await plannerRepository.upsertRevisionSchedule({
      userId: params.userId,
      sourceKind: params.sourceKind,
      sourceRefId: refId,
      title: params.title,
      subjectName: params.subjectName ?? null,
      topicName: params.topicName ?? null,
      dueAt,
    });
    return mapRevisionScheduleDTO(created);
  }

  async rateRevision(
    userId: string,
    scheduleId: string,
    rating: RevisionRating,
    notes?: string | null,
  ): Promise<RevisionScheduleDTO> {
    const existing = await plannerRepository.findRevisionScheduleForUser(scheduleId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Revision schedule item not found');
    }

    const next = computeNextRevisionSchedule({
      currentEase: existing.easeFactor,
      currentIntervalDays: existing.intervalDays,
      currentRepetitions: existing.repetitions,
      rating,
    });

    const updated = await plannerRepository.recordRevisionRating({
      scheduleId: existing.id,
      userId,
      rating,
      notes,
      easeFactor: next.easeFactor,
      intervalDays: next.intervalDays,
      repetitions: next.repetitions,
      dueAt: next.dueAt,
      status: next.status,
      isCorrect: next.isCorrect,
    });

    return mapRevisionScheduleDTO(updated);
  }
}

export const revisionEngineService = new RevisionEngineService();
