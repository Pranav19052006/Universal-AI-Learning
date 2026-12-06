import { z } from 'zod';

const idSchema = z.string().trim().min(1).max(64);
const optionalIdSchema = idSchema.optional().nullable();

export const explanationLevelEnum = z.enum([
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'EXAM_FOCUSED',
]);

export const learningCategoryEnum = z.enum([
  'SCHOOL',
  'COLLEGE',
  'COMPETITIVE',
  'PROFESSIONAL',
]);

export const explanationStyleEnum = z.enum([
  'SIMPLE',
  'EXAM_FOCUSED',
  'PRACTICAL',
  'COMPARISON',
  'STEP_BY_STEP',
]);

export const tutorFollowUpActionEnum = z.enum([
  'STANDARD',
  'SIMPLER',
  'EXAMPLE',
  'ANALOGY',
  'MATH_STEPS',
  'CODE_EXPLAIN',
]);

export const noteFormatEnum = z.enum([
  'VERY_SHORT',
  'DETAILED',
  'CHAPTER_WISE',
  'TOPIC_WISE',
  'LAST_MINUTE_REVISION',
  'IMPORTANT_DEFINITIONS',
  'FORMULA_SHEET',
  'KEY_CONCEPTS',
  'IMPORTANT_DATES_FACTS',
  'STEP_BY_STEP',
]);

export const aiQuizQuestionTypeEnum = z.enum([
  'MCQ_SINGLE',
  'MCQ_MULTI',
  'TRUE_FALSE',
  'FILL_BLANK',
  'SHORT_ANSWER',
  'DESCRIPTIVE',
  'NUMERICAL',
  'CODING',
  'ASSERTION_REASON',
  'MIXED',
]);

export const difficultyEnum = z.enum(['EASY', 'MEDIUM', 'HARD']);

export const flashcardMasteryEnum = z.enum(['NEW', 'KNOWN', 'REVISION']);

export const revisionItemStatusEnum = z.enum(['DUE', 'REVIEWED', 'MASTERED']);

// ---------------------------------------------------------------------------
// Request Validators
// ---------------------------------------------------------------------------

export const aiIdParamSchema = z.object({
  id: idSchema,
});

export const neetSubjectTagEnum = z.enum([
  'PHYSICS',
  'CHEMISTRY_PHYSICAL',
  'CHEMISTRY_ORGANIC',
  'CHEMISTRY_INORGANIC',
  'BIOLOGY_BOTANY',
  'BIOLOGY_ZOOLOGY',
  'GENERAL',
]);

export const neetQuestionTypeEnum = z.enum([
  'PHYSICS_NUMERICAL',
  'CHEMISTRY_REACTION',
  'ORGANIC_MECHANISM',
  'INORGANIC_CONCEPT',
  'BIOLOGY_NCERT',
  'IMAGE_OCR',
  'ASSERTION_REASON',
  'MCQ',
  'GENERAL',
]);

export const tutorAskBodySchema = z.object({
  conversationId: optionalIdSchema,
  question: z.string().trim().min(2).max(4000),
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  examId: optionalIdSchema,
  topicId: optionalIdSchema,
  subjectTag: neetSubjectTagEnum.default('GENERAL'),
  questionTypeTag: neetQuestionTypeEnum.default('GENERAL'),
  explanationLevel: explanationLevelEnum.default('INTERMEDIATE'),
  learningCategory: learningCategoryEnum.default('COMPETITIVE'),
  explanationStyle: explanationStyleEnum.default('STEP_BY_STEP'),
  followUpAction: tutorFollowUpActionEnum.default('STANDARD'),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
  saveConversation: z.boolean().optional(),
  regenerate: z.boolean().optional(),
});

export const aiProviderIdEnum = z.enum(['gemini', 'groq', 'openrouter']);

export const adminUpdateAISettingsBodySchema = z
  .object({
    defaultProvider: aiProviderIdEnum.optional(),
    allowPaidModels: z.boolean().optional(),
    dailyUserRequestLimit: z.coerce.number().int().min(1).max(10000).optional(),
    globalDailyRequestLimit: z.coerce.number().int().min(1).max(100000).optional(),
    dailyBudgetUsd: z.coerce.number().min(0).max(10000).optional(),
    monthlyBudgetUsd: z.coerce.number().min(0).max(50000).optional(),
    providers: z
      .object({
        gemini: z
          .object({
            enabled: z.boolean().optional(),
            defaultModel: z.string().trim().min(1).max(80).optional(),
            reasoningModel: z.string().trim().min(1).max(80).optional(),
          })
          .strict()
          .optional(),
        groq: z
          .object({
            enabled: z.boolean().optional(),
            defaultModel: z.string().trim().min(1).max(80).optional(),
            reasoningModel: z.string().trim().min(1).max(80).optional(),
          })
          .strict()
          .optional(),
        openrouter: z
          .object({
            enabled: z.boolean().optional(),
            defaultModel: z.string().trim().min(1).max(80).optional(),
            reasoningModel: z.string().trim().min(1).max(80).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const tutorListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  kind: z.enum(['TUTOR', 'DOCUMENT_CHAT']).optional(),
  savedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const toggleSavedConversationBodySchema = z.object({
  isSaved: z.boolean(),
});

export const bookmarkMessageBodySchema = z.object({
  isBookmarked: z.boolean(),
});

export const generateNoteBodySchema = z.object({
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  examId: optionalIdSchema,
  topicId: optionalIdSchema,
  title: z.string().trim().min(2).max(200).optional(),
  topicPrompt: z.string().trim().min(2).max(1500).optional(),
  noteFormat: noteFormatEnum.default('DETAILED'),
  sourceScope: z.string().trim().max(120).optional(),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
  forceRegenerate: z.boolean().optional(),
});

export const lectureStudyPackBodySchema = z.object({
  resourceId: z.string().trim().min(1).max(64),
  outputs: z
    .array(
      z.enum([
        'DETAILED_NOTES',
        'SHORT_NOTES',
        'REVISION_NOTES',
        'FORMULA_SHEET',
        'DEFINITIONS',
        'MIND_MAP',
        'FLASHCARDS',
        'NEET_MCQS',
      ]),
    )
    .min(1)
    .max(8)
    .default([
      'DETAILED_NOTES',
      'SHORT_NOTES',
      'REVISION_NOTES',
      'FORMULA_SHEET',
      'DEFINITIONS',
      'MIND_MAP',
      'FLASHCARDS',
      'NEET_MCQS',
    ]),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
  forceRegenerate: z.boolean().optional(),
});

export const updateNoteBodySchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  contentMarkdown: z.string().trim().min(1).max(100000).optional(),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        heading: z.string().trim().min(1).max(200),
        body: z.string().trim().min(1).max(25000),
        sourceBacked: z.boolean().default(true),
        pageRefs: z.array(z.number().int().min(1)).default([]),
      }),
    )
    .optional(),
});

export const regenerateNoteSectionBodySchema = z.object({
  sectionId: z.string().trim().min(1).max(64),
  instruction: z.string().trim().max(600).optional(),
});

export const generateMindMapBodySchema = z.object({
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  examId: optionalIdSchema,
  topicId: optionalIdSchema,
  title: z.string().trim().min(2).max(200).optional(),
  topicPrompt: z.string().trim().min(2).max(1500).optional(),
  maxDepth: z.coerce.number().int().min(2).max(5).default(3),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
});

export const regenerateMindMapBranchBodySchema = z.object({
  nodeId: z.string().trim().min(1).max(64),
  instruction: z.string().trim().max(600).optional(),
});

export const generateFlashcardsBodySchema = z.object({
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  examId: optionalIdSchema,
  topicId: optionalIdSchema,
  title: z.string().trim().min(2).max(200).optional(),
  topicPrompt: z.string().trim().min(2).max(1500).optional(),
  cardCount: z.coerce.number().int().min(3).max(25).default(8),
  difficulty: difficultyEnum.default('MEDIUM'),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
});

export const updateFlashcardMasteryBodySchema = z.object({
  masteryStatus: flashcardMasteryEnum,
  quality: z.coerce.number().int().min(0).max(5).optional(),
});

export const generateQuizBodySchema = z.object({
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  examId: optionalIdSchema,
  topicId: optionalIdSchema,
  title: z.string().trim().min(2).max(200).optional(),
  topicPrompt: z.string().trim().min(2).max(1500).optional(),
  subjectName: z.string().trim().min(1).max(120).optional(),
  chapterTitle: z.string().trim().min(1).max(180).optional(),
  questionType: aiQuizQuestionTypeEnum.default('MIXED'),
  difficulty: difficultyEnum.default('MEDIUM'),
  questionCount: z.coerce.number().int().min(1).max(30).default(5),
  timeLimitMinutes: z.coerce.number().int().min(1).max(180).optional(),
  positiveMarks: z.coerce.number().min(0.25).max(20).optional(),
  negativeMarks: z.coerce.number().min(0).max(10).optional(),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
});

export const submitQuizBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: idSchema,
        answer: z.string().max(5000),
      }),
    )
    .min(1),
});

export const documentChatAskBodySchema = z.object({
  conversationId: optionalIdSchema,
  resourceIds: z.array(idSchema).min(1).max(5),
  question: z.string().trim().min(2).max(4000),
  preferredLanguage: z.string().trim().min(2).max(40).default('English'),
});

export const generateRevisionBodySchema = z.object({
  resourceId: optionalIdSchema,
  subjectId: optionalIdSchema,
  topicId: optionalIdSchema,
  focusTopic: z.string().trim().max(300).optional(),
});

export const updateRevisionItemBodySchema = z.object({
  status: revisionItemStatusEnum,
});

// ---------------------------------------------------------------------------
// Structured Output Schemas (Verified against Gemini JSON responses)
// ---------------------------------------------------------------------------

export const noteSectionStructuredSchema = z.object({
  id: z.string().min(1).max(64),
  heading: z.string().min(1).max(200),
  body: z.string().min(1),
  sourceBacked: z.boolean().default(true),
  pageRefs: z.array(z.number().int().min(1)).default([]),
});

export const generatedNoteStructuredSchema = z.object({
  title: z.string().min(1).max(200),
  sections: z.array(noteSectionStructuredSchema).min(1),
});

export const regeneratedSectionStructuredSchema = z.object({
  heading: z.string().min(1).max(200),
  body: z.string().min(1),
  pageRefs: z.array(z.number().int().min(1)).default([]),
});

export interface MindMapNodeValidated {
  id: string;
  label: string;
  nodeType: 'ROOT' | 'SUBTOPIC' | 'CONCEPT' | 'DEFINITION' | 'FORMULA' | 'EXAMPLE';
  summary?: string;
  formula?: string;
  example?: string;
  relationship?: string;
  children: MindMapNodeValidated[];
}

export const mindMapNodeStructuredSchema: z.ZodType<
  MindMapNodeValidated,
  z.ZodTypeDef,
  unknown
> = z.lazy(() =>
  z.object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(160),
    nodeType: z
      .enum(['ROOT', 'SUBTOPIC', 'CONCEPT', 'DEFINITION', 'FORMULA', 'EXAMPLE'])
      .default('CONCEPT'),
    summary: z.string().optional(),
    formula: z.string().optional(),
    example: z.string().optional(),
    relationship: z.string().optional(),
    children: z.array(mindMapNodeStructuredSchema).default([]),
  }),
);

export const mindMapStructuredSchema = z.object({
  title: z.string().min(1).max(200),
  rootNode: mindMapNodeStructuredSchema,
});

export const flashcardsStructuredSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  cards: z
    .array(
      z.object({
        frontQuestion: z.string().min(1),
        backAnswer: z.string().min(1),
        topicName: z.string().max(120).optional(),
        subjectName: z.string().max(120).optional(),
        difficulty: difficultyEnum.default('MEDIUM'),
        explanation: z.string().optional(),
        sourceReference: z.string().max(255).optional(),
      }),
    )
    .min(1),
});

export const quizStructuredSchema = z.object({
  title: z.string().min(1).max(200),
  questions: z
    .array(
      z.object({
        questionType: aiQuizQuestionTypeEnum,
        difficulty: difficultyEnum.default('MEDIUM'),
        stem: z.string().min(1),
        options: z
          .array(
            z.object({
              key: z.string().min(1).max(16),
              text: z.string().min(1),
            }),
          )
          .nullable()
          .optional(),
        correctAnswer: z.string().min(1),
        explanation: z.string().min(1),
        sourceReference: z.string().max(255).optional(),
      }),
    )
    .min(1),
});

export const ragAnswerStructuredSchema = z.object({
  answer: z.string().min(1),
  insufficientSource: z.boolean().default(false),
  citations: z
    .array(
      z.object({
        resourceId: z.string().min(1),
        resourceTitle: z.string().min(1),
        pageNumber: z.number().int().min(1),
        snippet: z.string().min(1).max(400),
      }),
    )
    .default([]),
});

export const revisionSuggestionsStructuredSchema = z.object({
  items: z
    .array(
      z.object({
        itemType: z
          .enum(['CONCEPT', 'FORMULA', 'NOTE', 'FLASHCARD', 'WEAK_TOPIC'])
          .default('CONCEPT'),
        title: z.string().min(1).max(200),
        summary: z.string().min(1),
        sourceReference: z.string().max(255).optional(),
        priorityScore: z.number().int().min(1).max(100).default(70),
      }),
    )
    .min(1),
});

export const prepareWeeklyTestBodySchema = z
  .object({
    studiedTopics: z.array(z.string().trim().min(1).max(120)).min(1).max(25),
    weakTopics: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
    mistakeSummaries: z.array(z.string().trim().min(1).max(300)).max(15).optional().default([]),
    resourceIds: z.array(z.string().trim().min(1).max(64)).max(5).optional().default([]),
    questionCount: z.number().int().min(3).max(20).default(8),
    preferredLanguage: z.string().trim().min(2).max(60).default('English'),
  })
  .strict();

// provider enum declared earlier for schema reuse

export const updateAiPreferencesBodySchema = z
  .object({
    provider: aiProviderIdEnum,
    model: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const testAiProviderBodySchema = z
  .object({
    provider: aiProviderIdEnum.optional(),
    model: z.string().trim().min(1).max(80).optional(),
  })
  .strict();
