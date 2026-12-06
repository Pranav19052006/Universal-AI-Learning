import { StudyActivityType } from '@prisma/client';
import type {
  LectureStudySessionDTO,
  LectureStudyTimerStateDTO,
  LectureTimerStatus,
} from '@universal-ai-learning/shared';
import { prisma } from '../../config/database';
import { integrationsRepository } from '../../repositories/integrations.repository';
import { studyTrackerRepository } from '../../repositories/studyTracker.repository';
import { AppError } from '../../utils/AppError';

function mapSessionDTO(row: {
  id: string;
  resourceId: string;
  lectureTitle: string;
  totalDurationSeconds: number;
  startPositionSeconds: number;
  lastPositionSeconds: number;
  selectedTimerSeconds: number;
  remainingTimerSeconds: number;
  actualStudySeconds: number;
  status: string;
  lectureCompleted: boolean;
  startedAt: Date;
  endedAt: Date | null;
  updatedAt: Date;
}): LectureStudySessionDTO {
  return {
    id: row.id,
    resourceId: row.resourceId,
    lectureTitle: row.lectureTitle,
    totalDurationSeconds: row.totalDurationSeconds,
    startPositionSeconds: row.startPositionSeconds,
    lastPositionSeconds: row.lastPositionSeconds,
    selectedTimerSeconds: row.selectedTimerSeconds,
    remainingTimerSeconds: row.remainingTimerSeconds,
    actualStudySeconds: row.actualStudySeconds,
    status: row.status as LectureTimerStatus,
    lectureCompleted: row.lectureCompleted,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class LectureTimerService {
  private async requireResource(userId: string, resourceId: string) {
    const resource = await prisma.learningResource.findFirst({
      where: {
        id: resourceId,
        userId,
        deletedAt: null,
      },
      include: {
        subject: true,
        topic: true,
      },
    });
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Lecture resource not found');
    }
    return resource;
  }

  async getTimerState(
    userId: string,
    resourceId: string,
  ): Promise<LectureStudyTimerStateDTO> {
    await this.requireResource(userId, resourceId);

    const rows = await prisma.lectureStudySession.findMany({
      where: { userId, resourceId },
      orderBy: { updatedAt: 'desc' },
      take: 25,
    });

    const history = rows.map(mapSessionDTO);
    const activeSession =
      history.find((s) => s.status === 'RUNNING' || s.status === 'PAUSED') ?? null;
    const latest = history[0] ?? null;

    return {
      resourceId,
      lastPositionSeconds: latest?.lastPositionSeconds ?? 0,
      totalDurationSeconds: latest?.totalDurationSeconds ?? 0,
      lectureCompleted: rows.some((r) => r.lectureCompleted),
      activeSession,
      history,
    };
  }

  async startSession(
    userId: string,
    resourceId: string,
    input: {
      totalDurationSeconds: number;
      startPositionSeconds: number;
      selectedTimerSeconds: number;
    },
  ): Promise<LectureStudyTimerStateDTO> {
    const resource = await this.requireResource(userId, resourceId);

    const total = Math.max(0, Math.round(input.totalDurationSeconds));
    const startPos = Math.max(0, Math.min(total, Math.round(input.startPositionSeconds)));
    const selected = Math.round(input.selectedTimerSeconds);
    const remainingLecture = Math.max(0, total - startPos);

    if (total <= 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Total lecture duration must be available and greater than zero.',
      );
    }
    if (remainingLecture <= 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'No remaining lecture duration at current playback position. Seek backward to start a session.',
      );
    }
    if (selected <= 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Selected timer duration must be greater than zero.',
      );
    }
    if (selected > remainingLecture) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Selected timer duration (${selected}s) exceeds remaining lecture duration (${remainingLecture}s).`,
      );
    }

    // Close any older active session for this lecture before creating a fresh one
    await prisma.lectureStudySession.updateMany({
      where: {
        userId,
        resourceId,
        status: { in: ['RUNNING', 'PAUSED'] },
      },
      data: {
        status: 'STOPPED',
        endedAt: new Date(),
      },
    });

    await prisma.lectureStudySession.create({
      data: {
        userId,
        resourceId,
        lectureTitle: resource.title.slice(0, 200),
        totalDurationSeconds: total,
        startPositionSeconds: startPos,
        lastPositionSeconds: startPos,
        selectedTimerSeconds: selected,
        remainingTimerSeconds: selected,
        actualStudySeconds: 0,
        status: 'RUNNING',
        lectureCompleted: false,
      },
    });

    return this.getTimerState(userId, resourceId);
  }

  async updateSession(
    userId: string,
    resourceId: string,
    sessionId: string,
    input: {
      totalDurationSeconds?: number;
      lastPositionSeconds?: number;
      selectedTimerSeconds?: number;
      remainingTimerSeconds?: number;
      actualStudySeconds?: number;
      status?: LectureTimerStatus;
      lectureCompleted?: boolean;
    },
  ): Promise<LectureStudyTimerStateDTO> {
    const resource = await this.requireResource(userId, resourceId);

    const existing = await prisma.lectureStudySession.findFirst({
      where: { id: sessionId, userId, resourceId },
    });
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Lecture study session not found');
    }

    const wasTerminal =
      existing.status === 'COMPLETED' ||
      existing.status === 'STOPPED' ||
      existing.status === 'EXPIRED';

    const nextTotal =
      input.totalDurationSeconds !== undefined && input.totalDurationSeconds > 0
        ? Math.round(input.totalDurationSeconds)
        : existing.totalDurationSeconds;
    const nextPos =
      input.lastPositionSeconds !== undefined
        ? Math.max(0, Math.min(nextTotal || Number.MAX_SAFE_INTEGER, Math.round(input.lastPositionSeconds)))
        : existing.lastPositionSeconds;
    const remainingLecture = Math.max(0, nextTotal - nextPos);

    let nextSelected = existing.selectedTimerSeconds;
    if (input.selectedTimerSeconds !== undefined) {
      if (existing.status === 'RUNNING' && input.status !== 'PAUSED' && input.status !== 'IDLE') {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Pause or reset the running timer before changing the duration.',
        );
      }
      const requested = Math.round(input.selectedTimerSeconds);
      if (requested <= 0 || (nextTotal > 0 && requested > remainingLecture)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Selected timer duration must be positive and within remaining lecture duration.',
        );
      }
      nextSelected = requested;
    }

    let nextRemaining =
      input.remainingTimerSeconds !== undefined
        ? Math.max(0, Math.round(input.remainingTimerSeconds))
        : existing.remainingTimerSeconds;
    if (nextTotal > 0 && nextRemaining > remainingLecture) {
      nextRemaining = remainingLecture;
    }

    const nextActual =
      input.actualStudySeconds !== undefined
        ? Math.max(existing.actualStudySeconds, Math.round(input.actualStudySeconds))
        : existing.actualStudySeconds;

    const nextStatus = input.status ?? (existing.status as LectureTimerStatus);
    const nextCompleted = Boolean(input.lectureCompleted ?? existing.lectureCompleted);
    const isNowTerminal =
      nextStatus === 'COMPLETED' || nextStatus === 'STOPPED' || nextStatus === 'EXPIRED';

    await prisma.lectureStudySession.update({
      where: { id: existing.id },
      data: {
        totalDurationSeconds: nextTotal,
        lastPositionSeconds: nextPos,
        selectedTimerSeconds: nextSelected,
        remainingTimerSeconds: nextRemaining,
        actualStudySeconds: nextActual,
        status: nextStatus,
        lectureCompleted: nextCompleted,
        ...(isNowTerminal && !existing.endedAt ? { endedAt: new Date() } : {}),
      },
    });

    // Record to unified MySQL Study Tracker once when a session ends or lecture completes
    if (!wasTerminal && isNowTerminal) {
      const studyMinutes = Math.max(1, Math.round(nextActual / 60));
      const subjectName = resource.subject?.name ?? 'General';
      const topicTitle = resource.topic?.title ?? resource.title;

      if (nextCompleted) {
        await studyTrackerRepository.recordLectureCompleted(userId, {
          resourceId: resource.id,
          title: resource.title,
          subject: subjectName,
          topic: topicTitle,
          sourceUrl: resource.externalUrl,
          minutes: Math.max(studyMinutes, Math.round(nextTotal / 60) || 1),
        });
      } else if (nextActual >= 15) {
        await studyTrackerRepository.recordActivity(userId, {
          minutes: studyMinutes,
          subject: subjectName,
          topic: topicTitle,
          activityType: StudyActivityType.WATCH_LECTURE,
        });
      }
    }

    // Sync progress to any linked PW Batch Lecture (never auto-completing just because timer expired)
    const isVerifiableMedia = Boolean(
      resource.externalUrl &&
        (/(?:youtube\.com|youtu\.be)/i.test(resource.externalUrl) ||
          /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(resource.externalUrl)),
    );
    await integrationsRepository
      .syncLinkFromTimerSession(userId, resourceId, {
        lastPositionSeconds: nextPos,
        actualStudySeconds: nextActual,
        totalDurationSeconds: nextTotal,
        lectureCompleted: nextCompleted,
        progressMode: isVerifiableMedia ? 'VERIFIED' : 'ESTIMATED',
      })
      .catch(() => {});

    return this.getTimerState(userId, resourceId);
  }
}

export const lectureTimerService = new LectureTimerService();
