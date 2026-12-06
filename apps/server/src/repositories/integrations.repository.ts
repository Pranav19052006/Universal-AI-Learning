import { Prisma } from '@prisma/client';
import type { BatchRevisionHistoryItemDTO } from '@universal-ai-learning/shared';
import { prisma } from '../config/database';
import { PW_ALLOWED_DOMAINS } from '../services/integrations/pwConnector';

const lectureLinkRelationsInclude = {
  subject: true,
  chapter: true,
  resource: {
    select: {
      id: true,
      processingStatus: true,
      _count: {
        select: {
          generatedNotes: true,
          mindMaps: true,
          flashcardDecks: true,
          generatedQuizzes: true,
          lectureStudySessions: true,
          contents: true,
        },
      },
    },
  },
} satisfies Prisma.BatchLectureLinkInclude;

export const connectedBatchWithRelationsInclude = {
  subjects: {
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    include: {
      chapters: {
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
        include: {
          lectureLinks: {
            orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
            include: lectureLinkRelationsInclude,
          },
        },
      },
    },
  },
  lectureLinks: {
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
    include: lectureLinkRelationsInclude,
  },
  importedMaterials: {
    orderBy: { createdAt: 'desc' },
    include: {
      subject: true,
      chapter: true,
      resource: {
        include: {
          processingJobs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  },
  progressRecords: true,
} satisfies Prisma.ConnectedBatchInclude;

export type ConnectedBatchWithRelations = Prisma.ConnectedBatchGetPayload<{
  include: typeof connectedBatchWithRelationsInclude;
}>;

export const integrationsRepository = {
  async ensurePhysicsWallahPlatform() {
    return prisma.externalLearningPlatform.upsert({
      where: { code: 'PHYSICS_WALLAH' },
      update: {
        name: 'Physics Wallah (PW)',
        officialDomainsJson: [...PW_ALLOWED_DOMAINS],
        apiIntegrationStatus: 'DISABLED_UNOFFICIAL',
        officialApiAvailable: false,
        directSyncEnabled: false,
        statusNote:
          'No public or authorized PW partner API available. Official URL linking and authorized file/note import active.',
      },
      create: {
        code: 'PHYSICS_WALLAH',
        name: 'Physics Wallah (PW)',
        officialDomainsJson: [...PW_ALLOWED_DOMAINS],
        apiIntegrationStatus: 'DISABLED_UNOFFICIAL',
        officialApiAvailable: false,
        directSyncEnabled: false,
        documentationUrl: 'https://www.pw.live',
        statusNote:
          'No public or authorized PW partner API available. Official URL linking and authorized file/note import active.',
      },
    });
  },

  async listConnectedBatchesForUser(
    userId: string,
  ): Promise<ConnectedBatchWithRelations[]> {
    return prisma.connectedBatch.findMany({
      where: { userId },
      include: connectedBatchWithRelationsInclude,
      orderBy: [{ createdAt: 'desc' }],
    });
  },

  async findConnectedBatchByIdForUser(
    batchId: string,
    userId: string,
  ): Promise<ConnectedBatchWithRelations | null> {
    return prisma.connectedBatch.findFirst({
      where: { id: batchId, userId },
      include: connectedBatchWithRelationsInclude,
    });
  },

  async createConnectedBatch(
    userId: string,
    platformId: string,
    input: {
      batchName: string;
      batchUrl: string;
      examCategory: string;
      courseName?: string;
      startDate?: Date | null;
      endDate?: Date | null;
      subjects?: string[];
      notes?: string | null;
    },
  ): Promise<ConnectedBatchWithRelations> {
    let courseId: string | null = null;
    if (input.courseName?.trim()) {
      const course = await prisma.externalCourse.create({
        data: {
          userId,
          platformId,
          courseName: input.courseName.trim(),
          examCategory: input.examCategory,
          sourceUrl: input.batchUrl,
        },
      });
      courseId = course.id;
    }

    const batch = await prisma.connectedBatch.create({
      data: {
        userId,
        platformId,
        courseId,
        batchName: input.batchName,
        batchUrl: input.batchUrl,
        examCategory: input.examCategory,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        status: 'CONNECTED',
        notes: input.notes ?? null,
        subjects:
          input.subjects && input.subjects.length > 0
            ? {
                create: input.subjects.map((name, idx) => ({
                  userId,
                  name,
                  orderIndex: idx,
                })),
              }
            : undefined,
        progressRecords: {
          create: {
            userId,
            completedLectures: 0,
            totalLectures: 0,
            completedDpps: 0,
            totalDpps: 0,
            completedTests: 0,
            totalTests: 0,
            studyMinutes: 0,
            personalNotesCount: 0,
          },
        },
      },
      include: connectedBatchWithRelationsInclude,
    });

    return batch;
  },

  async updateConnectedBatch(
    batchId: string,
    userId: string,
    input: {
      batchName?: string;
      batchUrl?: string;
      examCategory?: string;
      startDate?: Date | null;
      endDate?: Date | null;
      status?: string;
      notes?: string | null;
    },
  ): Promise<ConnectedBatchWithRelations | null> {
    const existing = await prisma.connectedBatch.findFirst({
      where: { id: batchId, userId },
    });
    if (!existing) return null;

    return prisma.connectedBatch.update({
      where: { id: batchId },
      data: {
        batchName: input.batchName,
        batchUrl: input.batchUrl,
        examCategory: input.examCategory,
        startDate: input.startDate,
        endDate: input.endDate,
        status: input.status,
        notes: input.notes,
      },
      include: connectedBatchWithRelationsInclude,
    });
  },

  async deleteConnectedBatch(batchId: string, userId: string): Promise<boolean> {
    const existing = await prisma.connectedBatch.findFirst({
      where: { id: batchId, userId },
    });
    if (!existing) return false;
    await prisma.connectedBatch.delete({ where: { id: batchId } });
    return true;
  },

  async addBatchSubject(
    batchId: string,
    userId: string,
    input: { name: string; teacherName?: string; colorHex?: string },
  ) {
    const batch = await prisma.connectedBatch.findFirst({
      where: { id: batchId, userId },
      include: { subjects: true },
    });
    if (!batch) return null;

    return prisma.batchSubject.create({
      data: {
        batchId,
        userId,
        name: input.name,
        teacherName: input.teacherName ?? null,
        colorHex: input.colorHex ?? '#3B82F6',
        orderIndex: batch.subjects.length,
      },
      include: {
        chapters: {
          include: { lectureLinks: true },
        },
      },
    });
  },

  async findSubjectForUser(subjectId: string, userId: string) {
    return prisma.batchSubject.findFirst({
      where: { id: subjectId, userId },
    });
  },

  async addBatchChapter(
    batchId: string,
    subjectId: string,
    userId: string,
    input: { title: string; notes?: string },
  ) {
    const subject = await prisma.batchSubject.findFirst({
      where: { id: subjectId, batchId, userId },
      include: { chapters: true },
    });
    if (!subject) return null;

    return prisma.batchChapter.create({
      data: {
        batchId,
        subjectId,
        userId,
        title: input.title,
        notes: input.notes ?? null,
        orderIndex: subject.chapters.length,
      },
      include: { lectureLinks: true },
    });
  },

  async findChapterForUser(chapterId: string, userId: string) {
    return prisma.batchChapter.findFirst({
      where: { id: chapterId, userId },
    });
  },

  async addBatchLectureLink(
    batchId: string,
    userId: string,
    input: {
      subjectId?: string | null;
      chapterId?: string | null;
      resourceId?: string | null;
      itemType: string;
      title: string;
      teacherName?: string | null;
      externalUrl: string;
      notes?: string;
      durationMinutes?: number;
      isCompleted?: boolean;
      progressMode?: string;
    },
  ) {
    const batch = await prisma.connectedBatch.findFirst({
      where: { id: batchId, userId },
      include: { lectureLinks: true },
    });
    if (!batch) return null;

    const link = await prisma.batchLectureLink.create({
      data: {
        batchId,
        subjectId: input.subjectId ?? null,
        chapterId: input.chapterId ?? null,
        resourceId: input.resourceId ?? null,
        userId,
        itemType: input.itemType,
        title: input.title,
        teacherName: input.teacherName ?? null,
        externalUrl: input.externalUrl,
        notes: input.notes ?? null,
        durationMinutes: input.durationMinutes ?? null,
        isCompleted: input.isCompleted ?? false,
        progressMode: input.progressMode ?? 'ESTIMATED',
        orderIndex: batch.lectureLinks.length,
      },
      include: lectureLinkRelationsInclude,
    });

    await this.syncProgressCountsFromBatch(batchId, userId);
    return link;
  },

  async findLectureLinkForUser(linkId: string, userId: string) {
    return prisma.batchLectureLink.findFirst({
      where: { id: linkId, userId },
      include: {
        ...lectureLinkRelationsInclude,
        batch: true,
      },
    });
  },

  async updateBatchLectureLink(
    linkId: string,
    userId: string,
    input: {
      isCompleted?: boolean;
      title?: string;
      teacherName?: string | null;
      notes?: string | null;
      durationMinutes?: number | null;
      lastPositionSeconds?: number;
      watchedSeconds?: number;
      questionsAttempted?: number;
      progressMode?: string;
      resourceId?: string | null;
    },
  ) {
    const existing = await prisma.batchLectureLink.findFirst({
      where: { id: linkId, userId },
    });
    if (!existing) return null;

    const updated = await prisma.batchLectureLink.update({
      where: { id: linkId },
      data: {
        isCompleted: input.isCompleted,
        title: input.title,
        teacherName: input.teacherName,
        notes: input.notes,
        durationMinutes: input.durationMinutes,
        lastPositionSeconds: input.lastPositionSeconds,
        watchedSeconds: input.watchedSeconds,
        questionsAttempted: input.questionsAttempted,
        progressMode: input.progressMode,
        resourceId: input.resourceId,
      },
      include: lectureLinkRelationsInclude,
    });

    await this.syncProgressCountsFromBatch(existing.batchId, userId);
    return updated;
  },

  async syncLinkFromTimerSession(
    userId: string,
    resourceId: string,
    input: {
      lastPositionSeconds: number;
      actualStudySeconds: number;
      totalDurationSeconds: number;
      lectureCompleted: boolean;
      progressMode?: 'VERIFIED' | 'ESTIMATED';
    },
  ) {
    const matchingLinks = await prisma.batchLectureLink.findMany({
      where: { userId, resourceId },
    });
    if (matchingLinks.length === 0) return;

    const durationMinsFromTotal =
      input.totalDurationSeconds > 0
        ? Math.max(1, Math.round(input.totalDurationSeconds / 60))
        : null;

    for (const link of matchingLinks) {
      await prisma.batchLectureLink.update({
        where: { id: link.id },
        data: {
          lastPositionSeconds: Math.max(0, input.lastPositionSeconds),
          watchedSeconds: Math.max(
            link.watchedSeconds,
            input.lastPositionSeconds,
            input.actualStudySeconds,
          ),
          ...(durationMinsFromTotal && !link.durationMinutes
            ? { durationMinutes: durationMinsFromTotal }
            : {}),
          // IMPORTANT: Only mark completed on actual lecture completion, never just because timer ran out
          ...(input.lectureCompleted ? { isCompleted: true } : {}),
          ...(input.progressMode ? { progressMode: input.progressMode } : {}),
        },
      });
      await this.syncProgressCountsFromBatch(link.batchId, userId);
    }
  },

  async syncProgressCountsFromBatch(batchId: string, userId: string) {
    const [links, materials, existingProgress] = await Promise.all([
      prisma.batchLectureLink.findMany({ where: { batchId, userId } }),
      prisma.importedLearningMaterial.findMany({ where: { batchId, userId } }),
      prisma.batchStudyProgress.findUnique({
        where: { userId_batchId: { userId, batchId } },
      }),
    ]);

    const totalLectures = links.filter((l) => l.itemType === 'LECTURE').length;
    const completedLectures = links.filter(
      (l) => l.itemType === 'LECTURE' && l.isCompleted,
    ).length;
    const totalDpps = links.filter((l) => l.itemType === 'DPP').length;
    const completedDpps = links.filter(
      (l) => l.itemType === 'DPP' && l.isCompleted,
    ).length;
    const totalTests = links.filter((l) => l.itemType === 'TEST').length;
    const completedTests = links.filter(
      (l) => l.itemType === 'TEST' && l.isCompleted,
    ).length;
    const personalNotesCount =
      links.filter((l) => l.itemType === 'NOTE').length +
      materials.filter((m) => m.materialCategory === 'PERSONAL_NOTE').length;
    const trackedMinutes = Math.round(
      links.reduce((acc, l) => acc + Math.max(0, l.watchedSeconds), 0) / 60,
    );
    const studyMinutes = Math.max(existingProgress?.studyMinutes ?? 0, trackedMinutes);

    return prisma.batchStudyProgress.upsert({
      where: { userId_batchId: { userId, batchId } },
      update: {
        totalLectures,
        completedLectures,
        totalDpps,
        completedDpps,
        totalTests,
        completedTests,
        personalNotesCount,
        studyMinutes,
        lastStudiedAt: new Date(),
      },
      create: {
        batchId,
        userId,
        totalLectures,
        completedLectures,
        totalDpps,
        completedDpps,
        totalTests,
        completedTests,
        personalNotesCount,
        studyMinutes,
        lastStudiedAt: new Date(),
      },
    });
  },

  async upsertBatchStudyProgress(
    batchId: string,
    userId: string,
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
  ) {
    return prisma.batchStudyProgress.upsert({
      where: { userId_batchId: { userId, batchId } },
      update: {
        subjectId: input.subjectId ?? undefined,
        chapterId: input.chapterId ?? undefined,
        completedLectures: input.completedLectures,
        totalLectures: input.totalLectures,
        completedDpps: input.completedDpps,
        totalDpps: input.totalDpps,
        completedTests: input.completedTests,
        totalTests: input.totalTests,
        studyMinutes: input.studyMinutes,
        lastStudiedAt: new Date(),
      },
      create: {
        batchId,
        userId,
        subjectId: input.subjectId ?? null,
        chapterId: input.chapterId ?? null,
        completedLectures: input.completedLectures ?? 0,
        totalLectures: input.totalLectures ?? 0,
        completedDpps: input.completedDpps ?? 0,
        totalDpps: input.totalDpps ?? 0,
        completedTests: input.completedTests ?? 0,
        totalTests: input.totalTests ?? 0,
        studyMinutes: input.studyMinutes ?? 0,
        personalNotesCount: 0,
        lastStudiedAt: new Date(),
      },
    });
  },

  async attachImportedMaterial(
    userId: string,
    batchId: string,
    input: {
      subjectId?: string | null;
      chapterId?: string | null;
      resourceId: string;
      materialCategory: string;
    },
  ) {
    const created = await prisma.importedLearningMaterial.create({
      data: {
        batchId,
        subjectId: input.subjectId ?? null,
        chapterId: input.chapterId ?? null,
        resourceId: input.resourceId,
        userId,
        materialCategory: input.materialCategory,
      },
      include: {
        subject: true,
        chapter: true,
        resource: {
          include: {
            processingJobs: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });
    await this.syncProgressCountsFromBatch(batchId, userId);
    return created;
  },

  async getBatchRevisionHistory(
    userId: string,
    resourceIds: string[],
  ): Promise<BatchRevisionHistoryItemDTO[]> {
    if (resourceIds.length === 0) return [];

    const [notes, quizzes, decks, revisions] = await Promise.all([
      prisma.generatedNote.findMany({
        where: { userId, resourceId: { in: resourceIds } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.generatedQuiz.findMany({
        where: { userId, resourceId: { in: resourceIds } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.flashcardDeck.findMany({
        where: { userId, resourceId: { in: resourceIds } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.revisionItem.findMany({
        where: { userId, resourceId: { in: resourceIds } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    const items: BatchRevisionHistoryItemDTO[] = [
      ...notes.map((n) => ({
        id: n.id,
        kind: 'GENERATED_NOTE' as const,
        title: n.title,
        subtitle: `AI Note • ${n.noteFormat}`,
        resourceId: n.resourceId,
        createdAt: n.createdAt.toISOString(),
      })),
      ...quizzes.map((q) => ({
        id: q.id,
        kind: 'GENERATED_QUIZ' as const,
        title: q.title,
        subtitle: `${q.questionCount} Qs • ${q.questionType}${
          q.lastScore !== null ? ` • Score ${Number(q.lastScore)}%` : ''
        }`,
        resourceId: q.resourceId,
        createdAt: q.createdAt.toISOString(),
      })),
      ...decks.map((d) => ({
        id: d.id,
        kind: 'FLASHCARD_DECK' as const,
        title: d.title,
        subtitle: `Flashcards • ${d.cardCount} cards`,
        resourceId: d.resourceId,
        createdAt: d.createdAt.toISOString(),
      })),
      ...revisions.map((r) => ({
        id: r.id,
        kind: 'REVISION_ITEM' as const,
        title: r.title,
        subtitle: `Revision (${r.status}) • Priority ${r.priorityScore}`,
        resourceId: r.resourceId,
        createdAt: r.createdAt.toISOString(),
      })),
    ];

    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },
};
