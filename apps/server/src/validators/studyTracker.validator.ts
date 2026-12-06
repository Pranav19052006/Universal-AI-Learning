import { z } from 'zod';

export const logActivityBodySchema = z.object({
  minutes: z.coerce.number().int().min(1).max(720),
  subject: z.string().trim().min(1).max(120).optional(),
  topic: z.string().trim().min(1).max(180).optional(),
  activityType: z
    .enum([
      'LEARN_CONCEPT',
      'WATCH_LECTURE',
      'READ_NOTES',
      'SOLVE_PRACTICE',
      'COMPLETE_DPP',
      'TAKE_MOCK_TEST',
      'REVISE_CHAPTER',
      'REVIEW_MISTAKES',
    ])
    .optional(),
});

export const logLectureBodySchema = z.object({
  resourceId: z.string().trim().min(1).max(64).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(120).optional(),
  topic: z.string().trim().min(1).max(200).optional(),
  sourceUrl: z.string().trim().max(1000).nullable().optional(),
  minutes: z.coerce.number().int().min(1).max(600).default(45),
});

export const createMistakesBodySchema = z.object({
  items: z
    .array(
      z.object({
        topic: z.string().trim().min(1).max(200),
        subject: z.string().trim().min(1).max(120).default('General'),
        prompt: z.string().trim().min(1).max(4000),
        yourAnswer: z.string().trim().max(500).default('Skipped'),
        correctAnswer: z.string().trim().min(1).max(500),
        explanation: z.string().trim().max(4000).nullable().optional(),
      }),
    )
    .min(1)
    .max(50),
});

export const createSyllabusBodySchema = z.object({
  subject: z.string().trim().min(1).max(120),
  chapter: z.string().trim().min(1).max(180).default('Core'),
  topic: z.string().trim().min(1).max(180),
});

export const createWeeklyTestResultBodySchema = z.object({
  title: z.string().trim().min(1).max(220),
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  topicsTested: z.array(z.string().trim().min(1).max(180)).min(1).max(30),
  weakTopics: z.array(z.string().trim().min(1).max(180)).max(30).default([]),
  totalQuestions: z.coerce.number().int().min(1).max(200),
  correctCount: z.coerce.number().int().min(0).max(200),
  accuracyPercent: z.coerce.number().int().min(0).max(100),
});

export const createRevisionBodySchema = z.object({
  topic: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(120).default('General'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const trackerItemParamsSchema = z.object({
  id: z.string().trim().min(1).max(64),
});
