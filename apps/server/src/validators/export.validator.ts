import { z } from 'zod';

export const exportFormatEnum = z.enum(['PDF', 'PPTX', 'DOCX']);
export const exportTypeEnum = z.enum([
  'FULL_CHAPTER_NOTES',
  'SHORT_NOTES',
  'REVISION_NOTES',
  'FORMULA_SHEET',
  'MIND_MAP',
  'FLASHCARDS',
  'PRACTICE_QUESTIONS',
  'MCQ_QUESTION_PAPER',
  'MOCK_EXAM_PAPER',
  'ANSWER_KEY_SOLUTIONS',
]);

export const exportRequestBodySchema = z.object({
  exportType: exportTypeEnum,
  format: exportFormatEnum.default('PDF'),
  sourceId: z.string().trim().min(1).max(64).nullable().optional(),
  title: z.string().trim().min(1).max(220).optional(),
  chapterTitle: z.string().trim().min(1).max(180).optional(),
  subjectName: z.string().trim().min(1).max(120).optional(),
  exportDate: z.string().trim().max(30).optional(),
  pageSize: z.literal('A4').default('A4'),
  pageOrientation: z.enum(['PORTRAIT', 'LANDSCAPE']).default('PORTRAIT'),
  layoutMode: z.enum(['COMPACT', 'DETAILED']).default('DETAILED'),
  includeDiagrams: z.boolean().default(true),
  includeTables: z.boolean().default(true),
  includeFormulas: z.boolean().default(true),
  includePageNumbers: z.boolean().default(true),
  includeToc: z.boolean().default(true),
  includeAnswerKey: z.boolean().default(false),
});

export const exportIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
});
