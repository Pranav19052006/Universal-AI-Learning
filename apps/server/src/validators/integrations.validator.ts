import { z } from 'zod';

const FORBIDDEN_CREDENTIAL_FIELDS = [
  'password',
  'pwPassword',
  'otp',
  'cookie',
  'cookies',
  'bearerToken',
  'accessToken',
  'sessionToken',
] as const;

function rejectCredentialPayload(obj: Record<string, unknown>): boolean {
  return FORBIDDEN_CREDENTIAL_FIELDS.every((key) => !(key in obj));
}

export const validatePwUrlSchema = z
  .object({
    url: z.string().trim().url('Please enter a valid URL including https://'),
  })
  .strict();

export const createBatchSchema = z
  .object({
    batchName: z.string().trim().min(2).max(200),
    batchUrl: z.string().trim().url('Please enter a valid Physics Wallah batch URL'),
    examCategory: z
      .enum(['NEET', 'JEE', 'FOUNDATION', 'BOARDS', 'UPSC', 'GATE', 'CUET', 'OTHER'])
      .default('NEET'),
    courseName: z.string().trim().max(200).optional(),
    startDate: z.string().trim().optional().nullable(),
    endDate: z.string().trim().optional().nullable(),
    subjects: z
      .union([z.array(z.string().trim().min(1).max(120)), z.string()])
      .optional()
      .transform((val) => {
        if (!val) return [];
        const items = Array.isArray(val) ? val : val.split(',');
        return [...new Set(items.map((s) => s.trim()).filter(Boolean))].slice(0, 20);
      }),
    notes: z.string().trim().max(4000).optional(),
  })
  .passthrough()
  .refine((val) => rejectCredentialPayload(val), {
    message:
      'Credentials (passwords, OTPs, cookies, or tokens) must never be sent or stored.',
  });

export const updateBatchSchema = z
  .object({
    batchName: z.string().trim().min(2).max(200).optional(),
    batchUrl: z.string().trim().url().optional(),
    examCategory: z
      .enum(['NEET', 'JEE', 'FOUNDATION', 'BOARDS', 'UPSC', 'GATE', 'CUET', 'OTHER'])
      .optional(),
    startDate: z.string().trim().optional().nullable(),
    endDate: z.string().trim().optional().nullable(),
    status: z.enum(['CONNECTED', 'ARCHIVED', 'DISCONNECTED']).optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
  })
  .strict();

export const createSubjectSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    teacherName: z.string().trim().max(120).optional(),
    colorHex: z.string().trim().max(16).optional(),
  })
  .strict();

export const createChapterSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(4000).optional(),
  })
  .strict();

export const createLectureLinkSchema = z
  .object({
    subjectId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    itemType: z.enum(['LECTURE', 'DPP', 'TEST', 'NOTE']).default('LECTURE'),
    title: z.string().trim().min(2).max(200),
    teacherName: z.string().trim().max(120).optional(),
    externalUrl: z.string().trim().url('Please enter a valid URL'),
    notes: z.string().trim().max(4000).optional(),
    durationMinutes: z.coerce.number().int().min(1).max(1440).optional(),
    isCompleted: z.boolean().optional(),
  })
  .strict()
  .refine((val) => rejectCredentialPayload(val), {
    message:
      'Credentials (passwords, OTPs, cookies, or tokens) must never be sent or stored.',
  });

export const updateLectureLinkSchema = z
  .object({
    isCompleted: z.boolean().optional(),
    title: z.string().trim().min(2).max(200).optional(),
    teacherName: z.string().trim().max(120).nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    durationMinutes: z.coerce.number().int().min(1).max(1440).nullable().optional(),
    lastPositionSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    watchedSeconds: z.coerce.number().int().min(0).max(86400).optional(),
    questionsAttempted: z.coerce.number().int().min(0).max(5000).optional(),
    progressMode: z.enum(['VERIFIED', 'ESTIMATED']).optional(),
  })
  .strict();

export const updateBatchProgressSchema = z
  .object({
    subjectId: z.string().trim().max(36).nullable().optional(),
    chapterId: z.string().trim().max(36).nullable().optional(),
    completedLectures: z.coerce.number().int().min(0).max(5000).optional(),
    totalLectures: z.coerce.number().int().min(0).max(5000).optional(),
    completedDpps: z.coerce.number().int().min(0).max(5000).optional(),
    totalDpps: z.coerce.number().int().min(0).max(5000).optional(),
    completedTests: z.coerce.number().int().min(0).max(1000).optional(),
    totalTests: z.coerce.number().int().min(0).max(1000).optional(),
    studyMinutes: z.coerce.number().int().min(0).max(500000).optional(),
  })
  .strict();

export const importBatchMaterialBodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  subjectId: z.string().trim().max(36).optional(),
  chapterId: z.string().trim().max(36).optional(),
  materialCategory: z
    .enum([
      'PW_PDF_NOTES',
      'DPP_PDF',
      'STUDY_MATERIAL',
      'TRANSCRIPT',
      'PERSONAL_NOTE',
    ])
    .default('PW_PDF_NOTES'),
  contentText: z.string().trim().max(150000).optional(),
  rightsAttested: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === undefined || v === true || v === 'true'),
});
