import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  AuditStatus,
  ContentSourceMethod,
  ProcessingStatus,
  ResourceType,
} from '@prisma/client';
import type {
  LearningResourceDTO,
  PlatformDetectionResultDTO,
  ProcessingJobStatusValue,
  ProcessingStatusValue,
  ResourceFolderDTO,
  ResourceProcessingJobDTO,
  ResourceTaxonomyOptions,
  ResourceTypeValue,
  SpeechLanguageHint,
  SttProviderId,
  TranscriptSegmentDTO,
  TranscriptionWarningDTO,
  UncertainScientificTermDTO,
} from '@universal-ai-learning/shared';
import { authRepository } from '../../repositories/auth.repository';
import {
  resourceRepository,
  type ResourceWithRelations,
} from '../../repositories/resource.repository';
import { AppError } from '../../utils/AppError';
import {
  inspectAndValidateLectureMediaFile,
  inspectAndValidateUploadedFile,
  resolveSafeResourcePath,
  RESOURCE_UPLOAD_ROOT,
} from '../../utils/storageSecurity';
import { type RequestMeta } from '../auth.service';
import { extractDocumentContent } from './documentExtractor';
import {
  detectPlatformFromUrl,
  inspectExternalResourceUrl,
  parseTranscriptInput,
} from './externalResourceService';
import {
  analyzeTranscriptUncertainty,
  partitionTranscriptForStorage,
  transcribeLectureMedia,
} from './mediaTranscriptionService';
import { resourceProcessingService } from './resourceProcessingService';

export function mapResourceDto(r: ResourceWithRelations): LearningResourceDTO {
  const file = r.files[0];
  const latestJob = r.processingJobs[0];
  const segments = Array.isArray(r.resourceTranscript?.segmentsJson)
    ? (r.resourceTranscript.segmentsJson as unknown as TranscriptSegmentDTO[])
    : [];

  return {
    id: r.id,
    title: r.title,
    description: r.description,
    resourceType: r.resourceType as ResourceTypeValue,
    sourcePlatform: r.sourcePlatform,
    sourceKind: r.sourceKind,
    folderId: r.folderId,
    folderName: r.folder?.name ?? null,
    subjectId: r.subjectId,
    subjectName: r.subject?.name ?? null,
    examId: r.examId,
    examName: r.exam?.name ?? null,
    chapterId: r.chapterId,
    chapterTitle: r.chapter?.title ?? null,
    topicId: r.topicId,
    topicTitle: r.topic?.title ?? null,
    externalUrl: r.externalUrl,
    fileSizeBytes: r.fileSizeBytes,
    mimeType: r.mimeType,
    isBookmarked: r.isBookmarked,
    processingStatus: r.processingStatus as ProcessingStatusValue,
    tags: r.tagLinks.map((link) => link.tag.name),
    metadata:
      r.metadataJson &&
      typeof r.metadataJson === 'object' &&
      !Array.isArray(r.metadataJson)
        ? (r.metadataJson as Record<string, unknown>)
        : null,
    file: file
      ? {
          id: file.id,
          originalFilename: file.originalFilename,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          checksumSha256: file.checksumSha256,
        }
      : null,
    source: r.resourceSource
      ? {
          id: r.resourceSource.id,
          sourceUrl: r.resourceSource.sourceUrl,
          normalizedUrl: r.resourceSource.normalizedUrl,
          platformCode: r.resourceSource.platformCode,
          platformName: r.resourceSource.platformName,
          domain: r.resourceSource.domain,
          lectureType: r.resourceSource.lectureType,
          integrationMode: r.resourceSource.integrationMode,
          videoId: r.resourceSource.videoId,
          playlistId: r.resourceSource.playlistId,
          channelName: r.resourceSource.channelName,
          thumbnailUrl: r.resourceSource.thumbnailUrl,
          accessState: r.resourceSource.accessState,
          officialApiAvailable: r.resourceSource.officialApiAvailable,
          requiresAuth: r.resourceSource.requiresAuth,
          statusNote: r.resourceSource.statusNote,
        }
      : null,
    transcript: r.resourceTranscript
      ? {
          id: r.resourceTranscript.id,
          sourceMethod: r.resourceTranscript.sourceMethod,
          language: r.resourceTranscript.language,
          availabilityStatus: r.resourceTranscript.availabilityStatus,
          availabilityMessage: r.resourceTranscript.availabilityMessage,
          transcriptText: r.resourceTranscript.transcriptText,
          segments,
          wordCount: r.resourceTranscript.wordCount,
          sttProvider: r.resourceTranscript.sttProvider ?? null,
          durationSeconds: r.resourceTranscript.durationSeconds ?? null,
          uncertainTerms: Array.isArray(r.resourceTranscript.uncertainTermsJson)
            ? (r.resourceTranscript
                .uncertainTermsJson as unknown as UncertainScientificTermDTO[])
            : [],
          transcriptionWarnings: Array.isArray(
            r.resourceTranscript.transcriptionWarningsJson,
          )
            ? (r.resourceTranscript
                .transcriptionWarningsJson as unknown as TranscriptionWarningDTO[])
            : [],
          updatedAt: r.resourceTranscript.updatedAt.toISOString(),
        }
      : null,
    latestJob: latestJob
      ? {
          id: latestJob.id,
          status: latestJob.status as ProcessingJobStatusValue,
          stage: latestJob.stage,
          attemptCount: latestJob.attemptCount,
          ocrUsed: latestJob.ocrUsed,
          errorMessage: latestJob.errorMessage,
          startedAt: latestJob.startedAt?.toISOString() ?? null,
          completedAt: latestJob.completedAt?.toISOString() ?? null,
          updatedAt: latestJob.updatedAt.toISOString(),
        }
      : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class ResourceService {
  async uploadFileResource(
    userId: string,
    file: Express.Multer.File | undefined,
    body: {
      title?: string;
      description?: string;
      folderId?: string;
      subjectId?: string;
      examId?: string;
      chapterId?: string;
      topicId?: string;
      tags: string[];
      allowDuplicate?: boolean;
      rightsAttested?: boolean;
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    if (!file || !file.buffer) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Resource file is required');
    }

    const verified = await inspectAndValidateUploadedFile(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    if (!body.allowDuplicate) {
      const duplicate = await resourceRepository.findDuplicateFileByChecksum(
        userId,
        verified.checksumSha256,
      );
      if (duplicate) {
        throw new AppError(
          409,
          'CONFLICT',
          `Duplicate upload detected: "${duplicate.resource.title}" already uses this exact file.`,
          [
            {
              field: 'file',
              issue: `Duplicate of resource ${duplicate.resourceId}`,
            },
          ],
        );
      }
    }

    const safeUserDir = path.join(RESOURCE_UPLOAD_ROOT, userId);
    await fs.mkdir(safeUserDir, { recursive: true });

    const storedFilename = `${crypto.randomUUID()}.${verified.safeExtension}`;
    const relativeStoragePath = `${userId}/${storedFilename}`;
    const absoluteTarget = resolveSafeResourcePath(relativeStoragePath);

    await fs.writeFile(absoluteTarget, file.buffer);

    const derivedTitle =
      body.title?.trim() ||
      path.basename(file.originalname, path.extname(file.originalname)) ||
      'Uploaded Resource';

    const created = await resourceRepository.createFileResourceWithJob({
      userId,
      title: derivedTitle,
      description: body.description,
      resourceType: verified.resourceType,
      folderId: body.folderId,
      subjectId: body.subjectId,
      examId: body.examId,
      chapterId: body.chapterId,
      topicId: body.topicId,
      originalFilename: path.basename(file.originalname).slice(0, 240),
      storedFilename,
      storagePath: relativeStoragePath,
      mimeType: verified.normalizedMimeType,
      sizeBytes: file.size || file.buffer.length,
      checksumSha256: verified.checksumSha256,
      rightsAttested: body.rightsAttested ?? true,
      tags: body.tags,
    });

    const jobId = created.processingJobs[0]?.id;
    if (jobId) {
      resourceProcessingService.enqueue(created.id, userId, jobId);
    }

    await authRepository.recordAuditEvent({
      userId,
      action: 'RESOURCE_UPLOADED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId: created.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: {
        resourceType: verified.resourceType,
        sizeBytes: file.size || file.buffer.length,
      },
    });

    return mapResourceDto(created);
  }

  async createNoteOrBook(
    userId: string,
    body: {
      title: string;
      description?: string;
      resourceType: 'PERSONAL_NOTE' | 'BOOK_REFERENCE';
      contentText?: string;
      author?: string;
      isbnOrEdition?: string;
      folderId?: string | null;
      subjectId?: string | null;
      examId?: string | null;
      chapterId?: string | null;
      topicId?: string | null;
      tags: string[];
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    const type =
      body.resourceType === 'BOOK_REFERENCE'
        ? ResourceType.BOOK_REFERENCE
        : ResourceType.PERSONAL_NOTE;

    const metadata =
      body.author || body.isbnOrEdition
        ? {
            ...(body.author ? { author: body.author } : {}),
            ...(body.isbnOrEdition
              ? { isbnOrEdition: body.isbnOrEdition }
              : {}),
          }
        : undefined;

    const created = await resourceRepository.createNonFileResource({
      userId,
      title: body.title,
      description: body.description,
      resourceType: type,
      folderId: body.folderId,
      subjectId: body.subjectId,
      examId: body.examId,
      chapterId: body.chapterId,
      topicId: body.topicId,
      metadataJson: metadata,
      tags: body.tags,
      contentText: body.contentText,
      sourceMethod: ContentSourceMethod.PERSONAL_NOTE,
    });

    await authRepository.recordAuditEvent({
      userId,
      action: 'RESOURCE_CREATED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId: created.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapResourceDto(created);
  }

  async detectPlatform(url: string): Promise<PlatformDetectionResultDTO> {
    return detectPlatformFromUrl(url);
  }

  async importLectureUrl(
    userId: string,
    body: {
      url: string;
      importMode: 'YOUTUBE_LECTURE' | 'COACHING_BATCH';
      title?: string;
      description?: string;
      folderId?: string | null;
      subjectId?: string | null;
      examId?: string | null;
      chapterId?: string | null;
      topicId?: string | null;
      tags: string[];
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    const inspected = await inspectExternalResourceUrl(
      body.url,
      body.importMode === 'YOUTUBE_LECTURE' ? 'YOUTUBE_LINK' : 'WEBSITE_LINK',
      body.importMode,
    );

    const normalizedUrlCacheKey = crypto
      .createHash('sha256')
      .update(`url:${inspected.normalizedUrl}`)
      .digest('hex');

    let finalTranscriptText = inspected.transcriptText;
    let finalSegments = inspected.transcriptSegments;
    let finalStatus = inspected.transcriptStatus;
    let finalMessage = inspected.transcriptMessage;
    let finalUncertainTerms: UncertainScientificTermDTO[] = [];
    let finalWarnings: TranscriptionWarningDTO[] = [];
    let fromTranscriptCache = false;

    if (finalTranscriptText && finalSegments.length > 0) {
      const analyzed = analyzeTranscriptUncertainty({ segments: finalSegments });
      finalSegments = analyzed.segments;
      finalUncertainTerms = analyzed.uncertainTerms;
      finalWarnings = analyzed.transcriptionWarnings;
      await resourceRepository
        .upsertLectureTranscriptCache({
          cacheKey: normalizedUrlCacheKey,
          sourceKind: 'URL_CAPTIONS',
          normalizedSource: inspected.normalizedUrl,
          language: 'en',
          sttProvider: null,
          durationSeconds: null,
          transcriptText: finalTranscriptText,
          segmentsJson: finalSegments as never,
          uncertainTermsJson: finalUncertainTerms as never,
          transcriptionWarningsJson: finalWarnings as never,
          wordCount: finalTranscriptText.split(/\s+/).filter(Boolean).length,
        })
        .catch(() => {});
    } else if (inspected.accessState === 'PUBLIC') {
      const cached = await resourceRepository.findLectureTranscriptCache(
        normalizedUrlCacheKey,
      );
      if (cached) {
        await resourceRepository
          .recordLectureTranscriptCacheHit(normalizedUrlCacheKey)
          .catch(() => {});
        finalTranscriptText = cached.transcriptText;
        finalSegments = Array.isArray(cached.segmentsJson)
          ? (cached.segmentsJson as unknown as TranscriptSegmentDTO[])
          : [];
        finalUncertainTerms = Array.isArray(cached.uncertainTermsJson)
          ? (cached.uncertainTermsJson as unknown as UncertainScientificTermDTO[])
          : [];
        finalWarnings = Array.isArray(cached.transcriptionWarningsJson)
          ? (cached.transcriptionWarningsJson as unknown as TranscriptionWarningDTO[])
          : [];
        finalStatus = 'RETRIEVED';
        finalMessage = `Loaded cached transcript (${finalSegments.length} timestamped segments).`;
        fromTranscriptCache = true;
      }
    }

    const extractedPages =
      finalSegments.length > 0
        ? partitionTranscriptForStorage(finalSegments, ContentSourceMethod.TRANSCRIPT)
        : undefined;

    const created = await resourceRepository.createImportedUrlResource({
      userId,
      title: body.title?.trim() || inspected.suggestedTitle,
      description: body.description?.trim() || inspected.description || null,
      resourceType: inspected.resourceType,
      sourcePlatform: inspected.platformCode,
      sourceKind: inspected.lectureType,
      externalUrl: inspected.normalizedUrl,
      folderId: body.folderId,
      subjectId: body.subjectId,
      examId: body.examId,
      chapterId: body.chapterId,
      topicId: body.topicId,
      metadataJson: {
        ...inspected.metadata,
        fromCache: fromTranscriptCache,
      } as never,
      tags: body.tags,
      source: {
        sourceUrl: body.url,
        normalizedUrl: inspected.normalizedUrl,
        platformCode: inspected.platformCode,
        platformName: inspected.platformName,
        domain: inspected.domain,
        lectureType: inspected.lectureType,
        integrationMode: inspected.integrationMode,
        videoId: inspected.videoId,
        playlistId: inspected.playlistId,
        channelName: inspected.channelName,
        thumbnailUrl: inspected.thumbnailUrl,
        accessState: inspected.accessState,
        officialApiAvailable: inspected.officialApiAvailable,
        requiresAuth: inspected.requiresAuth,
        statusNote: finalMessage,
        metadataJson: inspected.metadata as never,
      },
      transcript: {
        sourceMethod:
          inspected.platformCode === 'YOUTUBE' ? 'AUTO_CAPTIONS' : 'PUBLIC_HTML',
        language: 'en',
        availabilityStatus: finalStatus,
        availabilityMessage: finalMessage,
        transcriptText: finalTranscriptText,
        segmentsJson: finalSegments as never,
        wordCount: finalTranscriptText
          ? finalTranscriptText.split(/\s+/).filter(Boolean).length
          : 0,
        uncertainTermsJson: finalUncertainTerms as never,
        transcriptionWarningsJson: finalWarnings as never,
      },
      extractedPages,
    });

    await authRepository.recordAuditEvent({
      userId,
      action: 'LECTURE_URL_IMPORTED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId: created.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: {
        platformCode: inspected.platformCode,
        accessState: inspected.accessState,
        transcriptStatus: finalStatus,
      },
    });

    const dto = mapResourceDto(created);
    if (dto.transcript) {
      dto.transcript.fromCache = fromTranscriptCache;
    }
    return dto;
  }

  async uploadTranscriptOrPdfSupplement(
    userId: string,
    resourceId: string,
    file: Express.Multer.File | undefined,
    body: { transcriptText?: string; language?: string },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    const existing = await resourceRepository.findResourceByIdForUser(resourceId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    const language = body.language ?? 'en';

    if (file && file.buffer && file.buffer.length > 0) {
      const isPdf =
        file.buffer.length >= 5 &&
        file.buffer.subarray(0, 5).toString('ascii') === '%PDF-';

      if (isPdf) {
        const extracted = await extractDocumentContent(ResourceType.PDF, file.buffer);
        if (extracted.pages.length === 0) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            extracted.requiresManualOcrNotice ??
              'Uploaded PDF did not contain readable text layers.',
          );
        }
        const combined = extracted.pages.map((p) => p.contentText).join('\n\n');
        const updated = await resourceRepository.upsertTranscriptAndContents({
          resourceId,
          userId,
          sourceMethod: 'EXTRACTED_PDF',
          language,
          availabilityStatus: 'UPLOADED',
          availabilityMessage: `Indexed ${extracted.pages.length} readable PDF page(s) as lecture notes/transcript.`,
          transcriptText: combined,
          segmentsJson: extracted.pages.map((p) => ({
            startSeconds: (p.pageNumber - 1) * 60,
            label: `Page ${p.pageNumber}`,
            text: p.contentText.slice(0, 500),
          })) as never,
          wordCount: combined.split(/\s+/).filter(Boolean).length,
          pages: extracted.pages,
        });
        await authRepository.recordAuditEvent({
          userId,
          action: 'LECTURE_PDF_SUPPLEMENT_UPLOADED',
          resourceType: 'LEARNING_RESOURCE',
          resourceId,
          status: AuditStatus.SUCCESS,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return mapResourceDto(updated);
      }

      const text = file.buffer.toString('utf8').replace(/\0/g, '').trim();
      if (!text) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded transcript file is empty');
      }
      const parsed = parseTranscriptInput(text);
      const analyzed = analyzeTranscriptUncertainty({ segments: parsed.segments });
      const pages = partitionTranscriptForStorage(
        analyzed.segments,
        ContentSourceMethod.TRANSCRIPT,
      );
      const updated = await resourceRepository.upsertTranscriptAndContents({
        resourceId,
        userId,
        sourceMethod: 'MANUAL_UPLOAD',
        language,
        availabilityStatus: 'UPLOADED',
        availabilityMessage: `Uploaded transcript file (${file.originalname}) with ${analyzed.segments.length} segments across ${pages.length} indexed chunk(s).`,
        transcriptText: parsed.formattedText,
        segmentsJson: analyzed.segments as never,
        wordCount: parsed.wordCount,
        uncertainTermsJson: analyzed.uncertainTerms as never,
        transcriptionWarningsJson: analyzed.transcriptionWarnings as never,
        pages,
      });
      return mapResourceDto(updated);
    }

    const rawText = body.transcriptText?.trim() ?? '';
    if (!rawText) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide transcript text or upload a .txt, .vtt, .srt, or .pdf file',
      );
    }

    const parsed = parseTranscriptInput(rawText);
    const analyzed = analyzeTranscriptUncertainty({ segments: parsed.segments });
    const pages = partitionTranscriptForStorage(
      analyzed.segments,
      ContentSourceMethod.TRANSCRIPT,
    );
    const updated = await resourceRepository.upsertTranscriptAndContents({
      resourceId,
      userId,
      sourceMethod: 'MANUAL_UPLOAD',
      language,
      availabilityStatus: 'UPLOADED',
      availabilityMessage: `Manual transcript saved (${analyzed.segments.length} timestamped sections across ${pages.length} chunk(s)).`,
      transcriptText: parsed.formattedText,
      segmentsJson: analyzed.segments as never,
      wordCount: parsed.wordCount,
      uncertainTermsJson: analyzed.uncertainTerms as never,
      transcriptionWarningsJson: analyzed.transcriptionWarnings as never,
      pages,
    });
    return mapResourceDto(updated);
  }

  async transcribeAndAttachMedia(
    userId: string,
    resourceId: string,
    file: Express.Multer.File | undefined,
    body: {
      languageHint?: SpeechLanguageHint;
      sttProvider?: SttProviderId;
      forceRetranscribe?: boolean;
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    const existing = await resourceRepository.findResourceByIdForUser(resourceId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Upload an audio (MP3, WAV, M4A, WebM) or video (MP4, WebM) file to transcribe.',
      );
    }

    const sttResult = await transcribeLectureMedia({
      userId,
      buffer: file.buffer,
      filename: file.originalname,
      declaredMimeType: file.mimetype,
      languageHint: body.languageHint ?? 'auto',
      sttProvider: body.sttProvider ?? 'auto',
      forceRetranscribe: body.forceRetranscribe,
    });

    const updated = await resourceRepository.upsertTranscriptAndContents({
      resourceId,
      userId,
      sourceMethod: `STT_${sttResult.sttProviderUsed.toUpperCase()}`,
      language: sttResult.languageDetected,
      availabilityStatus: 'UPLOADED',
      availabilityMessage: `${sttResult.fromCache ? 'Cached ' : ''}${sttResult.mediaKind} transcribed via ${sttResult.sttProviderUsed} (${sttResult.segments.length} timestamped segments, ${sttResult.pages.length} chunks).`,
      transcriptText: sttResult.formattedText,
      segmentsJson: sttResult.segments as never,
      wordCount: sttResult.wordCount,
      mediaChecksumSha256: sttResult.checksumSha256,
      sttProvider: sttResult.sttProviderUsed,
      durationSeconds: sttResult.durationSeconds,
      uncertainTermsJson: sttResult.uncertainTerms as never,
      transcriptionWarningsJson: sttResult.transcriptionWarnings as never,
      pages: sttResult.pages,
    });

    await authRepository.recordAuditEvent({
      userId,
      action: 'LECTURE_MEDIA_TRANSCRIBED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: {
        mediaKind: sttResult.mediaKind,
        sttProvider: sttResult.sttProviderUsed,
        fromCache: sttResult.fromCache,
        wordCount: sttResult.wordCount,
      },
    });

    const dto = mapResourceDto(updated);
    if (dto.transcript) {
      dto.transcript.fromCache = sttResult.fromCache;
    }
    return dto;
  }

  async uploadLectureMediaResource(
    userId: string,
    file: Express.Multer.File | undefined,
    body: {
      title?: string;
      description?: string;
      folderId?: string;
      subjectId?: string;
      examId?: string;
      chapterId?: string;
      topicId?: string;
      tags: string[];
      languageHint?: SpeechLanguageHint;
      sttProvider?: SttProviderId;
      forceRetranscribe?: boolean;
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Upload a lecture audio (MP3, WAV, M4A) or video (MP4, WebM) file.',
      );
    }

    const media = inspectAndValidateLectureMediaFile(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    const sttResult = await transcribeLectureMedia({
      userId,
      buffer: file.buffer,
      filename: file.originalname,
      declaredMimeType: file.mimetype,
      languageHint: body.languageHint ?? 'auto',
      sttProvider: body.sttProvider ?? 'auto',
      forceRetranscribe: body.forceRetranscribe,
    });

    const storedFilename = `${crypto.randomUUID()}.${media.safeExtension}`;
    const userRelativeDir = userId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const relativeStoragePath = path.posix.join(userRelativeDir, storedFilename);
    const absoluteTargetPath = resolveSafeResourcePath(relativeStoragePath);
    await fs.mkdir(path.dirname(absoluteTargetPath), { recursive: true });
    await fs.writeFile(absoluteTargetPath, file.buffer);

    const fallbackTitle =
      path.basename(file.originalname, path.extname(file.originalname)).trim() ||
      `Recorded Lecture (${media.mediaKind})`;
    const title = body.title?.trim() || fallbackTitle;

    const created = await resourceRepository.createMediaResourceWithTranscript({
      userId,
      title,
      description: body.description,
      resourceType: media.resourceType,
      folderId: body.folderId,
      subjectId: body.subjectId,
      examId: body.examId,
      chapterId: body.chapterId,
      topicId: body.topicId,
      originalFilename: path.basename(file.originalname),
      storedFilename,
      storagePath: relativeStoragePath,
      mimeType: media.normalizedMimeType,
      sizeBytes: file.buffer.length,
      checksumSha256: media.checksumSha256,
      tags: body.tags,
      transcript: {
        sourceMethod: `STT_${sttResult.sttProviderUsed.toUpperCase()}`,
        language: sttResult.languageDetected,
        availabilityStatus: 'UPLOADED',
        availabilityMessage: `${sttResult.fromCache ? 'Cached ' : ''}${sttResult.mediaKind} transcribed via ${sttResult.sttProviderUsed} (${sttResult.segments.length} timestamped segments, ${sttResult.pages.length} chunks).`,
        transcriptText: sttResult.formattedText,
        segmentsJson: sttResult.segments as never,
        wordCount: sttResult.wordCount,
        mediaChecksumSha256: sttResult.checksumSha256,
        sttProvider: sttResult.sttProviderUsed,
        durationSeconds: sttResult.durationSeconds,
        uncertainTermsJson: sttResult.uncertainTerms as never,
        transcriptionWarningsJson: sttResult.transcriptionWarnings as never,
      },
      pages: sttResult.pages,
    });

    await authRepository.recordAuditEvent({
      userId,
      action: 'LECTURE_MEDIA_UPLOADED_AND_TRANSCRIBED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId: created.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: {
        mediaKind: sttResult.mediaKind,
        sttProvider: sttResult.sttProviderUsed,
        fromCache: sttResult.fromCache,
      },
    });

    const dto = mapResourceDto(created);
    if (dto.transcript) {
      dto.transcript.fromCache = sttResult.fromCache;
    }
    return dto;
  }

  async createExternalLink(
    userId: string,
    body: {
      url: string;
      title?: string;
      description?: string;
      resourceType?: 'YOUTUBE_LINK' | 'WEBSITE_LINK';
      folderId?: string | null;
      subjectId?: string | null;
      examId?: string | null;
      chapterId?: string | null;
      topicId?: string | null;
      tags: string[];
    },
    meta: RequestMeta,
  ): Promise<LearningResourceDTO> {
    const inspected = await inspectExternalResourceUrl(
      body.url,
      body.resourceType,
    );

    const created = await resourceRepository.createImportedUrlResource({
      userId,
      title: body.title?.trim() || inspected.suggestedTitle,
      description: body.description?.trim() || inspected.description || undefined,
      resourceType: inspected.resourceType,
      sourcePlatform: inspected.platformCode,
      sourceKind: inspected.lectureType,
      externalUrl: inspected.normalizedUrl,
      folderId: body.folderId,
      subjectId: body.subjectId,
      examId: body.examId,
      chapterId: body.chapterId,
      topicId: body.topicId,
      metadataJson: inspected.metadata as never,
      tags: body.tags,
      source: {
        sourceUrl: body.url,
        normalizedUrl: inspected.normalizedUrl,
        platformCode: inspected.platformCode,
        platformName: inspected.platformName,
        domain: inspected.domain,
        lectureType: inspected.lectureType,
        integrationMode: inspected.integrationMode,
        videoId: inspected.videoId,
        playlistId: inspected.playlistId,
        channelName: inspected.channelName,
        thumbnailUrl: inspected.thumbnailUrl,
        accessState: inspected.accessState,
        officialApiAvailable: inspected.officialApiAvailable,
        requiresAuth: inspected.requiresAuth,
        statusNote: inspected.transcriptMessage,
        metadataJson: inspected.metadata as never,
      },
      transcript: {
        sourceMethod:
          inspected.platformCode === 'YOUTUBE' ? 'AUTO_CAPTIONS' : 'PUBLIC_HTML',
        language: 'en',
        availabilityStatus: inspected.transcriptStatus,
        availabilityMessage: inspected.transcriptMessage,
        transcriptText: inspected.transcriptText,
        segmentsJson: inspected.transcriptSegments as never,
        wordCount: inspected.transcriptText
          ? inspected.transcriptText.split(/\s+/).filter(Boolean).length
          : 0,
      },
    });

    await authRepository.recordAuditEvent({
      userId,
      action: 'EXTERNAL_RESOURCE_ADDED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId: created.id,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapResourceDto(created);
  }

  async listResources(
    userId: string,
    filters: {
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
      page: number;
      limit: number;
    },
  ): Promise<{ items: LearningResourceDTO[]; total: number }> {
    const skip = (filters.page - 1) * filters.limit;
    const { items, total } = await resourceRepository.listResourcesForUser({
      userId,
      q: filters.q,
      type: filters.type,
      platform: filters.platform,
      status: filters.status,
      folderId: filters.folderId,
      subjectId: filters.subjectId,
      examId: filters.examId,
      chapterId: filters.chapterId,
      topicId: filters.topicId,
      tag: filters.tag,
      bookmarked: filters.bookmarked,
      skip,
      take: filters.limit,
    });

    return {
      items: items.map(mapResourceDto),
      total,
    };
  }

  async getResource(
    userId: string,
    resourceId: string,
  ): Promise<LearningResourceDTO> {
    const found = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!found) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }
    return mapResourceDto(found);
  }

  async updateResource(
    userId: string,
    resourceId: string,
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
  ): Promise<LearningResourceDTO> {
    const updated = await resourceRepository.updateResourceForUser(
      resourceId,
      userId,
      data,
    );
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }
    return mapResourceDto(updated);
  }

  async deleteResource(
    userId: string,
    resourceId: string,
    meta: RequestMeta,
  ): Promise<{ deleted: true; id: string }> {
    const deleted = await resourceRepository.deleteResourceForUser(
      resourceId,
      userId,
    );
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }

    for (const f of deleted.files) {
      try {
        const abs = resolveSafeResourcePath(f.storagePath);
        await fs.unlink(abs);
      } catch {
        // Ignore missing disk file on cleanup
      }
    }

    await authRepository.recordAuditEvent({
      userId,
      action: 'RESOURCE_DELETED',
      resourceType: 'LEARNING_RESOURCE',
      resourceId,
      status: AuditStatus.SUCCESS,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { deleted: true, id: resourceId };
  }

  async getProcessingStatus(
    userId: string,
    resourceId: string,
  ): Promise<{
    processingStatus: ProcessingStatusValue;
    job: ResourceProcessingJobDTO | null;
  }> {
    const resource = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }
    const job = await resourceRepository.getLatestProcessingJob(
      resourceId,
      userId,
    );
    return {
      processingStatus: resource.processingStatus as ProcessingStatusValue,
      job: job
        ? {
            id: job.id,
            status: job.status as ProcessingJobStatusValue,
            stage: job.stage,
            attemptCount: job.attemptCount,
            ocrUsed: job.ocrUsed,
            errorMessage: job.errorMessage,
            startedAt: job.startedAt?.toISOString() ?? null,
            completedAt: job.completedAt?.toISOString() ?? null,
            updatedAt: job.updatedAt.toISOString(),
          }
        : null,
    };
  }

  async retryProcessing(
    userId: string,
    resourceId: string,
  ): Promise<ResourceProcessingJobDTO> {
    const resource = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!resource) {
      throw new AppError(404, 'NOT_FOUND', 'Learning resource not found');
    }
    if (!resource.files[0]) {
      if (resource.externalUrl) {
        const inspected = await inspectExternalResourceUrl(resource.externalUrl);
        const updated = await resourceRepository.upsertTranscriptAndContents({
          resourceId,
          userId,
          sourceMethod:
            inspected.platformCode === 'YOUTUBE' ? 'AUTO_CAPTIONS' : 'PUBLIC_HTML',
          language: 'en',
          availabilityStatus: inspected.transcriptStatus,
          availabilityMessage: inspected.transcriptMessage,
          transcriptText: inspected.transcriptText,
          segmentsJson: inspected.transcriptSegments as never,
          wordCount: inspected.transcriptText
            ? inspected.transcriptText.split(/\s+/).filter(Boolean).length
            : 0,
          pages: inspected.transcriptText
            ? [
                {
                  pageNumber: 1,
                  chunkIndex: 0,
                  sourceMethod: ContentSourceMethod.TRANSCRIPT,
                  contentText: inspected.transcriptText,
                  wordCount: inspected.transcriptText.split(/\s+/).filter(Boolean).length,
                  charCount: inspected.transcriptText.length,
                },
              ]
            : [],
        });
        const job = updated.processingJobs[0]!;
        return {
          id: job.id,
          status: job.status as ProcessingJobStatusValue,
          stage: job.stage,
          attemptCount: job.attemptCount,
          ocrUsed: job.ocrUsed,
          errorMessage: job.errorMessage,
          startedAt: job.startedAt?.toISOString() ?? null,
          completedAt: job.completedAt?.toISOString() ?? null,
          updatedAt: job.updatedAt.toISOString(),
        };
      }

      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Only uploaded file or external URL resources can be reprocessed',
      );
    }

    const job = await resourceRepository.createRetryJob(resourceId, userId);
    resourceProcessingService.enqueue(resourceId, userId, job.id);

    return {
      id: job.id,
      status: job.status as ProcessingJobStatusValue,
      stage: job.stage,
      attemptCount: job.attemptCount,
      ocrUsed: job.ocrUsed,
      errorMessage: job.errorMessage,
      startedAt: job.startedAt?.toISOString() ?? null,
      completedAt: job.completedAt?.toISOString() ?? null,
      updatedAt: job.updatedAt.toISOString(),
    };
  }

  async getDownloadTarget(userId: string, resourceId: string) {
    const resource = await resourceRepository.findResourceByIdForUser(
      resourceId,
      userId,
    );
    if (!resource || !resource.files[0]) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'Downloadable file not found for this resource',
      );
    }

    const file = resource.files[0];
    const absolutePath = resolveSafeResourcePath(file.storagePath);
    try {
      await fs.access(absolutePath);
    } catch {
      throw new AppError(
        404,
        'NOT_FOUND',
        'Stored file is missing from server storage',
      );
    }

    return {
      absolutePath,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
    };
  }

  async listFolders(userId: string): Promise<ResourceFolderDTO[]> {
    const folders = await resourceRepository.listFoldersForUser(userId);
    return folders.map((f) => ({
      id: f.id,
      name: f.name,
      color: f.color,
      parentFolderId: f.parentFolderId,
      resourceCount: f._count.resources,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    }));
  }

  async createFolder(
    userId: string,
    data: { name: string; color?: string; parentFolderId?: string | null },
  ): Promise<ResourceFolderDTO> {
    const f = await resourceRepository.createFolderForUser({
      userId,
      name: data.name,
      color: data.color,
      parentFolderId: data.parentFolderId,
    });
    return {
      id: f.id,
      name: f.name,
      color: f.color,
      parentFolderId: f.parentFolderId,
      resourceCount: f._count.resources,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    };
  }

  async updateFolder(
    userId: string,
    folderId: string,
    data: { name?: string; color?: string | null },
  ): Promise<ResourceFolderDTO> {
    const f = await resourceRepository.updateFolderForUser(
      folderId,
      userId,
      data,
    );
    if (!f) {
      throw new AppError(404, 'NOT_FOUND', 'Folder not found');
    }
    return {
      id: f.id,
      name: f.name,
      color: f.color,
      parentFolderId: f.parentFolderId,
      resourceCount: f._count.resources,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    };
  }

  async deleteFolder(
    userId: string,
    folderId: string,
  ): Promise<{ deleted: true; id: string }> {
    const deleted = await resourceRepository.deleteFolderForUser(
      folderId,
      userId,
    );
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Folder not found');
    }
    return { deleted: true, id: folderId };
  }

  async getTaxonomy(): Promise<ResourceTaxonomyOptions> {
    return resourceRepository.getTaxonomyOptions();
  }
}

export const resourceService = new ResourceService();
