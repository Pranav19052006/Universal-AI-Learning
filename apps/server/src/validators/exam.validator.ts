import { z } from 'zod';

const idSchema = z.string().trim().min(1).max(64);
const optionalIdSchema = idSchema.optional().nullable();

export const examQuestionTypeEnum = z.enum([
  'MCQ_SINGLE',
  'MCQ_MULTI',
  'ASSERTION_REASON',
  'TRUE_FALSE',
  'MATCH_FOLLOWING',
  'FILL_BLANK',
  'NUMERICAL',
  'INTEGER',
  'SHORT_ANSWER',
  'LONG_ANSWER',
  'DESCRIPTIVE',
  'CODING',
  'SUBJECTIVE',
]);

export const generatorDifficultyModeEnum = z.enum(['EASY', 'MEDIUM', 'HARD', 'MIXED']);

export const generatorSourceModeEnum = z.enum([
  'AI_GENERATED',
  'VERIFIED_PYQ',
  'HYBRID',
]);

export const generatorFocusModeEnum = z.enum([
  'GENERAL',
  'NCERT',
  'CONCEPTUAL_APPLICATION',
  'NUMERICAL_STEPWISE',
  'EXAM_PATTERN',
]);

export const difficultyEnum = z.enum(['EASY', 'MEDIUM', 'HARD']);

export const verificationStatusEnum = z.enum([
  'VERIFIED_PYQ',
  'UNVERIFIED_IMPORTED',
  'AI_GENERATED',
]);

export const dppKindEnum = z.enum([
  'DAILY',
  'CHAPTER_WISE',
  'MIXED_TOPIC',
  'WEAK_TOPIC',
  'REVISION',
]);

export const mockTestKindEnum = z.enum([
  'FULL_LENGTH',
  'SUBJECT_WISE',
  'CHAPTER_WISE',
  'SECTIONAL',
  'CUSTOM',
  'PYQ_PAPER',
  'AI_MOCK',
]);

export const examIdParamSchema = z.object({
  id: idSchema,
});

export const upsertExamConfigBodySchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  category: z.enum(['SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL']),
  conductingBody: z.string().trim().max(160).optional().nullable(),
  syllabusVersion: z.string().trim().max(32).default('1.0'),
  durationMinutes: z.coerce.number().int().min(5).max(360).default(180),
  totalMarks: z.coerce.number().min(1).max(2000).default(100),
  positiveMarks: z.coerce.number().min(0).max(50).default(4),
  negativeMarks: z.coerce.number().min(0).max(50).default(1),
  instructions: z.string().max(4000).optional().nullable(),
  sections: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        subjectId: optionalIdSchema,
        questionCount: z.coerce.number().int().min(1).max(200).default(10),
        positiveMarks: z.coerce.number().min(0).max(50).default(4),
        negativeMarks: z.coerce.number().min(0).max(50).default(1),
        allowedQuestionTypes: z.array(examQuestionTypeEnum).default(['MCQ_SINGLE']),
      }),
    )
    .optional(),
});

export const listQuestionsQuerySchema = z.object({
  examId: idSchema.optional(),
  subjectId: idSchema.optional(),
  chapterId: idSchema.optional(),
  topicId: idSchema.optional(),
  difficulty: difficultyEnum.optional(),
  questionType: examQuestionTypeEnum.optional(),
  isPyq: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  pyqYear: z.coerce.number().int().min(1980).max(2100).optional(),
  verificationStatus: verificationStatusEnum.optional(),
  search: z.string().trim().max(160).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createQuestionBodySchema = z
  .object({
    examId: optionalIdSchema,
    subjectId: optionalIdSchema,
    chapterId: optionalIdSchema,
    topicId: optionalIdSchema,
    subtopic: z.string().trim().max(140).optional().nullable(),
    questionType: examQuestionTypeEnum.default('MCQ_SINGLE'),
    difficulty: difficultyEnum.default('MEDIUM'),
    stemMarkdown: z.string().trim().min(5).max(10000),
    options: z
      .array(
        z.object({
          optionKey: z.string().trim().min(1).max(16),
          optionText: z.string().trim().min(1).max(2000),
          isCorrect: z.boolean().default(false),
        }),
      )
      .default([]),
    correctAnswerKey: z.string().trim().min(1).max(255),
    acceptedAnswers: z.array(z.string().trim().max(255)).optional(),
    explanationMarkdown: z.string().max(10000).optional().nullable(),
    marks: z.coerce.number().min(0).max(50).default(4),
    negativeMarks: z.coerce.number().min(0).max(50).default(1),
    recommendedTimeSeconds: z.coerce.number().int().min(10).max(1800).default(90),
    isPyq: z.boolean().default(false),
    pyqYear: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
    isAiGenerated: z.boolean().default(false),
    verificationStatus: verificationStatusEnum.default('UNVERIFIED_IMPORTED'),
    source: z
      .object({
        sourceName: z.string().trim().min(2).max(180),
        examinationName: z.string().trim().min(2).max(160),
        year: z.coerce.number().int().min(1980).max(2100).optional().nullable(),
        shiftOrPaper: z.string().trim().max(80).optional().nullable(),
        attributionNote: z.string().trim().max(500).optional().nullable(),
        isLicensedOrAuthorized: z.boolean().default(true),
      })
      .optional()
      .nullable(),
  })
  .refine(
    (data) => !(data.isAiGenerated && data.isPyq),
    {
      message: 'AI-generated questions must never be labeled as real PYQs.',
      path: ['isPyq'],
    },
  )
  .refine(
    (data) => !(data.isAiGenerated && data.verificationStatus === 'VERIFIED_PYQ'),
    {
      message: 'AI-generated questions cannot carry VERIFIED_PYQ status.',
      path: ['verificationStatus'],
    },
  );

export const generateDppBodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  dppKind: dppKindEnum.default('DAILY'),
  examId: optionalIdSchema,
  subjectIds: z.array(idSchema).default([]),
  chapterIds: z.array(idSchema).default([]),
  topicPrompt: z.string().trim().max(500).optional(),
  difficulty: difficultyEnum.default('MEDIUM'),
  questionCount: z.coerce.number().int().min(1).max(30).default(5),
  timeLimitMinutes: z.coerce.number().int().min(5).max(120).default(20),
  dailyTargetCount: z.coerce.number().int().min(1).max(100).default(15),
  useAiGeneration: z.boolean().default(false),
});

export const submitDppBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: idSchema,
        answer: z.string().max(5000),
      }),
    )
    .min(1),
});

export const createMockTestBodySchema = z.object({
  examId: idSchema,
  title: z.string().trim().min(2).max(200),
  testKind: mockTestKindEnum.default('CUSTOM'),
  durationMinutes: z.coerce.number().int().min(5).max(360).default(60),
  instructions: z.string().max(4000).optional().nullable(),
  questionIds: z.array(idSchema).optional(),
  subjectId: optionalIdSchema,
  chapterId: optionalIdSchema,
  questionCount: z.coerce.number().int().min(1).max(180).default(10),
  isPyqOnly: z.boolean().default(false),
  useAiMock: z.boolean().default(false),
  topicPrompt: z.string().trim().max(500).optional(),
  sections: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        subjectId: optionalIdSchema,
        questionCount: z.coerce.number().int().min(1).max(100),
        positiveMarks: z.coerce.number().min(0).max(50).default(4),
        negativeMarks: z.coerce.number().min(0).max(50).default(1),
      }),
    )
    .optional(),
});

export const startAttemptBodySchema = z.object({
  mockTestId: optionalIdSchema,
  examId: optionalIdSchema,
  mode: z.enum(['DPP', 'CHAPTER', 'PYQ', 'MOCK']).optional(),
  title: z.string().trim().max(180).optional(),
});

export const saveAttemptResponseBodySchema = z.object({
  questionId: idSchema,
  sectionId: optionalIdSchema,
  selectedAnswer: z.string().max(10000).nullable().optional(),
  isMarkedForReview: z.boolean().optional(),
  timeSpentSeconds: z.coerce.number().int().min(0).max(36000).optional(),
});

export const submitAttemptBodySchema = z.object({
  forceAutoSubmit: z.boolean().optional(),
  responses: z
    .array(
      z.object({
        questionId: idSchema,
        selectedAnswer: z.string().max(10000).nullable(),
        isMarkedForReview: z.boolean().optional(),
        timeSpentSeconds: z.coerce.number().int().min(0).max(36000).optional(),
      }),
    )
    .optional(),
});

export const bookmarkQuestionBodySchema = z.object({
  questionId: idSchema,
  collectionId: optionalIdSchema,
  personalNote: z.string().max(4000).optional().nullable(),
});

export const createCollectionBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(400).optional().nullable(),
});

export const updateIncorrectQuestionBodySchema = z.object({
  mastered: z.boolean().optional(),
  notes: z.string().max(4000).optional().nullable(),
});

export const aiExamQuestionsStructuredSchema = z.object({
  questions: z
    .array(
      z.object({
        questionType: examQuestionTypeEnum.default('MCQ_SINGLE'),
        difficulty: difficultyEnum.default('MEDIUM'),
        stemMarkdown: z.string().min(5),
        options: z
          .array(
            z.object({
              optionKey: z.string().min(1).max(16),
              optionText: z.string().min(1),
              isCorrect: z.boolean().default(false),
            }),
          )
          .default([]),
        correctAnswerKey: z.string().min(1),
        explanationMarkdown: z.string().min(1),
        subtopic: z.string().max(140).optional(),
      }),
    )
    .min(1),
});

export const aiSubjectiveGradeStructuredSchema = z.object({
  scoreAwarded: z.number().min(0),
  feedback: z.string().min(1),
});

export const generateQuestionSetBodySchema = z.object({
  title: z.string().trim().max(200).optional(),
  examId: optionalIdSchema,
  customExamName: z.string().trim().max(160).optional().nullable(),
  subjectName: z.string().trim().min(1).max(160),
  chapters: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  topics: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  questionCount: z.coerce.number().int().min(1).max(100).default(10),
  difficultyMode: generatorDifficultyModeEnum.default('MEDIUM'),
  questionTypes: z.array(examQuestionTypeEnum).min(1).default(['MCQ_SINGLE']),
  sourceMode: generatorSourceModeEnum.default('AI_GENERATED'),
  focusMode: generatorFocusModeEnum.default('GENERAL'),
  resourceId: optionalIdSchema,
  positiveMarks: z.coerce.number().min(0).max(50).default(4),
  negativeMarks: z.coerce.number().min(0).max(50).default(1),
  saveToBank: z.boolean().default(true),
  createPracticeTest: z.boolean().default(false),
});

export const checkQuestionAnswerBodySchema = z.object({
  answer: z.string().max(10000),
  timeSpentSeconds: z.coerce.number().int().min(0).max(3600).optional(),
});

export const reportQuestionBodySchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
