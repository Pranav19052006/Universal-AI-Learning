import { z } from 'zod';

const idSchema = z.string().trim().min(1).max(64);
const optionalIdSchema = idSchema.optional().nullable();

export const plannerIdParamSchema = z.object({
  id: idSchema,
});

export const goalCategoryEnum = z.enum([
  'SCHOOL',
  'COLLEGE',
  'COMPETITIVE',
  'PROFESSIONAL',
]);

export const preferredSlotEnum = z.enum([
  'MORNING',
  'AFTERNOON',
  'EVENING',
  'NIGHT',
  'FLEXIBLE',
]);

export const studyPlanKindEnum = z.enum([
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'EXAM_PREP',
  'CHAPTER_SCHEDULE',
  'REVISION_SCHEDULE',
  'MOCK_SCHEDULE',
]);

export const activityTypeEnum = z.enum([
  'LEARN_CONCEPT',
  'WATCH_LECTURE',
  'READ_NOTES',
  'SOLVE_PRACTICE',
  'COMPLETE_DPP',
  'TAKE_MOCK_TEST',
  'REVISE_CHAPTER',
  'REVIEW_MISTAKES',
]);

export const taskStatusEnum = z.enum([
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'MISSED',
  'RESCHEDULED',
]);

export const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const syllabusStatusEnum = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
  'NEEDS_REVISION',
]);

export const revisionRatingEnum = z.enum(['AGAIN', 'DIFFICULT', 'GOOD', 'EASY']);

export const revisionSourceKindEnum = z.enum([
  'FLASHCARD',
  'INCORRECT_QUESTION',
  'BOOKMARK',
  'WEAK_TOPIC',
  'MANUAL',
]);

export const createOrUpdateGoalBodySchema = z.object({
  goalId: optionalIdSchema,
  goalCategory: goalCategoryEnum.default('COMPETITIVE'),
  educationLevel: z.string().trim().min(2).max(120),
  courseOrDegree: z.string().trim().min(2).max(140),
  examId: optionalIdSchema,
  targetTitle: z.string().trim().min(2).max(180),
  examDate: z.string().optional().nullable(),
  targetScore: z.string().trim().max(80).optional().nullable(),
  subjects: z.array(z.string().trim().min(1).max(120)).min(1).max(25),
  completedChapters: z.array(z.string().trim().min(1).max(180)).default([]),
  pendingChapters: z.array(z.string().trim().min(1).max(180)).default([]),
  strongSubjects: z.array(z.string().trim().min(1).max(120)).default([]),
  weakSubjects: z.array(z.string().trim().min(1).max(120)).default([]),
  skillTags: z.array(z.string().trim().min(1).max(80)).default([]),
});

export const upsertAvailabilityBodySchema = z.object({
  dailyStudyHours: z.coerce.number().min(0.5).max(16),
  preferredSlot: preferredSlotEnum.default('EVENING'),
  preferredStartTime: z.string().trim().max(8).optional().nullable(),
  weeklyHolidays: z.array(z.string().trim().max(16)).default(['SUNDAY']),
  unavailableDates: z.array(z.string().trim().max(24)).default([]),
});

export const generateStudyPlanBodySchema = z.object({
  goalId: optionalIdSchema,
  examId: optionalIdSchema,
  title: z.string().trim().min(2).max(180).optional(),
  planKind: studyPlanKindEnum.default('WEEKLY'),
  startDate: z.string().optional(),
  daysCount: z.coerce.number().int().min(1).max(30).default(7),
  useAiSuggestions: z.boolean().default(false),
});

export const updatePlanTaskBodySchema = z.object({
  status: taskStatusEnum.optional(),
  scheduledDate: z.string().optional(),
  estimatedMinutes: z.coerce.number().int().min(5).max(480).optional(),
  priority: priorityEnum.optional(),
  focusRating: z.coerce.number().int().min(1).max(5).optional(),
  sessionNotes: z.string().max(1000).optional(),
});

export const logStudySessionBodySchema = z.object({
  planTaskId: optionalIdSchema,
  subjectName: z.string().trim().min(1).max(120),
  topicTitle: z.string().trim().min(1).max(180),
  activityType: activityTypeEnum.default('LEARN_CONCEPT'),
  durationMinutes: z.coerce.number().int().min(1).max(600),
  focusRating: z.coerce.number().int().min(1).max(5).optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export const updateSyllabusProgressBodySchema = z.object({
  subjectName: z.string().trim().min(1).max(120),
  chapterTitle: z.string().trim().min(1).max(180),
  topicTitle: z.string().trim().min(1).max(180),
  status: syllabusStatusEnum,
  selfDifficulty: z.coerce.number().int().min(1).max(5).optional(),
});

export const createMilestoneBodySchema = z.object({
  goalId: idSchema,
  title: z.string().trim().min(2).max(160),
  targetDate: z.string().min(4),
  isCompleted: z.boolean().optional(),
});

export const adaptiveRescheduleBodySchema = z.object({
  planId: idSchema,
  confirmApply: z.boolean().default(false),
  reasonOverride: z.string().max(250).optional(),
});

export const scheduleRevisionBodySchema = z.object({
  sourceKind: revisionSourceKindEnum.default('MANUAL'),
  sourceRefId: z.string().trim().min(1).max(64).optional(),
  title: z.string().trim().min(2).max(200),
  subjectName: z.string().trim().max(120).optional().nullable(),
  topicName: z.string().trim().max(180).optional().nullable(),
  dueInDays: z.coerce.number().int().min(0).max(90).default(0),
});

export const rateRevisionBodySchema = z.object({
  rating: revisionRatingEnum,
  notes: z.string().max(400).optional().nullable(),
});

export const studyAssistantAskBodySchema = z.object({
  question: z.string().trim().min(2).max(2000),
  useAi: z.boolean().default(true),
});

export const aiStudyPlanSuggestionsSchema = z.object({
  explanation: z.string().min(1),
  tasks: z
    .array(
      z.object({
        subjectName: z.string().min(1),
        chapterTitle: z.string().optional(),
        topicTitle: z.string().min(1),
        activityType: activityTypeEnum.default('LEARN_CONCEPT'),
        estimatedMinutes: z.number().int().min(15).max(180).default(45),
        priority: priorityEnum.default('MEDIUM'),
      }),
    )
    .min(1),
});

export const aiStudyAssistantStructuredSchema = z.object({
  answerMarkdown: z.string().min(1),
  recommendations: z
    .array(
      z.object({
        title: z.string().min(1),
        actionType: activityTypeEnum.default('REVISE_CHAPTER'),
        estimatedMinutes: z.number().int().min(10).max(180).default(30),
      }),
    )
    .default([]),
});
