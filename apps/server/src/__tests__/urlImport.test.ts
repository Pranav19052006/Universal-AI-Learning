import {
  AccountStatus,
  ContentSourceMethod,
  ProcessingJobStatus,
  ProcessingStatus,
  ResourceType,
  ResourceVisibility,
  RoleCode,
} from '@prisma/client';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import {
  resourceRepository,
  type ResourceWithRelations,
} from '../repositories/resource.repository';
import { extractDocumentContent } from '../services/learning/documentExtractor';
import { signAccessToken } from '../utils/crypto';

vi.mock('../services/learning/documentExtractor', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../services/learning/documentExtractor')>();
  return {
    ...actual,
    extractDocumentContent: vi.fn(actual.extractDocumentContent),
  };
});

function makeUser(id: string, email: string): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999998${id.slice(-4)}`,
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

describe('YouTube & Coaching Batch URL Integration', () => {
  const app = createApp();
  const studentA = makeUser('stu_url_0001', 'url_a@example.com');
  const studentB = makeUser('stu_url_0002', 'url_b@example.com');
  const tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
  const tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;

  let resourcesStore: ResourceWithRelations[] = [];
  let contentsStore = new Map<string, any[]>();

  beforeEach(() => {
    vi.restoreAllMocks();
    resourcesStore = [];
    contentsStore = new Map();

    vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
      if (id === studentA.id) return studentA;
      if (id === studentB.id) return studentB;
      return null;
    });
    vi.spyOn(authRepository, 'recordAuditEvent').mockResolvedValue();

    vi.spyOn(resourceRepository, 'createImportedUrlResource').mockImplementation(
      async (params) => {
        const now = new Date();
        const id = `res_url_${resourcesStore.length + 1}`;
        const rec: ResourceWithRelations = {
          id,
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
          storageObjectKey: null,
          mimeType: null,
          fileSizeBytes: null,
          rightsAttested: true,
          isBookmarked: false,
          processingStatus: ProcessingStatus.INDEXED,
          metadataJson: (params.metadataJson as any) ?? null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          folder: null,
          subject: null,
          exam: null,
          chapter: null,
          topic: null,
          files: [],
          resourceSource: {
            id: `src_${id}`,
            resourceId: id,
            userId: params.userId,
            ...params.source,
            metadataJson: (params.source.metadataJson as any) ?? null,
            createdAt: now,
            updatedAt: now,
          },
          resourceTranscript: {
            id: `trn_${id}`,
            resourceId: id,
            userId: params.userId,
            ...params.transcript,
            segmentsJson: params.transcript.segmentsJson as any,
            createdAt: now,
            updatedAt: now,
          },
          processingJobs: [
            {
              id: `job_${id}`,
              resourceId: id,
              userId: params.userId,
              status: ProcessingJobStatus.COMPLETED,
              stage: params.transcript.transcriptText
                ? 'TRANSCRIPT_INDEXED'
                : 'METADATA_SAVED',
              attemptCount: 1,
              ocrUsed: false,
              errorMessage: null,
              startedAt: now,
              completedAt: now,
              createdAt: now,
              updatedAt: now,
            },
          ],
          tagLinks: [],
        };
        resourcesStore.push(rec);
        if (params.transcript.transcriptText) {
          contentsStore.set(id, [
            {
              id: `cnt_${id}_1`,
              pageNumber: 1,
              chunkIndex: 0,
              sourceMethod: ContentSourceMethod.TRANSCRIPT,
              contentText: params.transcript.transcriptText,
              wordCount: params.transcript.wordCount,
              charCount: params.transcript.transcriptText.length,
            },
          ]);
        }
        return rec;
      },
    );

    vi.spyOn(resourceRepository, 'findResourceByIdForUser').mockImplementation(
      async (resourceId, userId) =>
        resourcesStore.find((r) => r.id === resourceId && r.userId === userId) ??
        null,
    );

    vi.spyOn(resourceRepository, 'listResourcesForUser').mockImplementation(
      async ({ userId, platform, q }) => {
        const filtered = resourcesStore.filter(
          (r) =>
            r.userId === userId &&
            (!platform || r.sourcePlatform === platform) &&
            (!q || r.title.toLowerCase().includes(q.toLowerCase())),
        );
        return { items: filtered, total: filtered.length };
      },
    );

    vi.spyOn(resourceRepository, 'getExtractedContents').mockImplementation(
      async (resourceId) => contentsStore.get(resourceId) ?? [],
    );

    vi.spyOn(resourceRepository, 'upsertTranscriptAndContents').mockImplementation(
      async (params) => {
        const rec = resourcesStore.find(
          (r) => r.id === params.resourceId && r.userId === params.userId,
        )!;
        const now = new Date();
        rec.resourceTranscript = {
          id: `trn_${rec.id}`,
          resourceId: rec.id,
          userId: params.userId,
          sourceMethod: params.sourceMethod,
          language: params.language,
          availabilityStatus: params.availabilityStatus,
          availabilityMessage: params.availabilityMessage,
          transcriptText: params.transcriptText,
          segmentsJson: params.segmentsJson as any,
          wordCount: params.wordCount,
          createdAt: now,
          updatedAt: now,
        };
        if (params.pages.length > 0) {
          contentsStore.set(
            rec.id,
            params.pages.map((p, idx) => ({
              id: `cnt_${rec.id}_${idx + 1}`,
              ...p,
            })),
          );
        }
        return rec;
      },
    );

    vi.spyOn(resourceRepository, 'deleteResourceForUser').mockImplementation(
      async (resourceId, userId) => {
        const idx = resourcesStore.findIndex(
          (r) => r.id === resourceId && r.userId === userId,
        );
        if (idx === -1) return null;
        const [removed] = resourcesStore.splice(idx, 1);
        return removed!;
      },
    );
  });

  it('handles YouTube video, Shorts, Playlist, video without captions, invalid/SSRF URLs, and retry', async () => {
    // Reject invalid URL & local SSRF target
    const invalidRes = await request(app)
      .post('/api/v1/resources/detect-platform')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'not-a-valid-url' });
    expect(invalidRes.status).toBe(400);

    const ssrfRes = await request(app)
      .post('/api/v1/resources/detect-platform')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'http://127.0.0.1:8080/internal-admin' });
    expect(ssrfRes.status).toBe(400);

    // Mock public YouTube oEmbed + watch HTML WITHOUT captions
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const u = String(input);
        if (u.includes('youtube.com/oembed')) {
          return new Response(
            JSON.stringify({
              title: 'Electrostatics Lecture 01 - Gauss Law',
              author_name: 'Physics Academy',
              thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('<html><title>Watch</title></html>', { status: 200 });
      });

    // Shorts detection
    const shortsDetect = await request(app)
      .post('/api/v1/resources/detect-platform')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'https://www.youtube.com/shorts/abc123XYZ99' });
    expect(shortsDetect.status).toBe(200);
    expect(shortsDetect.body.data.platformCode).toBe('YOUTUBE');
    expect(shortsDetect.body.data.lectureType).toBe('SHORTS');

    // Playlist detection
    const playlistDetect = await request(app)
      .post('/api/v1/resources/detect-platform')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'https://www.youtube.com/playlist?list=PL1234567890ABCD' });
    expect(playlistDetect.status).toBe(200);
    expect(playlistDetect.body.data.lectureType).toBe('PLAYLIST');

    // Import valid YouTube watch video where captions are unavailable (MUST NOT fabricate transcript!)
    const ytImport = await request(app)
      .post('/api/v1/resources/import-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        importMode: 'YOUTUBE_LECTURE',
      });
    expect(ytImport.status).toBe(201);
    expect(ytImport.body.data.title).toBe('Electrostatics Lecture 01 - Gauss Law');
    expect(ytImport.body.data.source.channelName).toBe('Physics Academy');
    expect(ytImport.body.data.transcript.availabilityStatus).toBe('UNAVAILABLE');
    expect(ytImport.body.data.transcript.transcriptText).toBeNull();

    const resourceId = ytImport.body.data.id;

    // Upload manual WebVTT transcript fallback with timestamps
    const vttRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/transcript`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        transcriptText:
          'WEBVTT\n\n00:00:10.000 --> 00:00:25.000\nGauss law relates electric flux to enclosed charge.\n\n00:01:05.000 --> 00:01:20.000\nIntegral E dot dA equals q enclosed over epsilon zero.',
        language: 'en',
      });
    expect(vttRes.status).toBe(200);
    expect(vttRes.body.data.transcript.availabilityStatus).toBe('UPLOADED');
    expect(vttRes.body.data.transcript.segments.length).toBe(2);
    expect(vttRes.body.data.transcript.transcriptText).toContain('[00:10]');

    // Verify extracted content exists for AI Doubt Tutor / Notes
    const contentRes = await request(app)
      .get(`/api/v1/resources/${resourceId}/content`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(contentRes.status).toBe(200);
    expect(contentRes.body.data[0].contentText).toContain('Gauss law');

    // Student B cannot access or attach transcript to Student A's lecture
    const stealRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/transcript`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ transcriptText: 'Hijack attempt' });
    expect(stealRes.status).toBe(404);

    // Retry reprocessing re-evaluates external URL cleanly
    const retryRes = await request(app)
      .post(`/api/v1/resources/${resourceId}/retry`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(retryRes.status).toBe(202);
    fetchSpy.mockRestore();
  });

  it('detects accessible vs private coaching batch URLs cleanly and supports PDF supplement upload', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const u = String(input);
      if (u.includes('pw.live')) {
        return new Response('Please sign in to view batch lecture', { status: 403 });
      }
      return new Response(
        '<html><head><title>Thermodynamics Public Open Lecture</title><meta name="description" content="First and second law of thermodynamics open module"/></head><body><p>' +
          'Thermodynamics governs energy transfer, work, entropy, and heat engines across cyclic processes and state functions in physics and chemistry. '.repeat(
            3,
          ) +
          '</p></body></html>',
        { status: 200, headers: { 'Content-Type': 'text/html' } },
      );
    });

    // 1. Private / login-gated coaching batch URL -> REQUIRES_AUTH, zero bypass
    const privateRes = await request(app)
      .post('/api/v1/resources/import-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        url: 'https://www.pw.live/study/batches/lakshya-jee/lecture-12',
        importMode: 'COACHING_BATCH',
      });
    expect(privateRes.status).toBe(201);
    expect(privateRes.body.data.source.platformCode).toBe('COACHING_BATCH');
    expect(privateRes.body.data.source.accessState).toBe('REQUIRES_AUTH');
    expect(privateRes.body.data.source.requiresAuth).toBe(true);
    expect(privateRes.body.data.transcript.availabilityStatus).toBe('RESTRICTED');
    expect(privateRes.body.data.transcript.transcriptText).toBeNull();

    // 2. Upload student's accessible PDF lecture notes onto that batch resource
    vi.mocked(extractDocumentContent).mockResolvedValueOnce({
      pages: [
        {
          pageNumber: 1,
          chunkIndex: 0,
          sourceMethod: ContentSourceMethod.PDF_TEXT,
          contentText: 'Batch Lecture 12 Notes: Rotational inertia and torque.',
          wordCount: 8,
          charCount: 54,
        },
      ],
      ocrUsed: false,
      requiresManualOcrNotice: null,
    });

    const pdfFallbackRes = await request(app)
      .post(`/api/v1/resources/${privateRes.body.data.id}/transcript`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('%PDF-1.4\nsample lecture pdf\n%%EOF'), {
        filename: 'batch-lecture-12.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfFallbackRes.status).toBe(200);
    expect(pdfFallbackRes.body.data.transcript.sourceMethod).toBe('EXTRACTED_PDF');
    expect(pdfFallbackRes.body.data.transcript.availabilityStatus).toBe('UPLOADED');

    // 3. Accessible unsupported/custom open educational batch URL -> PUBLIC_HTML indexed
    const openBatch = await request(app)
      .post('/api/v1/resources/import-url')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        url: 'https://open-coaching.example.org/courses/thermodynamics-open-lecture',
        importMode: 'COACHING_BATCH',
      });
    expect(openBatch.status).toBe(201);
    expect(openBatch.body.data.source.platformCode).toBe('COACHING_BATCH');
    expect(openBatch.body.data.source.accessState).toBe('PUBLIC');
    expect(openBatch.body.data.transcript.availabilityStatus).toBe('RETRIEVED');

    // Filter My Learning Library by platform=COACHING_BATCH
    const filteredList = await request(app)
      .get('/api/v1/resources?platform=COACHING_BATCH')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(filteredList.status).toBe(200);
    expect(filteredList.body.data.length).toBe(2);

    // Delete imported resource
    const delRes = await request(app)
      .delete(`/api/v1/resources/${openBatch.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });
});
