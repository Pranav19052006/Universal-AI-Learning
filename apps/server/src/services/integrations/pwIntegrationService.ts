import type {
  BatchChapterDTO,
  BatchLectureLinkDTO,
  BatchLinkItemType,
  BatchStudyProgressDTO,
  BatchSubjectDTO,
  ConnectedBatchDTO,
  ImportedLearningMaterialDTO,
  ImportedMaterialCategory,
  LearningIntegrationCardDTO,
  PWBatchStatus,
  PWConnectorStatusDTO,
  PWProgressMode,
  PWUrlValidationResultDTO,
} from '@universal-ai-learning/shared';
import {
  integrationsRepository,
  type ConnectedBatchWithRelations,
} from '../../repositories/integrations.repository';
import { resourceRepository } from '../../repositories/resource.repository';
import { studyTrackerRepository } from '../../repositories/studyTracker.repository';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { validateExternalLearningUrl } from '../../utils/storageSecurity';
import { mapResourceDto, resourceService } from '../learning/resourceService';
import { physicsWallahConnector } from './pwConnector';

function mapProgress(
  record: ConnectedBatchWithRelations['progressRecords'][number] | undefined,
): BatchStudyProgressDTO | null {
  if (!record) return null;
  const totalItems =
    record.totalLectures + record.totalDpps + record.totalTests;
  const doneItems =
    record.completedLectures + record.completedDpps + record.completedTests;
  const completionPercent =
    totalItems > 0 ? Math.min(100, Math.round((doneItems / totalItems) * 100)) : 0;

  return {
    id: record.id,
    batchId: record.batchId,
    subjectId: record.subjectId,
    chapterId: record.chapterId,
    completedLectures: record.completedLectures,
    totalLectures: record.totalLectures,
    completedDpps: record.completedDpps,
    totalDpps: record.totalDpps,
    completedTests: record.completedTests,
    totalTests: record.totalTests,
    studyMinutes: record.studyMinutes,
    personalNotesCount: record.personalNotesCount,
    completionPercent,
    lastStudiedAt: record.lastStudiedAt?.toISOString() ?? null,
  };
}

type LinkLike = {
  id: string;
  batchId: string;
  subjectId: string | null;
  chapterId: string | null;
  resourceId?: string | null;
  teacherName?: string | null;
  itemType: string;
  title: string;
  externalUrl: string;
  notes: string | null;
  isCompleted: boolean;
  durationMinutes: number | null;
  lastPositionSeconds?: number;
  watchedSeconds?: number;
  questionsAttempted?: number;
  progressMode?: string;
  orderIndex: number;
  createdAt: Date;
  subject?: { name: string; teacherName: string | null } | null;
  chapter?: { title: string } | null;
  resource?: {
    id: string;
    processingStatus: string;
    _count?: {
      generatedNotes: number;
      mindMaps: number;
      flashcardDecks: number;
      generatedQuizzes: number;
      lectureStudySessions: number;
      contents: number;
    };
  } | null;
};

function mapLink(link: LinkLike): BatchLectureLinkDTO {
  const counts = link.resource?._count;
  const generatedMaterialsCount = counts
    ? counts.generatedNotes +
      counts.mindMaps +
      counts.flashcardDecks +
      counts.generatedQuizzes
    : 0;
  return {
    id: link.id,
    batchId: link.batchId,
    subjectId: link.subjectId,
    subjectName: link.subject?.name ?? null,
    chapterId: link.chapterId,
    chapterTitle: link.chapter?.title ?? null,
    resourceId: link.resourceId ?? null,
    teacherName: link.teacherName ?? link.subject?.teacherName ?? null,
    itemType: link.itemType as BatchLinkItemType,
    title: link.title,
    externalUrl: link.externalUrl,
    notes: link.notes,
    isCompleted: link.isCompleted,
    durationMinutes: link.durationMinutes,
    lastPositionSeconds: link.lastPositionSeconds ?? 0,
    watchedSeconds: link.watchedSeconds ?? 0,
    questionsAttempted: link.questionsAttempted ?? 0,
    progressMode:
      link.progressMode === 'VERIFIED'
        ? 'VERIFIED'
        : ('ESTIMATED' as PWProgressMode),
    hasAccessibleTranscript: Boolean(counts && counts.contents > 0),
    timerSessionsCount: counts?.lectureStudySessions ?? 0,
    generatedMaterialsCount,
    orderIndex: link.orderIndex,
    createdAt: link.createdAt.toISOString(),
  };
}

async function mapBatchDto(
  batch: ConnectedBatchWithRelations,
  includeRevisionHistory = false,
): Promise<ConnectedBatchDTO> {
  const subjects: BatchSubjectDTO[] = batch.subjects.map((sub) => ({
    id: sub.id,
    batchId: sub.batchId,
    name: sub.name,
    teacherName: sub.teacherName,
    colorHex: sub.colorHex,
    orderIndex: sub.orderIndex,
    chapters: sub.chapters.map((ch) => ({
      id: ch.id,
      batchId: ch.batchId,
      subjectId: ch.subjectId,
      title: ch.title,
      orderIndex: ch.orderIndex,
      notes: ch.notes,
      isCompleted: ch.isCompleted,
      links: ch.lectureLinks.map(mapLink),
      createdAt: ch.createdAt.toISOString(),
    })),
    createdAt: sub.createdAt.toISOString(),
  }));

  const importedMaterials: ImportedLearningMaterialDTO[] =
    batch.importedMaterials.map((mat) => ({
      id: mat.id,
      batchId: mat.batchId,
      subjectId: mat.subjectId,
      subjectName: mat.subject?.name ?? null,
      chapterId: mat.chapterId,
      chapterTitle: mat.chapter?.title ?? null,
      resourceId: mat.resourceId,
      title: mat.resource.title,
      materialCategory: mat.materialCategory as ImportedMaterialCategory,
      resourceType: mat.resource.resourceType,
      processingStatus: mat.resource.processingStatus,
      fileSizeBytes: mat.resource.fileSizeBytes,
      aiReady: mat.resource.processingStatus === 'INDEXED',
      createdAt: mat.createdAt.toISOString(),
    }));

  const resourceIds = Array.from(
    new Set([
      ...importedMaterials.map((m) => m.resourceId),
      ...batch.lectureLinks
        .map((l) => (l as LinkLike).resourceId)
        .filter((id): id is string => Boolean(id)),
    ]),
  );
  const revisionHistory = includeRevisionHistory
    ? await integrationsRepository.getBatchRevisionHistory(batch.userId, resourceIds)
    : [];

  return {
    id: batch.id,
    userId: batch.userId,
    platformId: batch.platformId,
    courseId: batch.courseId,
    batchName: batch.batchName,
    batchUrl: batch.batchUrl,
    examCategory: batch.examCategory,
    startDate: batch.startDate?.toISOString() ?? null,
    endDate: batch.endDate?.toISOString() ?? null,
    status: batch.status as PWBatchStatus,
    notes: batch.notes,
    subjects,
    links: batch.lectureLinks.map(mapLink),
    importedMaterials,
    progress: mapProgress(batch.progressRecords[0]),
    revisionHistory,
    createdAt: batch.createdAt.toISOString(),
    updatedAt: batch.updatedAt.toISOString(),
  };
}

export const pwIntegrationService = {
  getConnectorStatus(): PWConnectorStatusDTO {
    return physicsWallahConnector.getStatus();
  },

  validatePwUrl(rawUrl: string): PWUrlValidationResultDTO {
    return physicsWallahConnector.validateBatchUrl(rawUrl);
  },

  async attemptOfficialSync(userId: string, batchId?: string): Promise<never> {
    if (batchId) {
      return physicsWallahConnector.syncBatchResources(userId, batchId);
    }
    return physicsWallahConnector.syncEnrolledBatches(userId);
  },

  async listIntegrations(userId: string): Promise<LearningIntegrationCardDTO[]> {
    const batches = await integrationsRepository.listConnectedBatchesForUser(userId);
    const activeCount = batches.filter((b) => b.status === 'CONNECTED').length;

    return [
      {
        code: 'PHYSICS_WALLAH',
        name: 'Physics Wallah (PW)',
        description:
          'Organise your enrolled PW batches, subjects, chapters, DPP references, test schedules, and authorised PDF notes with Gemini AI study tools.',
        routePath: '/integrations/pw',
        mobileRoute: '/(app)/pw-batches',
        accentTheme: 'ORANGE_BLUE',
        officialApiAvailable: false,
        directSyncEnabled: false,
        connectedBatchesCount: activeCount,
        statusLabel:
          activeCount > 0
            ? `${activeCount} Batch(es) Connected • Manual & File Import Mode`
            : 'Ready to Connect • Official URL Linking & Authorised File Import',
        fallbackModes: [
          'Verified PW Batch URL Linking',
          'PW PDF Notes & DPP PDF Import',
          'Personal Notes & Transcripts',
        ],
      },
      {
        code: 'YOUTUBE_AND_WEB',
        name: 'YouTube & Educational Lectures',
        description:
          'Import YouTube lectures, Shorts, playlists, and public course links with transcript extraction and manual PDF/transcript fallback.',
        routePath: '/resources',
        mobileRoute: '/(app)/import-material',
        accentTheme: 'NAVY_BLUE',
        officialApiAvailable: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
        directSyncEnabled: true,
        connectedBatchesCount: 0,
        statusLabel: 'Active • Public Metadata & Captions + Fallback Upload',
        fallbackModes: ['Public YouTube Captions', 'Manual Transcript / PDF'],
      },
    ];
  },

  async listBatches(userId: string): Promise<ConnectedBatchDTO[]> {
    const batches = await integrationsRepository.listConnectedBatchesForUser(userId);
    return Promise.all(batches.map((b) => mapBatchDto(b, true)));
  },

  async getBatchById(userId: string, batchId: string): Promise<ConnectedBatchDTO> {
    const batch = await integrationsRepository.findConnectedBatchByIdForUser(
      batchId,
      userId,
    );
    if (!batch) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }
    return mapBatchDto(batch, true);
  },

  async createBatch(
    userId: string,
    input: {
      batchName: string;
      batchUrl: string;
      examCategory: string;
      courseName?: string;
      startDate?: string | null;
      endDate?: string | null;
      subjects?: string[];
      notes?: string;
    },
  ): Promise<ConnectedBatchDTO> {
    const validation = physicsWallahConnector.validateBatchUrl(input.batchUrl);
    if (!validation.valid || !validation.isPwDomain) {
      throw new AppError(400, 'INVALID_PW_DOMAIN', validation.message);
    }

    const start = input.startDate ? new Date(input.startDate) : null;
    const end = input.endDate ? new Date(input.endDate) : null;
    if (start && Number.isNaN(start.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid batch start date.');
    }
    if (end && Number.isNaN(end.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid batch end date.');
    }
    if (start && end && end < start) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Batch end date must be on or after start date.',
      );
    }

    const platform = await integrationsRepository.ensurePhysicsWallahPlatform();
    const created = await integrationsRepository.createConnectedBatch(
      userId,
      platform.id,
      {
        batchName: input.batchName,
        batchUrl: validation.normalizedUrl,
        examCategory: input.examCategory,
        courseName: input.courseName,
        startDate: start,
        endDate: end,
        subjects: input.subjects,
        notes: input.notes ?? null,
      },
    );

    return mapBatchDto(created, true);
  },

  async updateBatch(
    userId: string,
    batchId: string,
    input: {
      batchName?: string;
      batchUrl?: string;
      examCategory?: string;
      startDate?: string | null;
      endDate?: string | null;
      status?: PWBatchStatus;
      notes?: string | null;
    },
  ): Promise<ConnectedBatchDTO> {
    let normalizedUrl = input.batchUrl;
    if (normalizedUrl) {
      const validation = physicsWallahConnector.validateBatchUrl(normalizedUrl);
      if (!validation.valid || !validation.isPwDomain) {
        throw new AppError(400, 'INVALID_PW_DOMAIN', validation.message);
      }
      normalizedUrl = validation.normalizedUrl;
    }

    const updated = await integrationsRepository.updateConnectedBatch(
      batchId,
      userId,
      {
        batchName: input.batchName,
        batchUrl: normalizedUrl,
        examCategory: input.examCategory,
        startDate:
          input.startDate === undefined
            ? undefined
            : input.startDate
              ? new Date(input.startDate)
              : null,
        endDate:
          input.endDate === undefined
            ? undefined
            : input.endDate
              ? new Date(input.endDate)
              : null,
        status: input.status,
        notes: input.notes,
      },
    );

    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }

    return mapBatchDto(updated, true);
  },

  async deleteBatch(userId: string, batchId: string): Promise<{ deleted: true }> {
    const ok = await integrationsRepository.deleteConnectedBatch(batchId, userId);
    if (!ok) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }
    return { deleted: true };
  },

  async addSubject(
    userId: string,
    batchId: string,
    input: { name: string; teacherName?: string; colorHex?: string },
  ): Promise<BatchSubjectDTO> {
    const created = await integrationsRepository.addBatchSubject(
      batchId,
      userId,
      input,
    );
    if (!created) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }

    return {
      id: created.id,
      batchId: created.batchId,
      name: created.name,
      teacherName: created.teacherName,
      colorHex: created.colorHex,
      orderIndex: created.orderIndex,
      chapters: [],
      createdAt: created.createdAt.toISOString(),
    };
  },

  async addChapter(
    userId: string,
    subjectId: string,
    input: { title: string; notes?: string },
  ): Promise<BatchChapterDTO> {
    const subject = await integrationsRepository.findSubjectForUser(
      subjectId,
      userId,
    );
    if (!subject) {
      throw new AppError(404, 'NOT_FOUND', 'Batch subject was not found.');
    }

    const created = await integrationsRepository.addBatchChapter(
      subject.batchId,
      subjectId,
      userId,
      input,
    );
    if (!created) {
      throw new AppError(404, 'NOT_FOUND', 'Batch subject was not found.');
    }

    return {
      id: created.id,
      batchId: created.batchId,
      subjectId: created.subjectId,
      title: created.title,
      orderIndex: created.orderIndex,
      notes: created.notes,
      isCompleted: created.isCompleted,
      links: [],
      createdAt: created.createdAt.toISOString(),
    };
  },

  async addLectureOrResourceLink(
    userId: string,
    batchId: string,
    input: {
      subjectId?: string | null;
      chapterId?: string | null;
      itemType: BatchLinkItemType;
      title: string;
      teacherName?: string;
      externalUrl: string;
      notes?: string;
      durationMinutes?: number;
      isCompleted?: boolean;
    },
  ): Promise<BatchLectureLinkDTO> {
    const parsedUrl = validateExternalLearningUrl(input.externalUrl);

    if (input.subjectId) {
      const sub = await integrationsRepository.findSubjectForUser(
        input.subjectId,
        userId,
      );
      if (!sub || sub.batchId !== batchId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Subject does not belong to batch.');
      }
    }

    if (input.chapterId) {
      const ch = await integrationsRepository.findChapterForUser(
        input.chapterId,
        userId,
      );
      if (!ch || ch.batchId !== batchId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Chapter does not belong to batch.');
      }
    }

    const isDirectVideo = /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(parsedUrl.toString());
    const isYouTube = /(?:youtube\.com|youtu\.be)/i.test(parsedUrl.hostname);
    const created = await integrationsRepository.addBatchLectureLink(batchId, userId, {
      ...input,
      externalUrl: parsedUrl.toString(),
      progressMode: isDirectVideo || isYouTube ? 'VERIFIED' : 'ESTIMATED',
    });
    if (!created) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }

    return mapLink(created);
  },

  async updateLectureOrResourceLink(
    userId: string,
    linkId: string,
    input: {
      isCompleted?: boolean;
      title?: string;
      teacherName?: string | null;
      notes?: string | null;
      durationMinutes?: number | null;
      lastPositionSeconds?: number;
      watchedSeconds?: number;
      questionsAttempted?: number;
      progressMode?: PWProgressMode;
    },
  ): Promise<BatchLectureLinkDTO> {
    const updated = await integrationsRepository.updateBatchLectureLink(
      linkId,
      userId,
      input,
    );
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Batch lecture or DPP reference not found.');
    }

    // Update student dashboard Study Tracker analytics when lecture is explicitly marked completed
    if (input.isCompleted === true) {
      const realUser = await prisma.user
        .findUnique({ where: { id: userId }, select: { id: true } })
        .catch(() => null);
      if (realUser) {
        const mapped = mapLink(updated);
        await studyTrackerRepository
          .recordLectureCompleted(userId, {
            resourceId: mapped.resourceId ?? null,
            title: mapped.title,
            subject: mapped.subjectName ?? 'PW Batch',
            topic: mapped.chapterTitle ?? mapped.title,
            sourceUrl: mapped.externalUrl,
            minutes:
              mapped.durationMinutes ??
              Math.max(1, Math.round((mapped.watchedSeconds ?? 0) / 60)),
          })
          .catch(() => {});
      }
    }

    return mapLink(updated);
  },

  async openLectureWorkspace(
    userId: string,
    linkId: string,
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const link = await integrationsRepository.findLectureLinkForUser(linkId, userId);
    if (!link) {
      throw new AppError(404, 'NOT_FOUND', 'PW Batch lecture was not found.');
    }

    let resourceRow = link.resourceId
      ? await resourceRepository.findResourceByIdForUser(link.resourceId, userId)
      : null;

    if (!resourceRow) {
      const createdDto = await resourceService.createExternalLink(
        userId,
        {
          url: link.externalUrl,
          title: link.title,
          description: `PW Batch Lecture (${link.batch?.batchName ?? 'PW Batch'})${
            link.teacherName || link.subject?.teacherName
              ? ` • Teacher: ${link.teacherName ?? link.subject?.teacherName}`
              : ''
          }`,
          tags: ['physics-wallah', 'pw-batch-lecture'],
        },
        meta,
      );

      // Only attach notes/transcript as real content if student explicitly saved lecture notes
      if (link.notes?.trim() && createdDto.processingStatus !== 'INDEXED') {
        await resourceService
          .uploadTranscriptOrPdfSupplement(
            userId,
            createdDto.id,
            undefined,
            {
              transcriptText: link.notes.trim(),
              language: 'en',
            },
            meta,
          )
          .catch(() => {});
      }

      await integrationsRepository.updateBatchLectureLink(link.id, userId, {
        resourceId: createdDto.id,
      });

      resourceRow = await resourceRepository.findResourceByIdForUser(
        createdDto.id,
        userId,
      );
    }

    const refreshedLink = await integrationsRepository.findLectureLinkForUser(
      link.id,
      userId,
    );

    return {
      link: mapLink(refreshedLink ?? link),
      resource: resourceRow ? mapResourceDto(resourceRow) : null,
    };
  },

  async updateStudyProgress(
    userId: string,
    batchId: string,
    input: {
      subjectId?: string | null;
      chapterId?: string | null;
      completedLectures?: number;
      totalLectures?: number;
      completedDpps?: number;
      totalDpps?: number;
      completedTests?: number;
      totalTests?: number;
      studyMinutes?: number;
    },
  ): Promise<BatchStudyProgressDTO> {
    const batch = await integrationsRepository.findConnectedBatchByIdForUser(
      batchId,
      userId,
    );
    if (!batch) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }

    const updated = await integrationsRepository.upsertBatchStudyProgress(
      batchId,
      userId,
      input,
    );
    return mapProgress(updated)!;
  },

  async importMaterialToBatch(
    userId: string,
    batchId: string,
    file: Express.Multer.File | undefined,
    body: {
      title?: string;
      subjectId?: string;
      chapterId?: string;
      materialCategory: ImportedMaterialCategory;
      contentText?: string;
      rightsAttested?: boolean;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<ImportedLearningMaterialDTO> {
    const batch = await integrationsRepository.findConnectedBatchByIdForUser(
      batchId,
      userId,
    );
    if (!batch) {
      throw new AppError(404, 'NOT_FOUND', 'Connected batch was not found.');
    }

    if (body.subjectId) {
      const sub = await integrationsRepository.findSubjectForUser(
        body.subjectId,
        userId,
      );
      if (!sub || sub.batchId !== batchId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Subject does not belong to batch.');
      }
    }

    if (body.chapterId) {
      const ch = await integrationsRepository.findChapterForUser(
        body.chapterId,
        userId,
      );
      if (!ch || ch.batchId !== batchId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Chapter does not belong to batch.');
      }
    }

    let createdResource;
    if (file) {
      createdResource = await resourceService.uploadFileResource(
        userId,
        file,
        {
          title: body.title,
          description: `Imported for PW Batch: ${batch.batchName} (${body.materialCategory})`,
          tags: ['physics-wallah', body.materialCategory.toLowerCase()],
          allowDuplicate: true,
          rightsAttested: body.rightsAttested ?? true,
        },
        meta,
      );
    } else if (body.contentText?.trim()) {
      createdResource = await resourceService.createNoteOrBook(
        userId,
        {
          title:
            body.title?.trim() ||
            `${batch.batchName} ${
              body.materialCategory === 'TRANSCRIPT' ? 'Transcript' : 'Notes'
            }`,
          description: `Imported for PW Batch: ${batch.batchName}`,
          resourceType: 'PERSONAL_NOTE',
          contentText: body.contentText.trim(),
          tags: ['physics-wallah', body.materialCategory.toLowerCase()],
        },
        meta,
      );
    } else {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide an authorized PDF/DOCX/TXT/VTT file or personal note/transcript text.',
      );
    }

    const attached = await integrationsRepository.attachImportedMaterial(
      userId,
      batchId,
      {
        subjectId: body.subjectId ?? null,
        chapterId: body.chapterId ?? null,
        resourceId: createdResource.id,
        materialCategory: body.materialCategory,
      },
    );

    return {
      id: attached.id,
      batchId: attached.batchId,
      subjectId: attached.subjectId,
      subjectName: attached.subject?.name ?? null,
      chapterId: attached.chapterId,
      chapterTitle: attached.chapter?.title ?? null,
      resourceId: attached.resourceId,
      title: createdResource.title,
      materialCategory: attached.materialCategory as ImportedMaterialCategory,
      resourceType: createdResource.resourceType,
      processingStatus: createdResource.processingStatus,
      fileSizeBytes: createdResource.fileSizeBytes,
      aiReady: createdResource.processingStatus === 'INDEXED',
      createdAt: attached.createdAt.toISOString(),
    };
  },
};
