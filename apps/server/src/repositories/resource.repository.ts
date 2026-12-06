import {
  ContentSourceMethod,
  Prisma,
  ProcessingJobStatus,
  ProcessingStatus,
  ResourceType,
  ResourceVisibility,
} from '@prisma/client';
import { prisma } from '../config/database';

export const resourceWithRelationsInclude = {
  folder: true,
  subject: true,
  exam: true,
  chapter: true,
  topic: true,
  files: true,
  resourceSource: true,
  resourceTranscript: true,
  processingJobs: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
  tagLinks: {
    include: { tag: true },
  },
} as const;

export type ResourceWithRelations = Prisma.LearningResourceGetPayload<{
  include: typeof resourceWithRelationsInclude;
}>;

function slugifyTag(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export class ResourceRepository {
  async findDuplicateFileByChecksum(userId: string, checksumSha256: string) {
    return prisma.resourceFile.findFirst({
      where: {
        userId,
        checksumSha256,
        resource: { deletedAt: null },
      },
      include: { resource: true },
    });
  }

  async createFileResourceWithJob(params: {
    userId: string;
    title: string;
    description?: string;
    resourceType: ResourceType;
    folderId?: string;
    subjectId?: string;
    examId?: string;
    chapterId?: string;
    topicId?: string;
    originalFilename: string;
    storedFilename: string;
    storagePath: string;
    mimeType: string;
    sizeBytes: number;
    checksumSha256: string;
    rightsAttested: boolean;
    tags: string[];
  }): Promise<ResourceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const resource = await tx.learningResource.create({
        data: {
          userId: params.userId,
          folderId: params.folderId ?? null,
          subjectId: params.subjectId ?? null,
          examId: params.examId ?? null,
          chapterId: params.chapterId ?? null,
          topicId: params.topicId ?? null,
          title: params.title,
          description: params.description ?? null,
          resourceType: params.resourceType,
          visibility: ResourceVisibility.PRIVATE,
          storageObjectKey: params.storedFilename,
          mimeType: params.mimeType,
          fileSizeBytes: params.sizeBytes,
          rightsAttested: params.rightsAttested,
          processingStatus: ProcessingStatus.QUEUED,
        },
      });

      await tx.resourceFile.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          originalFilename: params.originalFilename,
          storedFilename: params.storedFilename,
          storagePath: params.storagePath,
          mimeType: params.mimeType,
          sizeBytes: params.sizeBytes,
          checksumSha256: params.checksumSha256,
        },
      });

      await tx.resourceProcessingJob.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          status: ProcessingJobStatus.QUEUED,
          stage: 'QUEUED',
        },
      });

      await this.syncTagsInTx(tx, params.userId, resource.id, params.tags);

      return tx.learningResource.findUniqueOrThrow({
        where: { id: resource.id },
        include: resourceWithRelationsInclude,
      });
    });
  }

  async createNonFileResource(params: {
    userId: string;
    title: string;
    description?: string;
    resourceType: ResourceType;
    externalUrl?: string;
    folderId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    chapterId?: string | null;
    topicId?: string | null;
    metadataJson?: Prisma.InputJsonValue;
    tags: string[];
    contentText?: string | null;
    sourceMethod?: ContentSourceMethod;
  }): Promise<ResourceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const hasContent = Boolean(params.contentText && params.contentText.trim());
      const resource = await tx.learningResource.create({
        data: {
          userId: params.userId,
          folderId: params.folderId ?? null,
          subjectId: params.subjectId ?? null,
          examId: params.examId ?? null,
          chapterId: params.chapterId ?? null,
          topicId: params.topicId ?? null,
          title: params.title,
          description: params.description ?? null,
          resourceType: params.resourceType,
          visibility: ResourceVisibility.PRIVATE,
          externalUrl: params.externalUrl ?? null,
          rightsAttested: true,
          processingStatus: ProcessingStatus.INDEXED,
          metadataJson: params.metadataJson,
        },
      });

      if (hasContent && params.contentText) {
        const clean = params.contentText.trim();
        await tx.extractedContent.create({
          data: {
            resourceId: resource.id,
            userId: params.userId,
            pageNumber: 1,
            chunkIndex: 0,
            sourceMethod: params.sourceMethod ?? ContentSourceMethod.PERSONAL_NOTE,
            contentText: clean,
            wordCount: clean.split(/\s+/).length,
            charCount: clean.length,
          },
        });
      }

      await tx.resourceProcessingJob.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          status: ProcessingJobStatus.COMPLETED,
          stage: hasContent ? 'COMPLETE' : 'METADATA_SAVED',
          attemptCount: 1,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      await this.syncTagsInTx(tx, params.userId, resource.id, params.tags);

      return tx.learningResource.findUniqueOrThrow({
        where: { id: resource.id },
        include: resourceWithRelationsInclude,
      });
    });
  }

  private async syncTagsInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    resourceId: string,
    tags: string[],
  ) {
    await tx.resourceTagOnResource.deleteMany({ where: { resourceId } });

    for (const rawName of tags) {
      const slug = slugifyTag(rawName);
      if (!slug) continue;
      const tag = await tx.resourceTag.upsert({
        where: { userId_slug: { userId, slug } },
        update: { name: rawName.trim() },
        create: { userId, name: rawName.trim(), slug },
      });
      await tx.resourceTagOnResource.create({
        data: { resourceId, tagId: tag.id },
      });
    }
  }

  async listResourcesForUser(params: {
    userId: string;
    q?: string;
    type?: ResourceType;
    platform?: string;
    status?: ProcessingStatus;
    folderId?: string;
    subjectId?: string;
    examId?: string;
    chapterId?: string;
    topicId?: string;
    tag?: string;
    bookmarked?: boolean;
    skip: number;
    take: number;
  }) {
    const where: Prisma.LearningResourceWhereInput = {
      userId: params.userId,
      deletedAt: null,
      ...(params.type ? { resourceType: params.type } : {}),
      ...(params.platform ? { sourcePlatform: params.platform } : {}),
      ...(params.status ? { processingStatus: params.status } : {}),
      ...(params.folderId ? { folderId: params.folderId } : {}),
      ...(params.subjectId ? { subjectId: params.subjectId } : {}),
      ...(params.examId ? { examId: params.examId } : {}),
      ...(params.chapterId ? { chapterId: params.chapterId } : {}),
      ...(params.topicId ? { topicId: params.topicId } : {}),
      ...(params.bookmarked !== undefined
        ? { isBookmarked: params.bookmarked }
        : {}),
      ...(params.tag
        ? {
            tagLinks: {
              some: {
                tag: { slug: slugifyTag(params.tag) },
              },
            },
          }
        : {}),
      ...(params.q
        ? {
            OR: [
              { title: { contains: params.q } },
              { description: { contains: params.q } },
              {
                contents: {
                  some: { contentText: { contains: params.q } },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.learningResource.findMany({
        where,
        include: resourceWithRelationsInclude,
        orderBy: { updatedAt: 'desc' },
        skip: params.skip,
        take: params.take,
      }),
      prisma.learningResource.count({ where }),
    ]);

    return { items, total };
  }

  async findResourceByIdForUser(
    resourceId: string,
    userId: string,
  ): Promise<ResourceWithRelations | null> {
    return prisma.learningResource.findFirst({
      where: { id: resourceId, userId, deletedAt: null },
      include: resourceWithRelationsInclude,
    });
  }

  async updateResourceForUser(
    resourceId: string,
    userId: string,
    data: {
      title?: string;
      description?: string | null;
      folderId?: string | null;
      subjectId?: string | null;
      examId?: string | null;
      chapterId?: string | null;
      topicId?: string | null;
      isBookmarked?: boolean;
      tags?: string[];
    },
  ): Promise<ResourceWithRelations | null> {
    const existing = await this.findResourceByIdForUser(resourceId, userId);
    if (!existing) return null;

    return prisma.$transaction(async (tx) => {
      await tx.learningResource.update({
        where: { id: resourceId },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.folderId !== undefined ? { folderId: data.folderId } : {}),
          ...(data.subjectId !== undefined
            ? { subjectId: data.subjectId }
            : {}),
          ...(data.examId !== undefined ? { examId: data.examId } : {}),
          ...(data.chapterId !== undefined
            ? { chapterId: data.chapterId }
            : {}),
          ...(data.topicId !== undefined ? { topicId: data.topicId } : {}),
          ...(data.isBookmarked !== undefined
            ? { isBookmarked: data.isBookmarked }
            : {}),
        },
      });

      if (data.tags !== undefined) {
        await this.syncTagsInTx(tx, userId, resourceId, data.tags);
      }

      return tx.learningResource.findUniqueOrThrow({
        where: { id: resourceId },
        include: resourceWithRelationsInclude,
      });
    });
  }

  async deleteResourceForUser(resourceId: string, userId: string) {
    const existing = await this.findResourceByIdForUser(resourceId, userId);
    if (!existing) return null;

    await prisma.learningResource.delete({
      where: { id: resourceId },
    });
    return existing;
  }

  async getLatestProcessingJob(resourceId: string, userId: string) {
    return prisma.resourceProcessingJob.findFirst({
      where: { resourceId, userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRetryJob(resourceId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
      await tx.learningResource.update({
        where: { id: resourceId },
        data: { processingStatus: ProcessingStatus.QUEUED },
      });

      return tx.resourceProcessingJob.create({
        data: {
          resourceId,
          userId,
          status: ProcessingJobStatus.QUEUED,
          stage: 'QUEUED',
        },
      });
    });
  }

  async markJobState(
    jobId: string,
    resourceId: string,
    params: {
      jobStatus: ProcessingJobStatus;
      stage: string;
      resourceStatus: ProcessingStatus;
      ocrUsed?: boolean;
      errorMessage?: string | null;
      startedAt?: Date;
      completedAt?: Date;
      incrementAttempt?: boolean;
    },
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.resourceProcessingJob.update({
        where: { id: jobId },
        data: {
          status: params.jobStatus,
          stage: params.stage,
          ...(params.ocrUsed !== undefined ? { ocrUsed: params.ocrUsed } : {}),
          ...(params.errorMessage !== undefined
            ? { errorMessage: params.errorMessage }
            : {}),
          ...(params.startedAt ? { startedAt: params.startedAt } : {}),
          ...(params.completedAt ? { completedAt: params.completedAt } : {}),
          ...(params.incrementAttempt
            ? { attemptCount: { increment: 1 } }
            : {}),
        },
      });

      await tx.learningResource.update({
        where: { id: resourceId },
        data: { processingStatus: params.resourceStatus },
      });
    });
  }

  async replaceExtractedContents(
    resourceId: string,
    userId: string,
    pages: Array<{
      pageNumber: number;
      chunkIndex: number;
      sourceMethod: ContentSourceMethod;
      contentText: string;
      wordCount: number;
      charCount: number;
    }>,
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.extractedContent.deleteMany({ where: { resourceId, userId } });
      if (pages.length > 0) {
        await tx.extractedContent.createMany({
          data: pages.map((p) => ({
            resourceId,
            userId,
            pageNumber: p.pageNumber,
            chunkIndex: p.chunkIndex,
            sourceMethod: p.sourceMethod,
            contentText: p.contentText,
            wordCount: p.wordCount,
            charCount: p.charCount,
          })),
        });
      }
    });
  }

  async getExtractedContents(resourceId: string, userId: string) {
    return prisma.extractedContent.findMany({
      where: { resourceId, userId },
      orderBy: [{ pageNumber: 'asc' }, { chunkIndex: 'asc' }],
    });
  }

  async listFoldersForUser(userId: string) {
    return prisma.resourceFolder.findMany({
      where: { userId },
      include: {
        _count: {
          select: {
            resources: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createFolderForUser(params: {
    userId: string;
    name: string;
    color?: string;
    parentFolderId?: string | null;
  }) {
    return prisma.resourceFolder.create({
      data: {
        userId: params.userId,
        name: params.name,
        color: params.color ?? null,
        parentFolderId: params.parentFolderId ?? null,
      },
      include: {
        _count: { select: { resources: true } },
      },
    });
  }

  async updateFolderForUser(
    folderId: string,
    userId: string,
    data: { name?: string; color?: string | null },
  ) {
    const existing = await prisma.resourceFolder.findFirst({
      where: { id: folderId, userId },
    });
    if (!existing) return null;
    return prisma.resourceFolder.update({
      where: { id: folderId },
      data,
      include: {
        _count: { select: { resources: true } },
      },
    });
  }

  async deleteFolderForUser(folderId: string, userId: string) {
    const existing = await prisma.resourceFolder.findFirst({
      where: { id: folderId, userId },
    });
    if (!existing) return null;
    await prisma.resourceFolder.delete({ where: { id: folderId } });
    return existing;
  }

  async getTaxonomyOptions() {
    const [subjects, exams, chapters, topics] = await Promise.all([
      prisma.subject.findMany({
        where: { isActive: true },
        select: { id: true, name: true, examId: true },
        orderBy: { name: 'asc' },
      }),
      prisma.exam.findMany({
        where: { isActive: true },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      }),
      prisma.chapter.findMany({
        select: { id: true, title: true, syllabusId: true },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.topic.findMany({
        select: { id: true, title: true, chapterId: true },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    return { subjects, exams, chapters, topics };
  }

  async createImportedUrlResource(params: {
    userId: string;
    title: string;
    description?: string | null;
    resourceType: ResourceType;
    sourcePlatform: string;
    sourceKind: string;
    externalUrl: string;
    folderId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    chapterId?: string | null;
    topicId?: string | null;
    metadataJson?: Prisma.InputJsonValue;
    tags: string[];
    source: {
      sourceUrl: string;
      normalizedUrl: string;
      platformCode: string;
      platformName: string;
      domain: string;
      lectureType: string;
      integrationMode: string;
      videoId: string | null;
      playlistId: string | null;
      channelName: string | null;
      thumbnailUrl: string | null;
      accessState: string;
      officialApiAvailable: boolean;
      requiresAuth: boolean;
      statusNote: string;
      metadataJson?: Prisma.InputJsonValue;
    };
    transcript: {
      sourceMethod: string;
      language: string;
      availabilityStatus: string;
      availabilityMessage: string;
      transcriptText: string | null;
      segmentsJson: Prisma.InputJsonValue;
      wordCount: number;
      sttProvider?: string | null;
      durationSeconds?: number | null;
      uncertainTermsJson?: Prisma.InputJsonValue;
      transcriptionWarningsJson?: Prisma.InputJsonValue;
    };
    extractedPages?: Array<{
      pageNumber: number;
      chunkIndex: number;
      sourceMethod: ContentSourceMethod;
      contentText: string;
      wordCount: number;
      charCount: number;
    }>;
  }): Promise<ResourceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const hasContent = Boolean(
        params.transcript.transcriptText && params.transcript.transcriptText.trim(),
      );

      const resource = await tx.learningResource.create({
        data: {
          userId: params.userId,
          folderId: params.folderId ?? null,
          subjectId: params.subjectId ?? null,
          examId: params.examId ?? null,
          chapterId: params.chapterId ?? null,
          topicId: params.topicId ?? null,
          title: params.title,
          description: params.description ?? null,
          resourceType: params.resourceType,
          sourcePlatform: params.sourcePlatform,
          sourceKind: params.sourceKind,
          visibility: ResourceVisibility.PRIVATE,
          externalUrl: params.externalUrl,
          rightsAttested: true,
          processingStatus: ProcessingStatus.INDEXED,
          metadataJson: params.metadataJson,
        },
      });

      await tx.resourceSource.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          ...params.source,
        },
      });

      await tx.resourceTranscript.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          ...params.transcript,
        },
      });

      if (params.extractedPages && params.extractedPages.length > 0) {
        await tx.extractedContent.createMany({
          data: params.extractedPages.map((p) => ({
            resourceId: resource.id,
            userId: params.userId,
            pageNumber: p.pageNumber,
            chunkIndex: p.chunkIndex,
            sourceMethod: p.sourceMethod,
            contentText: p.contentText,
            wordCount: p.wordCount,
            charCount: p.charCount,
          })),
        });
      } else if (hasContent && params.transcript.transcriptText) {
        const clean = params.transcript.transcriptText.trim();
        await tx.extractedContent.create({
          data: {
            resourceId: resource.id,
            userId: params.userId,
            pageNumber: 1,
            chunkIndex: 0,
            sourceMethod: ContentSourceMethod.TRANSCRIPT,
            contentText: clean,
            wordCount: clean.split(/\s+/).length,
            charCount: clean.length,
          },
        });
      }

      await tx.resourceProcessingJob.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          status: ProcessingJobStatus.COMPLETED,
          stage: hasContent ? 'TRANSCRIPT_INDEXED' : 'METADATA_SAVED',
          attemptCount: 1,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      await this.syncTagsInTx(tx, params.userId, resource.id, params.tags);

      return tx.learningResource.findUniqueOrThrow({
        where: { id: resource.id },
        include: resourceWithRelationsInclude,
      });
    });
  }

  async upsertTranscriptAndContents(params: {
    resourceId: string;
    userId: string;
    sourceMethod: string;
    language: string;
    availabilityStatus: string;
    availabilityMessage: string;
    transcriptText: string | null;
    segmentsJson: Prisma.InputJsonValue;
    wordCount: number;
    mediaChecksumSha256?: string | null;
    sttProvider?: string | null;
    durationSeconds?: number | null;
    uncertainTermsJson?: Prisma.InputJsonValue;
    transcriptionWarningsJson?: Prisma.InputJsonValue;
    pages: Array<{
      pageNumber: number;
      chunkIndex: number;
      sourceMethod: ContentSourceMethod;
      contentText: string;
      wordCount: number;
      charCount: number;
    }>;
  }): Promise<ResourceWithRelations> {
    return prisma.$transaction(async (tx) => {
      await tx.resourceTranscript.upsert({
        where: { resourceId: params.resourceId },
        update: {
          sourceMethod: params.sourceMethod,
          language: params.language,
          availabilityStatus: params.availabilityStatus,
          availabilityMessage: params.availabilityMessage,
          transcriptText: params.transcriptText,
          segmentsJson: params.segmentsJson,
          wordCount: params.wordCount,
          mediaChecksumSha256: params.mediaChecksumSha256 ?? null,
          sttProvider: params.sttProvider ?? null,
          durationSeconds: params.durationSeconds ?? null,
          uncertainTermsJson: params.uncertainTermsJson ?? Prisma.JsonNull,
          transcriptionWarningsJson: params.transcriptionWarningsJson ?? Prisma.JsonNull,
        },
        create: {
          resourceId: params.resourceId,
          userId: params.userId,
          sourceMethod: params.sourceMethod,
          language: params.language,
          availabilityStatus: params.availabilityStatus,
          availabilityMessage: params.availabilityMessage,
          transcriptText: params.transcriptText,
          segmentsJson: params.segmentsJson,
          wordCount: params.wordCount,
          mediaChecksumSha256: params.mediaChecksumSha256 ?? null,
          sttProvider: params.sttProvider ?? null,
          durationSeconds: params.durationSeconds ?? null,
          uncertainTermsJson: params.uncertainTermsJson ?? Prisma.JsonNull,
          transcriptionWarningsJson: params.transcriptionWarningsJson ?? Prisma.JsonNull,
        },
      });

      if (params.pages.length > 0) {
        await tx.documentChunk.deleteMany({
          where: { resourceId: params.resourceId, userId: params.userId },
        });
        await tx.extractedContent.deleteMany({
          where: { resourceId: params.resourceId, userId: params.userId },
        });
        await tx.extractedContent.createMany({
          data: params.pages.map((p) => ({
            resourceId: params.resourceId,
            userId: params.userId,
            pageNumber: p.pageNumber,
            chunkIndex: p.chunkIndex,
            sourceMethod: p.sourceMethod,
            contentText: p.contentText,
            wordCount: p.wordCount,
            charCount: p.charCount,
          })),
        });
      }

      await tx.learningResource.update({
        where: { id: params.resourceId },
        data: { processingStatus: ProcessingStatus.INDEXED },
      });

      await tx.resourceProcessingJob.create({
        data: {
          resourceId: params.resourceId,
          userId: params.userId,
          status: ProcessingJobStatus.COMPLETED,
          stage: params.pages.length > 0 ? 'COMPLETE' : 'METADATA_SAVED',
          attemptCount: 1,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      return tx.learningResource.findUniqueOrThrow({
        where: { id: params.resourceId },
        include: resourceWithRelationsInclude,
      });
    });
  }

  async createMediaResourceWithTranscript(params: {
    userId: string;
    title: string;
    description?: string;
    resourceType: ResourceType;
    folderId?: string;
    subjectId?: string;
    examId?: string;
    chapterId?: string;
    topicId?: string;
    originalFilename: string;
    storedFilename: string;
    storagePath: string;
    mimeType: string;
    sizeBytes: number;
    checksumSha256: string;
    tags: string[];
    transcript: {
      sourceMethod: string;
      language: string;
      availabilityStatus: string;
      availabilityMessage: string;
      transcriptText: string;
      segmentsJson: Prisma.InputJsonValue;
      wordCount: number;
      mediaChecksumSha256: string;
      sttProvider: string;
      durationSeconds: number | null;
      uncertainTermsJson: Prisma.InputJsonValue;
      transcriptionWarningsJson: Prisma.InputJsonValue;
    };
    pages: Array<{
      pageNumber: number;
      chunkIndex: number;
      sourceMethod: ContentSourceMethod;
      contentText: string;
      wordCount: number;
      charCount: number;
    }>;
  }): Promise<ResourceWithRelations> {
    return prisma.$transaction(async (tx) => {
      const resource = await tx.learningResource.create({
        data: {
          userId: params.userId,
          folderId: params.folderId ?? null,
          subjectId: params.subjectId ?? null,
          examId: params.examId ?? null,
          chapterId: params.chapterId ?? null,
          topicId: params.topicId ?? null,
          title: params.title,
          description: params.description ?? null,
          resourceType: params.resourceType,
          sourcePlatform: 'MEDIA_UPLOAD',
          sourceKind: params.resourceType === ResourceType.VIDEO ? 'VIDEO' : 'AUDIO',
          visibility: ResourceVisibility.PRIVATE,
          storageObjectKey: params.storedFilename,
          mimeType: params.mimeType,
          fileSizeBytes: params.sizeBytes,
          rightsAttested: true,
          processingStatus: ProcessingStatus.INDEXED,
        },
      });

      await tx.resourceFile.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          originalFilename: params.originalFilename,
          storedFilename: params.storedFilename,
          storagePath: params.storagePath,
          mimeType: params.mimeType,
          sizeBytes: params.sizeBytes,
          checksumSha256: params.checksumSha256,
        },
      });

      await tx.resourceTranscript.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          ...params.transcript,
        },
      });

      if (params.pages.length > 0) {
        await tx.extractedContent.createMany({
          data: params.pages.map((p) => ({
            resourceId: resource.id,
            userId: params.userId,
            pageNumber: p.pageNumber,
            chunkIndex: p.chunkIndex,
            sourceMethod: p.sourceMethod,
            contentText: p.contentText,
            wordCount: p.wordCount,
            charCount: p.charCount,
          })),
        });
      }

      await tx.resourceProcessingJob.create({
        data: {
          resourceId: resource.id,
          userId: params.userId,
          status: ProcessingJobStatus.COMPLETED,
          stage: 'TRANSCRIPT_INDEXED',
          attemptCount: 1,
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      await this.syncTagsInTx(tx, params.userId, resource.id, params.tags);

      return tx.learningResource.findUniqueOrThrow({
        where: { id: resource.id },
        include: resourceWithRelationsInclude,
      });
    });
  }

  async findLectureTranscriptCache(cacheKey: string) {
    return prisma.lectureTranscriptCache.findUnique({ where: { cacheKey } });
  }

  async recordLectureTranscriptCacheHit(cacheKey: string) {
    return prisma.lectureTranscriptCache.update({
      where: { cacheKey },
      data: { hitCount: { increment: 1 }, lastHitAt: new Date() },
    });
  }

  async upsertLectureTranscriptCache(params: {
    cacheKey: string;
    sourceKind: string;
    normalizedSource: string;
    language: string;
    sttProvider?: string | null;
    durationSeconds?: number | null;
    transcriptText: string;
    segmentsJson: Prisma.InputJsonValue;
    uncertainTermsJson?: Prisma.InputJsonValue;
    transcriptionWarningsJson?: Prisma.InputJsonValue;
    wordCount: number;
  }) {
    return prisma.lectureTranscriptCache.upsert({
      where: { cacheKey: params.cacheKey },
      create: {
        cacheKey: params.cacheKey,
        sourceKind: params.sourceKind,
        normalizedSource: params.normalizedSource.slice(0, 490),
        language: params.language,
        sttProvider: params.sttProvider ?? null,
        durationSeconds: params.durationSeconds ?? null,
        transcriptText: params.transcriptText,
        segmentsJson: params.segmentsJson,
        uncertainTermsJson: params.uncertainTermsJson ?? Prisma.JsonNull,
        transcriptionWarningsJson: params.transcriptionWarningsJson ?? Prisma.JsonNull,
        wordCount: params.wordCount,
        hitCount: 0,
      },
      update: {
        language: params.language,
        sttProvider: params.sttProvider ?? null,
        durationSeconds: params.durationSeconds ?? null,
        transcriptText: params.transcriptText,
        segmentsJson: params.segmentsJson,
        uncertainTermsJson: params.uncertainTermsJson ?? Prisma.JsonNull,
        transcriptionWarningsJson: params.transcriptionWarningsJson ?? Prisma.JsonNull,
        wordCount: params.wordCount,
        updatedAt: new Date(),
      },
    });
  }
}

export const resourceRepository = new ResourceRepository();
