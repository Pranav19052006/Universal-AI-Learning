import {
  ContentSourceMethod,
  ProcessingJobStatus,
  ProcessingStatus,
  ResourceType,
  ResourceVisibility,
  RoleCode,
} from '@prisma/client';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { authRepository } from '../repositories/auth.repository';
import { aiRepository } from '../repositories/ai.repository';
import { integrationsRepository } from '../repositories/integrations.repository';
import { resourceRepository } from '../repositories/resource.repository';
import { extractDocumentContent } from '../services/learning/documentExtractor';
import { signAccessToken } from '../utils/crypto';

vi.mock('../services/learning/documentExtractor', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../services/learning/documentExtractor')>();
  return {
    ...actual,
    extractDocumentContent: vi.fn(),
  };
});

const studentA = {
  id: 'user_pw_a',
  email: 'pwa@example.com',
  roleCode: RoleCode.STUDENT,
};

const studentB = {
  id: 'user_pw_b',
  email: 'pwb@example.com',
  roleCode: RoleCode.STUDENT,
};

function setupStores() {
  const platform = {
    id: 'plat_pw_1',
    code: 'PHYSICS_WALLAH',
    name: 'Physics Wallah (PW)',
    officialDomainsJson: ['pw.live', 'www.pw.live', 'physicswallah.live', 'pwskills.com'],
    apiIntegrationStatus: 'DISABLED_UNOFFICIAL',
    officialApiAvailable: false,
    directSyncEnabled: false,
    documentationUrl: 'https://www.pw.live',
    statusNote: 'Manual URL & file mode',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const courses = new Map<string, any>();
  const batches = new Map<string, any>();
  const subjects = new Map<string, any>();
  const chapters = new Map<string, any>();
  const links = new Map<string, any>();
  const progressMap = new Map<string, any>();
  const materials = new Map<string, any>();
  const resources = new Map<string, any>();
  const contents = new Map<string, any[]>();
  const chunks = new Map<string, any[]>();
  const generatedNotes: any[] = [];

  let seq = 1;
  const nextId = (p: string) => `${p}_${seq++}`;

  vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
    const u = [studentA, studentB].find((s) => s.id === id);
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      mobileNumber: null,
      passwordHash: null,
      emailVerified: true,
      mobileVerified: false,
      status: 'ACTIVE',
      deletedAt: null,
      role: { id: 'role_student', code: u.roleCode, name: 'Student' },
      profile: {
        id: `prof_${u.id}`,
        userId: u.id,
        fullName: u.id,
        preferredLanguage: 'English',
        learnerCategory: 'COMPETITIVE',
        educationLevel: null,
        targetExamName: 'JEE Main',
        dailyStudyMinutes: 120,
      },
    } as any;
  });

  const buildBatchRecord = (b: any) => {
    const batchSubjects = [...subjects.values()]
      .filter((s) => s.batchId === b.id)
      .map((s) => ({
        ...s,
        chapters: [...chapters.values()]
          .filter((c) => c.subjectId === s.id)
          .map((c) => ({
            ...c,
            lectureLinks: [...links.values()].filter((l) => l.chapterId === c.id),
          })),
      }));

    const batchLinks = [...links.values()].filter((l) => l.batchId === b.id);
    const batchMaterials = [...materials.values()]
      .filter((m) => m.batchId === b.id)
      .map((m) => ({
        ...m,
        subject: m.subjectId ? subjects.get(m.subjectId) ?? null : null,
        chapter: m.chapterId ? chapters.get(m.chapterId) ?? null : null,
        resource: resources.get(m.resourceId),
      }));

    const prog = progressMap.get(`${b.userId}:${b.id}`);
    return {
      ...b,
      subjects: batchSubjects,
      lectureLinks: batchLinks,
      importedMaterials: batchMaterials,
      progressRecords: prog ? [prog] : [],
    };
  };

  vi.spyOn(
    integrationsRepository,
    'ensurePhysicsWallahPlatform',
  ).mockResolvedValue(platform as any);

  vi.spyOn(
    integrationsRepository,
    'listConnectedBatchesForUser',
  ).mockImplementation(async (userId) =>
    [...batches.values()]
      .filter((b) => b.userId === userId)
      .map(buildBatchRecord),
  );

  vi.spyOn(
    integrationsRepository,
    'findConnectedBatchByIdForUser',
  ).mockImplementation(async (batchId, userId) => {
    const b = batches.get(batchId);
    if (!b || b.userId !== userId) return null;
    return buildBatchRecord(b);
  });

  vi.spyOn(integrationsRepository, 'createConnectedBatch').mockImplementation(
    async (userId, platformId, input) => {
      const id = nextId('batch');
      let courseId: string | null = null;
      if (input.courseName) {
        courseId = nextId('course');
        courses.set(courseId, { id: courseId, userId, platformId, ...input });
      }
      const now = new Date();
      const batch = {
        id,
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
        createdAt: now,
        updatedAt: now,
      };
      batches.set(id, batch);

      for (const [idx, subName] of (input.subjects ?? []).entries()) {
        const sId = nextId('sub');
        subjects.set(sId, {
          id: sId,
          batchId: id,
          userId,
          name: subName,
          teacherName: null,
          colorHex: '#3B82F6',
          orderIndex: idx,
          createdAt: now,
          updatedAt: now,
        });
      }

      progressMap.set(`${userId}:${id}`, {
        id: nextId('prog'),
        batchId: id,
        subjectId: null,
        chapterId: null,
        userId,
        completedLectures: 0,
        totalLectures: 0,
        completedDpps: 0,
        totalDpps: 0,
        completedTests: 0,
        totalTests: 0,
        studyMinutes: 0,
        personalNotesCount: 0,
        lastStudiedAt: now,
      });

      return buildBatchRecord(batch);
    },
  );

  vi.spyOn(integrationsRepository, 'updateConnectedBatch').mockImplementation(
    async (batchId, userId, input) => {
      const b = batches.get(batchId);
      if (!b || b.userId !== userId) return null;
      Object.assign(
        b,
        Object.fromEntries(
          Object.entries(input).filter(([, v]) => v !== undefined),
        ),
        { updatedAt: new Date() },
      );
      return buildBatchRecord(b);
    },
  );

  vi.spyOn(integrationsRepository, 'deleteConnectedBatch').mockImplementation(
    async (batchId, userId) => {
      const b = batches.get(batchId);
      if (!b || b.userId !== userId) return false;
      batches.delete(batchId);
      return true;
    },
  );

  vi.spyOn(integrationsRepository, 'addBatchSubject').mockImplementation(
    async (batchId, userId, input) => {
      const b = batches.get(batchId);
      if (!b || b.userId !== userId) return null;
      const now = new Date();
      const s = {
        id: nextId('sub'),
        batchId,
        userId,
        name: input.name,
        teacherName: input.teacherName ?? null,
        colorHex: input.colorHex ?? '#F97316',
        orderIndex: 0,
        chapters: [],
        createdAt: now,
        updatedAt: now,
      };
      subjects.set(s.id, s);
      return s;
    },
  );

  vi.spyOn(integrationsRepository, 'findSubjectForUser').mockImplementation(
    async (subjectId, userId) => {
      const s = subjects.get(subjectId);
      return s && s.userId === userId ? s : null;
    },
  );

  vi.spyOn(integrationsRepository, 'addBatchChapter').mockImplementation(
    async (batchId, subjectId, userId, input) => {
      const s = subjects.get(subjectId);
      if (!s || s.userId !== userId || s.batchId !== batchId) return null;
      const now = new Date();
      const ch = {
        id: nextId('chap'),
        batchId,
        subjectId,
        userId,
        title: input.title,
        notes: input.notes ?? null,
        isCompleted: false,
        orderIndex: 0,
        lectureLinks: [],
        createdAt: now,
        updatedAt: now,
      };
      chapters.set(ch.id, ch);
      return ch;
    },
  );

  vi.spyOn(integrationsRepository, 'findChapterForUser').mockImplementation(
    async (chapterId, userId) => {
      const c = chapters.get(chapterId);
      return c && c.userId === userId ? c : null;
    },
  );

  const recalc = async (batchId: string, userId: string) => {
    const bLinks = [...links.values()].filter(
      (l) => l.batchId === batchId && l.userId === userId,
    );
    const bMats = [...materials.values()].filter(
      (m) => m.batchId === batchId && m.userId === userId,
    );
    const existing = progressMap.get(`${userId}:${batchId}`) ?? {
      id: nextId('prog'),
      batchId,
      subjectId: null,
      chapterId: null,
      userId,
      studyMinutes: 0,
    };
    const updated = {
      ...existing,
      totalLectures: bLinks.filter((l) => l.itemType === 'LECTURE').length,
      completedLectures: bLinks.filter(
        (l) => l.itemType === 'LECTURE' && l.isCompleted,
      ).length,
      totalDpps: bLinks.filter((l) => l.itemType === 'DPP').length,
      completedDpps: bLinks.filter((l) => l.itemType === 'DPP' && l.isCompleted)
        .length,
      totalTests: bLinks.filter((l) => l.itemType === 'TEST').length,
      completedTests: bLinks.filter((l) => l.itemType === 'TEST' && l.isCompleted)
        .length,
      personalNotesCount:
        bLinks.filter((l) => l.itemType === 'NOTE').length +
        bMats.filter((m) => m.materialCategory === 'PERSONAL_NOTE').length,
      lastStudiedAt: new Date(),
    };
    progressMap.set(`${userId}:${batchId}`, updated);
    return updated;
  };

  vi.spyOn(integrationsRepository, 'addBatchLectureLink').mockImplementation(
    async (batchId, userId, input) => {
      const b = batches.get(batchId);
      if (!b || b.userId !== userId) return null;
      const now = new Date();
      const link = {
        id: nextId('link'),
        batchId,
        subjectId: input.subjectId ?? null,
        chapterId: input.chapterId ?? null,
        userId,
        itemType: input.itemType,
        title: input.title,
        externalUrl: input.externalUrl,
        notes: input.notes ?? null,
        isCompleted: input.isCompleted ?? false,
        durationMinutes: input.durationMinutes ?? null,
        orderIndex: 0,
        createdAt: now,
        updatedAt: now,
      };
      links.set(link.id, link);
      await recalc(batchId, userId);
      return link;
    },
  );

  vi.spyOn(integrationsRepository, 'updateBatchLectureLink').mockImplementation(
    async (linkId, userId, input) => {
      const link = links.get(linkId);
      if (!link || link.userId !== userId) return null;
      Object.assign(
        link,
        Object.fromEntries(
          Object.entries(input).filter(([, v]) => v !== undefined),
        ),
        { updatedAt: new Date() },
      );
      await recalc(link.batchId, userId);
      return link;
    },
  );

  vi.spyOn(integrationsRepository, 'upsertBatchStudyProgress').mockImplementation(
    async (batchId, userId, input) => {
      const existing = progressMap.get(`${userId}:${batchId}`) ?? {
        id: nextId('prog'),
        batchId,
        userId,
        completedLectures: 0,
        totalLectures: 0,
        completedDpps: 0,
        totalDpps: 0,
        completedTests: 0,
        totalTests: 0,
        studyMinutes: 0,
        personalNotesCount: 0,
      };
      const updated = {
        ...existing,
        ...Object.fromEntries(
          Object.entries(input).filter(([, v]) => v !== undefined),
        ),
        lastStudiedAt: new Date(),
      };
      progressMap.set(`${userId}:${batchId}`, updated);
      return updated;
    },
  );

  vi.spyOn(integrationsRepository, 'attachImportedMaterial').mockImplementation(
    async (userId, batchId, input) => {
      const now = new Date();
      const m = {
        id: nextId('mat'),
        batchId,
        subjectId: input.subjectId ?? null,
        chapterId: input.chapterId ?? null,
        resourceId: input.resourceId,
        userId,
        materialCategory: input.materialCategory,
        createdAt: now,
        updatedAt: now,
      };
      materials.set(m.id, m);
      await recalc(batchId, userId);
      return {
        ...m,
        subject: m.subjectId ? subjects.get(m.subjectId) ?? null : null,
        chapter: m.chapterId ? chapters.get(m.chapterId) ?? null : null,
        resource: resources.get(m.resourceId),
      };
    },
  );

  vi.spyOn(integrationsRepository, 'getBatchRevisionHistory').mockImplementation(
    async (userId, resIds) =>
      generatedNotes
        .filter((n) => n.userId === userId && resIds.includes(n.resourceId))
        .map((n) => ({
          id: n.id,
          kind: 'GENERATED_NOTE' as const,
          title: n.title,
          subtitle: `AI Note • ${n.noteFormat}`,
          resourceId: n.resourceId,
          createdAt: n.createdAt.toISOString(),
        })),
  );

  vi.spyOn(authRepository, 'recordAuditEvent').mockResolvedValue(undefined);

  // Resource & AI spies
  vi.spyOn(resourceRepository, 'findDuplicateFileByChecksum').mockResolvedValue(null);
  vi.spyOn(resourceRepository, 'createFileResourceWithJob').mockImplementation(
    async (input) => {
      const resId = nextId('res');
      const now = new Date();
      const rec: any = {
        id: resId,
        userId: input.userId,
        folderId: null,
        folder: null,
        subjectId: null,
        subject: null,
        examId: null,
        exam: null,
        chapterId: null,
        chapter: null,
        topicId: null,
        topic: null,
        title: input.title,
        description: input.description ?? null,
        resourceType: input.resourceType,
        sourcePlatform: null,
        sourceKind: null,
        visibility: ResourceVisibility.PRIVATE,
        externalUrl: null,
        storageObjectKey: input.storedFilename,
        mimeType: input.mimeType,
        fileSizeBytes: input.sizeBytes,
        rightsAttested: true,
        isBookmarked: false,
        processingStatus: ProcessingStatus.QUEUED,
        metadataJson: input.metadataJson ?? {},
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        files: [
          {
            id: nextId('file'),
            resourceId: resId,
            userId: input.userId,
            originalFilename: input.originalFilename,
            storedFilename: input.storedFilename,
            storagePath: input.storagePath,
            mimeType: input.mimeType,
            sizeBytes: input.sizeBytes,
            checksumSha256: input.checksumSha256,
            createdAt: now,
            updatedAt: now,
          },
        ],
        processingJobs: [
          {
            id: nextId('job'),
            resourceId: resId,
            userId: input.userId,
            status: ProcessingJobStatus.QUEUED,
            stage: 'QUEUED',
            attemptCount: 1,
            ocrUsed: false,
            errorMessage: null,
            startedAt: null,
            completedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
        tagLinks: [],
        resourceSource: null,
        resourceTranscript: null,
      };
      resources.set(resId, rec);
      return rec;
    },
  );

  vi.spyOn(resourceRepository, 'createNonFileResource').mockImplementation(
    async (input) => {
      const resId = nextId('res');
      const now = new Date();
      const rec: any = {
        id: resId,
        userId: input.userId,
        folderId: null,
        folder: null,
        subjectId: null,
        subject: null,
        examId: null,
        exam: null,
        chapterId: null,
        chapter: null,
        topicId: null,
        topic: null,
        title: input.title,
        description: input.description ?? null,
        resourceType: input.resourceType,
        sourcePlatform: null,
        sourceKind: null,
        visibility: ResourceVisibility.PRIVATE,
        externalUrl: null,
        storageObjectKey: null,
        mimeType: 'text/markdown',
        fileSizeBytes: input.contentText?.length ?? 0,
        rightsAttested: true,
        isBookmarked: false,
        processingStatus: ProcessingStatus.INDEXED,
        metadataJson: input.metadataJson ?? {},
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        files: [],
        processingJobs: [],
        tagLinks: [],
        resourceSource: null,
        resourceTranscript: null,
      };
      resources.set(resId, rec);
      if (input.contentText) {
        contents.set(resId, [
          {
            id: nextId('cnt'),
            resourceId: resId,
            userId: input.userId,
            pageNumber: 1,
            chunkIndex: 0,
            sourceMethod: ContentSourceMethod.PERSONAL_NOTE,
            contentText: input.contentText,
            wordCount: input.contentText.split(/\s+/).length,
            charCount: input.contentText.length,
          },
        ]);
      }
      return rec;
    },
  );

  vi.spyOn(resourceRepository, 'findResourceByIdForUser').mockImplementation(
    async (resourceId, userId) => {
      const r = resources.get(resourceId);
      return r && r.userId === userId ? r : null;
    },
  );

  vi.spyOn(resourceRepository, 'markJobState').mockImplementation(
    async (_jobId, resourceId, params) => {
      const r = resources.get(resourceId);
      if (r && params.resourceStatus) {
        r.processingStatus = params.resourceStatus;
      }
      return r?.processingJobs?.[0] ?? ({ id: 'job_1' } as any);
    },
  );

  vi.spyOn(resourceRepository, 'replaceExtractedContents').mockImplementation(
    async (resourceId, userId, pages) => {
      contents.set(
        resourceId,
        pages.map((p, idx) => ({
          id: `cnt_${resourceId}_${idx}`,
          resourceId,
          userId,
          ...p,
        })),
      );
    },
  );

  vi.spyOn(resourceRepository, 'getExtractedContents').mockImplementation(
    async (resourceId) => contents.get(resourceId) ?? [],
  );

  vi.spyOn(aiRepository, 'countDailyUsage').mockResolvedValue(0);
  vi.spyOn(aiRepository, 'logUsage').mockResolvedValue({} as any);
  vi.spyOn(aiRepository, 'getDocumentChunks').mockImplementation(
    async (_userId, resourceIds) =>
      resourceIds.flatMap((rid) => chunks.get(rid) ?? []),
  );
  vi.spyOn(aiRepository, 'replaceDocumentChunks').mockImplementation(
    async (userId, resourceId, preparedChunks) => {
      chunks.set(
        resourceId,
        preparedChunks.map((c: any, idx: number) => ({
          id: `chk_${resourceId}_${idx}`,
          userId,
          resourceId,
          ...c,
          createdAt: new Date(),
        })),
      );
    },
  );
  vi.spyOn(aiRepository, 'createNote').mockImplementation(async (input) => {
    const note = {
      id: nextId('note'),
      userId: input.userId,
      resourceId: input.resourceId ?? null,
      subjectId: null,
      examId: null,
      topicId: null,
      title: input.title,
      noteFormat: input.noteFormat,
      sourceScope: input.sourceScope ?? null,
      contentMarkdown: input.contentMarkdown,
      sectionsJson: input.sections,
      modelUsed: input.modelUsed ?? 'gemini-3.5-flash',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    generatedNotes.push(note);
    return note as any;
  });

  vi.spyOn(prisma.learningResource, 'findFirst').mockImplementation(
    (async ({ where }: any) => {
      const r = resources.get(where.id);
      return r && r.userId === where.userId ? r : null;
    }) as any,
  );
  vi.spyOn(prisma.learningResource, 'findMany').mockResolvedValue([]);

  vi.mocked(extractDocumentContent).mockResolvedValue({
    pages: [
      {
        pageNumber: 1,
        chunkIndex: 0,
        sourceMethod: ContentSourceMethod.TXT,
        contentText:
          'Coulomb Law states F = k * q1 * q2 / r^2. Electric flux through closed surface equals Q_enclosed / epsilon_0.',
        wordCount: 19,
        charCount: 108,
      },
    ],
    ocrUsed: false,
  });
}

describe('Paid Physics Wallah (PW) Integration API', () => {
  const originalGeminiKey = env.ai.geminiApiKey;

  afterEach(() => {
    vi.restoreAllMocks();
    (env.ai as { geminiApiKey: string | undefined }).geminiApiKey =
      originalGeminiKey;
  });

  it('allows guest device access, exposes honest PW connector status without credentials, and validates PW domains', async () => {
    setupStores();
    const app = createApp();
    const tokenA = signAccessToken(studentA.id, RoleCode.STUDENT).token;

    const guestList = await request(app)
      .get('/api/v1/integrations')
      .set('X-Device-Id', 'web_device_pw_guest_123456');
    expect(guestList.status).toBe(200);
    expect(Array.isArray(guestList.body.data)).toBe(true);

    const statusRes = await request(app)
      .get('/api/v1/integrations/pw/connector-status')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.officialApiAvailable).toBe(false);
    expect(statusRes.body.data.directSyncEnabled).toBe(false);
    expect(statusRes.body.data.allowedDomains).toContain('pw.live');

    // Official sync remains disabled honestly
    const syncRes = await request(app)
      .post('/api/v1/integrations/pw/sync')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    expect(syncRes.status).toBe(503);
    expect(syncRes.body.error.code).toBe('PW_OFFICIAL_API_NOT_AUTHORIZED');

    // Valid PW URL vs non-PW domain vs SSRF
    const validPw = await request(app)
      .post('/api/v1/integrations/pw/validate-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'https://www.pw.live/study/batches/lakshya-jee-2026' });
    expect(validPw.status).toBe(200);
    expect(validPw.body.data.valid).toBe(true);
    expect(validPw.body.data.isPwDomain).toBe(true);
    expect(validPw.body.data.suggestedBatchName).toContain('Lakshya Jee');

    const nonPw = await request(app)
      .post('/api/v1/integrations/pw/validate-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'https://example.com/batches/fake' });
    expect(nonPw.status).toBe(200);
    expect(nonPw.body.data.valid).toBe(false);
    expect(nonPw.body.data.isPwDomain).toBe(false);

    const ssrf = await request(app)
      .post('/api/v1/integrations/pw/validate-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'http://127.0.0.1:4000/internal' });
    expect(ssrf.status).toBe(400);

    // Reject credential payload if sent to batch creation
    const credAttempt = await request(app)
      .post('/api/v1/integrations/pw/batches')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        batchName: 'Lakshya JEE',
        batchUrl: 'https://www.pw.live/study/batches/lakshya-jee',
        password: 'never-store-this',
      });
    expect(credAttempt.status).toBe(400);
  });

  it('supports PW batch CRUD, hierarchy organisation, authorised file/note import, AI generation & student isolation', async () => {
    setupStores();
    (env.ai as { geminiApiKey: string | undefined }).geminiApiKey =
      'test-gemini-pw-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Electrostatics Short Revision Notes',
                      contentMarkdown:
                        '## Key Formulas\n- Coulomb Force: F = kq1q2/r^2\n- Gauss Law: phi = Q/e0',
                      sections: [
                        {
                          id: 'sec-1',
                          heading: 'Core Equations',
                          body: 'Coulomb inverse-square law and Gauss flux theorem.',
                          pageRefs: [1],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const app = createApp();
    const tokenA = signAccessToken(studentA.id, RoleCode.STUDENT).token;
    const tokenB = signAccessToken(studentB.id, RoleCode.STUDENT).token;

    // Reject non-PW URL on batch save
    const badBatch = await request(app)
      .post('/api/v1/integrations/pw/batches')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        batchName: 'Invalid Site Batch',
        batchUrl: 'https://unauthorized-site.org/batch',
        examCategory: 'NEET',
      });
    expect(badBatch.status).toBe(400);
    expect(badBatch.body.error.code).toBe('INVALID_PW_DOMAIN');

    // Create PW batch cleanly
    const created = await request(app)
      .post('/api/v1/integrations/pw/batches')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        batchName: 'Lakshya JEE 2026',
        batchUrl: 'https://www.pw.live/study/batches/lakshya-jee-2026',
        examCategory: 'JEE',
        courseName: 'Class 12 JEE',
        startDate: '2026-04-01',
        endDate: '2027-02-28',
        subjects: ['Physics', 'Chemistry'],
      });
    expect(created.status).toBe(201);
    const batchId = created.body.data.id;
    expect(created.body.data.subjects).toHaveLength(2);
    const physicsSubId = created.body.data.subjects[0].id;

    // Add Subject & Chapter & Lecture / DPP links
    const chapRes = await request(app)
      .post(`/api/v1/integrations/pw/subjects/${physicsSubId}/chapters`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Electrostatics' });
    expect(chapRes.status).toBe(201);
    const chapterId = chapRes.body.data.id;

    const lecLink = await request(app)
      .post(`/api/v1/integrations/pw/batches/${batchId}/links`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        subjectId: physicsSubId,
        chapterId,
        itemType: 'LECTURE',
        title: 'Lecture 01 — Electric Charges & Coulomb Law',
        externalUrl: 'https://www.pw.live/study/batches/lakshya/lecture-01',
        durationMinutes: 95,
      });
    expect(lecLink.status).toBe(201);

    const dppLink = await request(app)
      .post(`/api/v1/integrations/pw/batches/${batchId}/links`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        subjectId: physicsSubId,
        chapterId,
        itemType: 'DPP',
        title: 'DPP 01 — Electrostatics Sheet',
        externalUrl: 'https://www.pw.live/study/batches/lakshya/dpp-01',
        isCompleted: true,
      });
    expect(dppLink.status).toBe(201);

    // Toggle lecture completion & check progress recalculation
    const toggleRes = await request(app)
      .patch(`/api/v1/integrations/pw/links/${lecLink.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isCompleted: true });
    expect(toggleRes.status).toBe(200);

    // Upload authorised PW PDF/TXT material & create personal note
    const uploadMat = await request(app)
      .post(`/api/v1/integrations/pw/batches/${batchId}/materials`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('materialCategory', 'PW_PDF_NOTES')
      .field('subjectId', physicsSubId)
      .field('chapterId', chapterId)
      .field('title', 'Electrostatics PW Class Notes')
      .attach('file', Buffer.from('Gauss Law class notes', 'utf8'), {
        filename: 'electrostatics-notes.txt',
        contentType: 'text/plain',
      });
    expect(uploadMat.status).toBe(201);
    const matResourceId = uploadMat.body.data.resourceId;

    // Poll briefly until async extraction indexes the uploaded PW material
    for (let i = 0; i < 15; i += 1) {
      const checkRes = await request(app)
        .get(`/api/v1/resources/${matResourceId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      if (checkRes.body.data?.processingStatus === 'INDEXED') break;
      await new Promise((r) => setTimeout(r, 40));
    }

    // Generate AI Short Notes linked to this PW resource
    const aiNotesRes = await request(app)
      .post('/api/v1/ai/notes/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        resourceId: matResourceId,
        noteFormat: 'VERY_SHORT',
      });
    expect(aiNotesRes.status).toBe(201);

    // Fetch batch detail & confirm progress + AI revision history
    const detailRes = await request(app)
      .get(`/api/v1/integrations/pw/batches/${batchId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.progress.completedLectures).toBe(1);
    expect(detailRes.body.data.progress.completedDpps).toBe(1);
    expect(detailRes.body.data.progress.completionPercent).toBe(100);
    expect(detailRes.body.data.revisionHistory).toHaveLength(1);

    // Student B strict data isolation checks
    const bList = await request(app)
      .get('/api/v1/integrations/pw/batches')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(bList.status).toBe(200);
    expect(bList.body.data).toHaveLength(0);

    const bDetail = await request(app)
      .get(`/api/v1/integrations/pw/batches/${batchId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(bDetail.status).toBe(404);

    const bDelete = await request(app)
      .delete(`/api/v1/integrations/pw/batches/${batchId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(bDelete.status).toBe(404);

    // Student A can disconnect / delete batch
    const disconnectRes = await request(app)
      .patch(`/api/v1/integrations/pw/batches/${batchId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'DISCONNECTED' });
    expect(disconnectRes.status).toBe(200);
    expect(disconnectRes.body.data.status).toBe('DISCONNECTED');
  });
});
