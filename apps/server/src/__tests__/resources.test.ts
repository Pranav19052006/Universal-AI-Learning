import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AccountStatus,
  ContentSourceMethod,
  ProcessingJobStatus,
  ProcessingStatus,
  ResourceType,
  ResourceVisibility,
  RoleCode,
} from '@prisma/client';
import JSZip from 'jszip';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { authRepository, type UserWithRelations } from '../repositories/auth.repository';
import {
  resourceRepository,
  type ResourceWithRelations,
} from '../repositories/resource.repository';
import * as extractor from '../services/learning/documentExtractor';
import { extractedContentService } from '../services/learning/extractedContentService';
import { ocrProvider } from '../services/learning/ocrProvider';
import { resourceProcessingService } from '../services/learning/resourceProcessingService';
import { signAccessToken } from '../utils/crypto';
import {
  RESOURCE_UPLOAD_ROOT,
  resolveSafeResourcePath,
} from '../utils/storageSecurity';

function buildMinimalPdfBuffer(text: string): Buffer {
  const safeText = text.replace(/[()\\]/g, '');
  const content = `BT /F1 12 Tf 72 720 Td (${safeText}) Tj ET`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(content, 'ascii')} >> stream\n${content}\nendstream\nendobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

async function buildMinimalPptxBuffer(slides: string[]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<Types></Types>');
  zip.file('ppt/presentation.xml', '<p:presentation/>');
  for (let i = 0; i < slides.length; i += 1) {
    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<p:sld><p:cSld><p:spTree><a:t>${slides[i]}</a:t></p:spTree></p:cSld></p:sld>`,
    );
  }
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function buildMinimalDocxBuffer(text: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

function makeStudent(id: string, email: string): UserWithRelations {
  const now = new Date();
  return {
    id,
    email,
    countryCode: '+91',
    mobileNumber: `+91999999${id.slice(-4)}`,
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
  };
}

function createResourceStore(users: UserWithRelations[]) {
  const resources = new Map<string, ResourceWithRelations>();
  const contents = new Map<
    string,
    Array<{
      id: string;
      resourceId: string;
      userId: string;
      pageNumber: number;
      chunkIndex: number;
      sourceMethod: ContentSourceMethod;
      contentText: string;
      wordCount: number;
      charCount: number;
      metadataJson: null;
      createdAt: Date;
      updatedAt: Date;
    }>
  >();
  const folders = new Map<
    string,
    {
      id: string;
      userId: string;
      parentFolderId: string | null;
      name: string;
      color: string | null;
      createdAt: Date;
      updatedAt: Date;
      _count: { resources: number };
    }
  >();

  vi.spyOn(authRepository, 'findUserById').mockImplementation(async (id) => {
    return users.find((u) => u.id === id) ?? null;
  });
  vi.spyOn(authRepository, 'recordAuditEvent').mockResolvedValue();

  vi.spyOn(resourceRepository, 'findDuplicateFileByChecksum').mockImplementation(
    async (userId, checksum) => {
      for (const r of resources.values()) {
        if (
          r.userId === userId &&
          !r.deletedAt &&
          r.files[0]?.checksumSha256 === checksum
        ) {
          return { ...r.files[0], resource: r } as never;
        }
      }
      return null;
    },
  );

  vi.spyOn(resourceRepository, 'createFileResourceWithJob').mockImplementation(
    async (params) => {
      const now = new Date();
      const resId = `res_${crypto.randomUUID()}`;
      const jobId = `job_${crypto.randomUUID()}`;
      const fileId = `file_${crypto.randomUUID()}`;
      const rec: ResourceWithRelations = {
        id: resId,
        userId: params.userId,
        folderId: params.folderId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        chapterId: params.chapterId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        description: params.description ?? null,
        resourceType: params.resourceType,
        sourcePlatform: null,
        sourceKind: null,
        visibility: ResourceVisibility.PRIVATE,
        externalUrl: null,
        storageObjectKey: params.storedFilename,
        mimeType: params.mimeType,
        fileSizeBytes: params.sizeBytes,
        rightsAttested: params.rightsAttested,
        isBookmarked: false,
        processingStatus: ProcessingStatus.QUEUED,
        metadataJson: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        folder: params.folderId ? (folders.get(params.folderId) ?? null) : null,
        subject: null,
        exam: null,
        chapter: null,
        topic: null,
          files: [
            {
              id: fileId,
              resourceId: resId,
              userId: params.userId,
              originalFilename: params.originalFilename,
              storedFilename: params.storedFilename,
              storagePath: params.storagePath,
              mimeType: params.mimeType,
              sizeBytes: params.sizeBytes,
              checksumSha256: params.checksumSha256,
              createdAt: now,
              updatedAt: now,
            },
          ],
          resourceSource: null,
          resourceTranscript: null,
        processingJobs: [
          {
            id: jobId,
            resourceId: resId,
            userId: params.userId,
            status: ProcessingJobStatus.QUEUED,
            stage: 'QUEUED',
            attemptCount: 0,
            ocrUsed: false,
            errorMessage: null,
            startedAt: null,
            completedAt: null,
            createdAt: now,
            updatedAt: now,
          },
        ],
        tagLinks: params.tags.map((t, idx) => ({
          resourceId: resId,
          tagId: `tag_${idx}`,
          createdAt: now,
          tag: {
            id: `tag_${idx}`,
            userId: params.userId,
            name: t,
            slug: t.toLowerCase(),
            createdAt: now,
            updatedAt: now,
          },
        })),
      };
      resources.set(resId, rec);
      return rec;
    },
  );

  vi.spyOn(resourceRepository, 'createNonFileResource').mockImplementation(
    async (params) => {
      const now = new Date();
      const resId = `res_${crypto.randomUUID()}`;
      const rec: ResourceWithRelations = {
        id: resId,
        userId: params.userId,
        folderId: params.folderId ?? null,
        subjectId: params.subjectId ?? null,
        examId: params.examId ?? null,
        chapterId: params.chapterId ?? null,
        topicId: params.topicId ?? null,
        title: params.title,
        description: params.description ?? null,
        resourceType: params.resourceType,
        sourcePlatform: null,
        sourceKind: null,
        visibility: ResourceVisibility.PRIVATE,
        externalUrl: params.externalUrl ?? null,
        storageObjectKey: null,
        mimeType: null,
        fileSizeBytes: null,
        rightsAttested: true,
        isBookmarked: false,
        processingStatus: ProcessingStatus.INDEXED,
        metadataJson: (params.metadataJson as never) ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        folder: null,
        subject: null,
        exam: null,
        chapter: null,
        topic: null,
        files: [],
        resourceSource: null,
        resourceTranscript: null,
        processingJobs: [
          {
            id: `job_${crypto.randomUUID()}`,
            resourceId: resId,
            userId: params.userId,
            status: ProcessingJobStatus.COMPLETED,
            stage: 'COMPLETE',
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
      resources.set(resId, rec);
      if (params.contentText) {
        contents.set(resId, [
          {
            id: `ec_${crypto.randomUUID()}`,
            resourceId: resId,
            userId: params.userId,
            pageNumber: 1,
            chunkIndex: 0,
            sourceMethod: params.sourceMethod ?? ContentSourceMethod.PERSONAL_NOTE,
            contentText: params.contentText,
            wordCount: params.contentText.split(/\s+/).length,
            charCount: params.contentText.length,
            metadataJson: null,
            createdAt: now,
            updatedAt: now,
          },
        ]);
      }
      return rec;
    },
  );

  vi.spyOn(resourceRepository, 'createImportedUrlResource').mockImplementation(
    async (params) => {
      const now = new Date();
      const resId = `res_${crypto.randomUUID()}`;
      const rec: ResourceWithRelations = {
        id: resId,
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
        metadataJson: (params.metadataJson as never) ?? null,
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
          id: `src_${resId}`,
          resourceId: resId,
          userId: params.userId,
          ...params.source,
          metadataJson: (params.source.metadataJson as never) ?? null,
          createdAt: now,
          updatedAt: now,
        },
        resourceTranscript: {
          id: `trn_${resId}`,
          resourceId: resId,
          userId: params.userId,
          ...params.transcript,
          segmentsJson: params.transcript.segmentsJson as never,
          createdAt: now,
          updatedAt: now,
        },
        processingJobs: [
          {
            id: `job_${crypto.randomUUID()}`,
            resourceId: resId,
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
      resources.set(resId, rec);
      return rec;
    },
  );

  vi.spyOn(resourceRepository, 'findResourceByIdForUser').mockImplementation(
    async (resourceId, userId) => {
      const r = resources.get(resourceId);
      if (!r || r.userId !== userId || r.deletedAt) return null;
      return r;
    },
  );

  vi.spyOn(resourceRepository, 'listResourcesForUser').mockImplementation(
    async (params) => {
      const list = [...resources.values()].filter((r) => {
        if (r.userId !== params.userId || r.deletedAt) return false;
        if (params.type && r.resourceType !== params.type) return false;
        if (params.status && r.processingStatus !== params.status) return false;
        if (params.folderId && r.folderId !== params.folderId) return false;
        if (
          params.q &&
          !r.title.toLowerCase().includes(params.q.toLowerCase()) &&
          !(r.description ?? '').toLowerCase().includes(params.q.toLowerCase())
        ) {
          return false;
        }
        return true;
      });
      return {
        items: list.slice(params.skip, params.skip + params.take),
        total: list.length,
      };
    },
  );

  vi.spyOn(resourceRepository, 'updateResourceForUser').mockImplementation(
    async (resourceId, userId, data) => {
      const r = resources.get(resourceId);
      if (!r || r.userId !== userId) return null;
      if (data.title !== undefined) r.title = data.title;
      if (data.description !== undefined) r.description = data.description;
      if (data.isBookmarked !== undefined) r.isBookmarked = data.isBookmarked;
      if (data.folderId !== undefined) r.folderId = data.folderId;
      return r;
    },
  );

  vi.spyOn(resourceRepository, 'deleteResourceForUser').mockImplementation(
    async (resourceId, userId) => {
      const r = resources.get(resourceId);
      if (!r || r.userId !== userId) return null;
      resources.delete(resourceId);
      contents.delete(resourceId);
      return r;
    },
  );

  vi.spyOn(resourceRepository, 'markJobState').mockImplementation(
    async (jobId, resourceId, params) => {
      const r = resources.get(resourceId);
      if (!r) return;
      r.processingStatus = params.resourceStatus;
      const job = r.processingJobs.find((j) => j.id === jobId);
      if (job) {
        job.status = params.jobStatus;
        job.stage = params.stage;
        if (params.ocrUsed !== undefined) job.ocrUsed = params.ocrUsed;
        if (params.errorMessage !== undefined)
          job.errorMessage = params.errorMessage;
        if (params.incrementAttempt) job.attemptCount += 1;
      }
    },
  );

  vi.spyOn(resourceRepository, 'replaceExtractedContents').mockImplementation(
    async (resourceId, userId, pages) => {
      const now = new Date();
      contents.set(
        resourceId,
        pages.map((p, i) => ({
          id: `ec_${i}_${crypto.randomUUID()}`,
          resourceId,
          userId,
          pageNumber: p.pageNumber,
          chunkIndex: p.chunkIndex,
          sourceMethod: p.sourceMethod,
          contentText: p.contentText,
          wordCount: p.wordCount,
          charCount: p.charCount,
          metadataJson: null,
          createdAt: now,
          updatedAt: now,
        })),
      );
    },
  );

  vi.spyOn(resourceRepository, 'getExtractedContents').mockImplementation(
    async (resourceId, userId) => {
      return (contents.get(resourceId) ?? []).filter(
        (c) => c.userId === userId,
      );
    },
  );

  vi.spyOn(resourceRepository, 'getLatestProcessingJob').mockImplementation(
    async (resourceId, userId) => {
      const r = resources.get(resourceId);
      if (!r || r.userId !== userId) return null;
      return r.processingJobs[0] ?? null;
    },
  );

  vi.spyOn(resourceRepository, 'createRetryJob').mockImplementation(
    async (resourceId, userId) => {
      const r = resources.get(resourceId)!;
      r.processingStatus = ProcessingStatus.QUEUED;
      const now = new Date();
      const job = {
        id: `job_${crypto.randomUUID()}`,
        resourceId,
        userId,
        status: ProcessingJobStatus.QUEUED,
        stage: 'QUEUED',
        attemptCount: 0,
        ocrUsed: false,
        errorMessage: null,
        startedAt: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      r.processingJobs.unshift(job);
      return job;
    },
  );

  vi.spyOn(resourceRepository, 'createFolderForUser').mockImplementation(
    async (params) => {
      const now = new Date();
      const folder = {
        id: `fld_${crypto.randomUUID()}`,
        userId: params.userId,
        parentFolderId: params.parentFolderId ?? null,
        name: params.name,
        color: params.color ?? null,
        createdAt: now,
        updatedAt: now,
        _count: { resources: 0 },
      };
      folders.set(folder.id, folder);
      return folder;
    },
  );

  vi.spyOn(resourceRepository, 'listFoldersForUser').mockImplementation(
    async (userId) => {
      return [...folders.values()].filter((f) => f.userId === userId);
    },
  );

  return { resources, contents, folders };
}

async function waitForProcessing(
  app: ReturnType<typeof createApp>,
  token: string,
  resourceId: string,
) {
  for (let i = 0; i < 20; i += 1) {
    const res = await request(app)
      .get(`/api/v1/resources/${resourceId}/status`)
      .set('Authorization', `Bearer ${token}`);
    if (
      res.body.data.processingStatus === 'INDEXED' ||
      res.body.data.processingStatus === 'FAILED'
    ) {
      return res.body.data;
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error('Processing timed out');
}

describe('Part 6 — Learning Resource Management, Processing, OCR, URLs & Isolation', () => {
  const studentA = makeStudent('stu_a_001', 'studentA@example.com');
  const studentB = makeStudent('stu_b_002', 'studentB@example.com');
  let tokenA = '';
  let tokenB = '';

  beforeEach(() => {
    vi.restoreAllMocks();
    tokenA = signAccessToken(studentA.id, 'STUDENT' as never).token;
    tokenB = signAccessToken(studentB.id, 'STUDENT' as never).token;
  });

  afterAll(async () => {
    await fs.rm(path.join(RESOURCE_UPLOAD_ROOT, studentA.id), {
      recursive: true,
      force: true,
    });
    await fs.rm(path.join(RESOURCE_UPLOAD_ROOT, studentB.id), {
      recursive: true,
      force: true,
    });
  });

  it('uploads & extracts PDF, DOCX, PPTX, TXT, rejects duplicates, and prepares Part 7 AI content', async () => {
    createResourceStore([studentA, studentB]);
    const app = createApp();

    // 1. TXT Upload & Extraction
    const txtRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Kinematics Summary')
      .field('tags', 'physics,mechanics')
      .attach('file', Buffer.from('Newton second law F = ma.', 'utf8'), {
        filename: 'kinematics.txt',
        contentType: 'text/plain',
      });
    expect(txtRes.status).toBe(201);
    const txtStatus = await waitForProcessing(app, tokenA, txtRes.body.data.id);
    expect(txtStatus.processingStatus).toBe('INDEXED');

    // Duplicate TXT rejected with 409
    const dupRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('Newton second law F = ma.', 'utf8'), {
        filename: 'kinematics-copy.txt',
        contentType: 'text/plain',
      });
    expect(dupRes.status).toBe(409);

    // 2. PDF Upload & Extraction
    const pdfBuffer = buildMinimalPdfBuffer('Faraday Law of Electromagnetic Induction');
    const pdfRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', pdfBuffer, {
        filename: 'electromagnetism.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(201);
    const pdfStatus = await waitForProcessing(app, tokenA, pdfRes.body.data.id);
    expect(pdfStatus.processingStatus).toBe('INDEXED');

    const pdfContent = await request(app)
      .get(`/api/v1/resources/${pdfRes.body.data.id}/content`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(pdfContent.status).toBe(200);
    expect(pdfContent.body.data[0].contentText).toContain('Faraday Law');

    // Part 7 Handoff verification
    const aiCtx = await extractedContentService.getResourceContentForAI(
      studentA.id,
      pdfRes.body.data.id,
    );
    expect(aiCtx.combinedText).toContain('[Page 1]');
    expect(aiCtx.combinedText).toContain('Faraday Law');

    // 3. DOCX Upload & Extraction
    const docxBuffer = await buildMinimalDocxBuffer(
      'Thermodynamics Entropy Revision Notes',
    );
    const docxRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', docxBuffer, {
        filename: 'thermo.docx',
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(docxRes.status).toBe(201);
    const docxStatus = await waitForProcessing(app, tokenA, docxRes.body.data.id);
    expect(docxStatus.processingStatus).toBe('INDEXED');

    // 4. PPTX Upload & Slide Extraction
    const pptxBuffer = await buildMinimalPptxBuffer([
      'Slide 1: Binary Search Trees',
      'Slide 2: AVL Rotations',
    ]);
    const pptxRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', pptxBuffer, {
        filename: 'trees.pptx',
        contentType:
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      });
    expect(pptxRes.status).toBe(201);
    const pptxStatus = await waitForProcessing(app, tokenA, pptxRes.body.data.id);
    expect(pptxStatus.processingStatus).toBe('INDEXED');

    const pptxContent = await request(app)
      .get(`/api/v1/resources/${pptxRes.body.data.id}/content`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(pptxContent.body.data).toHaveLength(2);
    expect(pptxContent.body.data[1].pageNumber).toBe(2);
    expect(pptxContent.body.data[1].contentText).toContain('AVL Rotations');
  });

  it('handles scanned PDFs, image OCR, processing failure & retry, and YouTube URLs', async () => {
    createResourceStore([studentA, studentB]);
    const app = createApp();

    // Scanned PDF (no embedded text layer) reports OCR_REQUIRED clearly
    const blankPdf = buildMinimalPdfBuffer('');
    const scannedPdfRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', blankPdf, {
        filename: 'scanned-notes.pdf',
        contentType: 'application/pdf',
      });
    expect(scannedPdfRes.status).toBe(201);
    const scannedStatus = await waitForProcessing(
      app,
      tokenA,
      scannedPdfRes.body.data.id,
    );
    expect(scannedStatus.processingStatus).toBe('FAILED');
    expect(scannedStatus.job.status).toBe('OCR_REQUIRED');

    // Image OCR (PNG signature)
    vi.spyOn(ocrProvider, 'recognizeImage').mockResolvedValue({
      text: 'Snell Law n1 sin theta1 = n2 sin theta2',
      confidence: 92,
    });
    const fakePng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const imgRes = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', fakePng, {
        filename: 'optics-board.png',
        contentType: 'image/png',
      });
    expect(imgRes.status).toBe(201);
    const imgStatus = await waitForProcessing(app, tokenA, imgRes.body.data.id);
    expect(imgStatus.processingStatus).toBe('INDEXED');
    expect(imgStatus.job.ocrUsed).toBe(true);

    // Extraction failure & retry recovery
    const extractSpy = vi
      .spyOn(extractor, 'extractDocumentContent')
      .mockRejectedValueOnce(new Error('Transient parser failure'))
      .mockResolvedValueOnce({
        pages: [
          {
            pageNumber: 1,
            chunkIndex: 0,
            sourceMethod: ContentSourceMethod.TXT,
            contentText: 'Recovered content after retry',
            wordCount: 4,
            charCount: 29,
          },
        ],
        ocrUsed: false,
      });

    const retryTxt = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('Retry test document', 'utf8'), {
        filename: 'retry.txt',
        contentType: 'text/plain',
      });
    const failedStatus = await waitForProcessing(app, tokenA, retryTxt.body.data.id);
    expect(failedStatus.processingStatus).toBe('FAILED');
    expect(failedStatus.job.errorMessage).toContain('Transient parser failure');

    const retryReq = await request(app)
      .post(`/api/v1/resources/${retryTxt.body.data.id}/retry`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(retryReq.status).toBe(202);
    const recoveredStatus = await waitForProcessing(
      app,
      tokenA,
      retryTxt.body.data.id,
    );
    expect(recoveredStatus.processingStatus).toBe('INDEXED');
    expect(extractSpy).toHaveBeenCalledTimes(2);

    // YouTube URL submission (blocks private SSRF URLs & saves valid YouTube link)
    const ssrfRes = await request(app)
      .post('/api/v1/resources/external')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'http://127.0.0.1:4000/secret' });
    expect(ssrfRes.status).toBe(400);

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: 'MIT Linear Algebra Lecture 1',
            author_name: 'MIT OpenCourseWare',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response('<html></html>', { status: 200 }));
    const ytRes = await request(app)
      .post('/api/v1/resources/external')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ url: 'https://www.youtube.com/watch?v=ZK3O402wf1c' });
    expect(ytRes.status).toBe(201);
    expect(ytRes.body.data.resourceType).toBe('YOUTUBE_LINK');
    expect(ytRes.body.data.title).toBe('MIT Linear Algebra Lecture 1');
  });

  it('enforces student resource privacy isolation, search/filter, download, delete, and path traversal guard', async () => {
    createResourceStore([studentA, studentB]);
    const app = createApp();

    // Path traversal blocked
    expect(() => resolveSafeResourcePath('../secret.txt')).toThrow();

    // Folder + Resource created by Student A
    const folderRes = await request(app)
      .post('/api/v1/folders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Physics Notes' });
    expect(folderRes.status).toBe(201);

    const uploadA = await request(app)
      .post('/api/v1/resources/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Private Quantum Notes')
      .field('folderId', folderRes.body.data.id)
      .attach('file', Buffer.from('Schrodinger equation', 'utf8'), {
        filename: 'quantum.txt',
        contentType: 'text/plain',
      });
    expect(uploadA.status).toBe(201);
    const resourceId = uploadA.body.data.id as string;
    await waitForProcessing(app, tokenA, resourceId);

    // Search & filter for Student A
    const searchA = await request(app)
      .get('/api/v1/resources?q=Quantum&type=TXT')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchA.status).toBe(200);
    expect(searchA.body.data).toHaveLength(1);

    // Student B CANNOT list, view, extract, download, update, or delete Student A's resource
    const listB = await request(app)
      .get('/api/v1/resources')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    expect(
      (
        await request(app)
          .get(`/api/v1/resources/${resourceId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/resources/${resourceId}/content`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(`/api/v1/resources/${resourceId}/download`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/v1/resources/${resourceId}`)
          .set('Authorization', `Bearer ${tokenB}`)
      ).status,
    ).toBe(404);

    // Student A can download and delete their own resource
    const downloadA = await request(app)
      .get(`/api/v1/resources/${resourceId}/download`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(downloadA.status).toBe(200);
    expect(downloadA.text).toContain('Schrodinger equation');

    const deleteA = await request(app)
      .delete(`/api/v1/resources/${resourceId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteA.status).toBe(200);
  });
});
