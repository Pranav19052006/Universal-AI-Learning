import { ProcessingStatus, ResourceType } from '@prisma/client';
import { z } from 'zod';

const tagsInputSchema = z
  .union([z.array(z.string().trim().min(1).max(40)), z.string()])
  .optional()
  .transform((val) => {
    if (!val) return [];
    const list = Array.isArray(val) ? val : val.split(',');
    return [...new Set(list.map((s) => s.trim()).filter(Boolean))].slice(0, 15);
  });

export const uploadResourceBodySchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  folderId: z.string().trim().max(64).optional(),
  subjectId: z.string().trim().max(64).optional(),
  examId: z.string().trim().max(64).optional(),
  chapterId: z.string().trim().max(64).optional(),
  topicId: z.string().trim().max(64).optional(),
  tags: tagsInputSchema,
  allowDuplicate: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
  rightsAttested: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === undefined || v === true || v === 'true'),
});

export const createNoteOrBookSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(2000).optional(),
    resourceType: z
      .enum(['PERSONAL_NOTE', 'BOOK_REFERENCE'])
      .default('PERSONAL_NOTE'),
    contentText: z.string().trim().max(100000).optional(),
    author: z.string().trim().max(160).optional(),
    isbnOrEdition: z.string().trim().max(80).optional(),
    folderId: z.string().trim().max(36).nullable().optional(),
    subjectId: z.string().trim().max(36).nullable().optional(),
    examId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    topicId: z.string().trim().max(36).nullable().optional(),
    tags: tagsInputSchema,
  })
  .strict();

export const createExternalResourceSchema = z
  .object({
    url: z.string().trim().url('Please enter a valid URL (including https://)'),
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    resourceType: z.enum(['YOUTUBE_LINK', 'WEBSITE_LINK']).optional(),
    folderId: z.string().trim().max(36).nullable().optional(),
    subjectId: z.string().trim().max(36).nullable().optional(),
    examId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    topicId: z.string().trim().max(36).nullable().optional(),
    tags: tagsInputSchema,
  })
  .strict();

export const detectPlatformSchema = z
  .object({
    url: z.string().trim().url('Please enter a valid lecture URL (including https://)'),
  })
  .strict();

export const importLectureUrlSchema = z
  .object({
    url: z.string().trim().url('Please enter a valid lecture URL (including https://)'),
    importMode: z.enum(['YOUTUBE_LECTURE', 'COACHING_BATCH']).default('YOUTUBE_LECTURE'),
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    folderId: z.string().trim().max(36).nullable().optional(),
    subjectId: z.string().trim().max(36).nullable().optional(),
    examId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    topicId: z.string().trim().max(36).nullable().optional(),
    tags: tagsInputSchema,
  })
  .strict();

export const uploadTranscriptBodySchema = z.object({
  transcriptText: z.string().trim().max(250000).optional(),
  language: z.string().trim().min(2).max(16).default('en'),
});

export const transcribeMediaBodySchema = z.object({
  languageHint: z.enum(['auto', 'en', 'hi', 'hinglish']).default('auto'),
  sttProvider: z
    .enum(['auto', 'groq_whisper', 'gemini'])
    .default('auto'),
  forceRetranscribe: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
});

export const uploadLectureMediaBodySchema = transcribeMediaBodySchema.extend({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  folderId: z.string().trim().max(64).optional(),
  subjectId: z.string().trim().max(64).optional(),
  examId: z.string().trim().max(64).optional(),
  chapterId: z.string().trim().max(64).optional(),
  topicId: z.string().trim().max(64).optional(),
  tags: tagsInputSchema,
});

export const updateResourceSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    folderId: z.string().trim().max(36).nullable().optional(),
    subjectId: z.string().trim().max(36).nullable().optional(),
    examId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    topicId: z.string().trim().max(36).nullable().optional(),
    isBookmarked: z.boolean().optional(),
    tags: tagsInputSchema.optional(),
  })
  .strict();

export const listResourcesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  type: z.nativeEnum(ResourceType).optional(),
  platform: z.string().trim().max(80).optional(),
  status: z.nativeEnum(ProcessingStatus).optional(),
  folderId: z.string().trim().max(36).optional(),
  subjectId: z.string().trim().max(36).optional(),
  examId: z.string().trim().max(36).optional(),
  chapterId: z.string().trim().max(36).optional(),
  topicId: z.string().trim().max(36).optional(),
  tag: z.string().trim().max(64).optional(),
  bookmarked: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === 'true' ? true : v === 'false' ? false : undefined)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createFolderSchema = z
  .object({
    name: z.string().trim().min(1, 'Folder name is required').max(120),
    color: z.string().trim().max(24).optional(),
    parentFolderId: z.string().trim().max(36).nullable().optional(),
  })
  .strict();

export const updateFolderSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    color: z.string().trim().max(24).nullable().optional(),
  })
  .strict();

export const startLectureTimerBodySchema = z
  .object({
    totalDurationSeconds: z.coerce.number().int().min(1).max(86400),
    startPositionSeconds: z.coerce.number().int().min(0).max(86400).default(0),
    selectedTimerSeconds: z.coerce.number().int().min(1).max(86400),
  })
  .strict();

export const updateLectureTimerBodySchema = z
  .object({
    totalDurationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    lastPositionSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    selectedTimerSeconds: z.coerce.number().int().min(1).max(86400).optional(),
    remainingTimerSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    actualStudySeconds: z.coerce.number().int().min(0).max(86400).optional(),
    status: z
      .enum(['IDLE', 'RUNNING', 'PAUSED', 'COMPLETED', 'STOPPED', 'EXPIRED'])
      .optional(),
    lectureCompleted: z.boolean().optional(),
  })
  .strict();

export const lectureTimerSessionParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
  sessionId: z.string().trim().min(1).max(64),
});
