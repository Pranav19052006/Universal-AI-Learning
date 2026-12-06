export type ExplanationLevel =
  | 'BEGINNER'
  | 'INTERMEDIATE'
  | 'ADVANCED'
  | 'EXAM_FOCUSED';

export type ExplanationStyle =
  | 'SIMPLE'
  | 'EXAM_FOCUSED'
  | 'PRACTICAL'
  | 'COMPARISON'
  | 'STEP_BY_STEP';

export type TutorFollowUpAction =
  | 'STANDARD'
  | 'SIMPLER'
  | 'EXAMPLE'
  | 'ANALOGY'
  | 'MATH_STEPS'
  | 'CODE_EXPLAIN';

export type NoteOutputFormat =
  | 'VERY_SHORT'
  | 'DETAILED'
  | 'CHAPTER_WISE'
  | 'TOPIC_WISE'
  | 'LAST_MINUTE_REVISION'
  | 'IMPORTANT_DEFINITIONS'
  | 'FORMULA_SHEET'
  | 'KEY_CONCEPTS'
  | 'IMPORTANT_DATES_FACTS'
  | 'STEP_BY_STEP';

export type AIQuizQuestionType =
  | 'MCQ_SINGLE'
  | 'MCQ_MULTI'
  | 'TRUE_FALSE'
  | 'FILL_BLANK'
  | 'SHORT_ANSWER'
  | 'DESCRIPTIVE'
  | 'NUMERICAL'
  | 'CODING'
  | 'ASSERTION_REASON'
  | 'MIXED';

export type FlashcardMasteryStatus = 'NEW' | 'KNOWN' | 'REVISION';

export interface AICitation {
  resourceId: string;
  resourceTitle: string;
  pageNumber: number;
  snippet: string;
}

export type NeetDoubtSourceKind = 'CACHED' | 'GEMINI' | 'GROQ' | 'OPENROUTER';

export type NeetSubjectTag =
  | 'PHYSICS'
  | 'CHEMISTRY_PHYSICAL'
  | 'CHEMISTRY_ORGANIC'
  | 'CHEMISTRY_INORGANIC'
  | 'BIOLOGY_BOTANY'
  | 'BIOLOGY_ZOOLOGY'
  | 'GENERAL';

export type NeetDoubtQuestionType =
  | 'PHYSICS_NUMERICAL'
  | 'CHEMISTRY_REACTION'
  | 'ORGANIC_MECHANISM'
  | 'INORGANIC_CONCEPT'
  | 'BIOLOGY_NCERT'
  | 'IMAGE_OCR'
  | 'ASSERTION_REASON'
  | 'MCQ'
  | 'GENERAL';

export interface AIMessageDTO {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  citations: AICitation[];
  modelUsed: string | null;
  sourceKind?: NeetDoubtSourceKind | null;
  isUncertain?: boolean;
  isBookmarked: boolean;
  createdAt: string;
}

export interface AIConversationDTO {
  id: string;
  title: string;
  conversationKind: 'TUTOR' | 'DOCUMENT_CHAT';
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  explanationLevel: ExplanationLevel;
  learningCategory: 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL';
  explanationStyle: ExplanationStyle;
  preferredLanguage: string;
  isSaved: boolean;
  messages?: AIMessageDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface NoteSection {
  id: string;
  heading: string;
  body: string;
  sourceBacked: boolean;
  pageRefs: number[];
}

export interface GeneratedNoteDTO {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  noteFormat: NoteOutputFormat;
  sourceScope: string | null;
  contentMarkdown: string;
  sections: NoteSection[];
  modelUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  nodeType:
    | 'ROOT'
    | 'SUBTOPIC'
    | 'CONCEPT'
    | 'DEFINITION'
    | 'FORMULA'
    | 'EXAMPLE';
  summary?: string;
  formula?: string;
  example?: string;
  relationship?: string;
  children: MindMapNode[];
}

export interface MindMapDTO {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  rootNode: MindMapNode;
  modelUsed: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardDTO {
  id: string;
  deckId: string;
  frontQuestion: string;
  backAnswer: string;
  topicName: string | null;
  subjectName: string | null;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  explanation: string | null;
  sourceReference: string | null;
  masteryStatus: FlashcardMasteryStatus;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string | null;
}

export interface FlashcardDeckDTO {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  title: string;
  description: string | null;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  cardCount: number;
  cards?: FlashcardDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedQuestionDTO {
  id: string;
  questionType: AIQuizQuestionType;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  stem: string;
  options: Array<{ key: string; text: string }> | null;
  correctAnswer: string;
  explanation: string;
  sourceReference: string | null;
  isAiGenerated: true;
  userAnswer: string | null;
  isCorrect: boolean | null;
}

export interface GeneratedQuizDTO {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  examId: string | null;
  topicId: string | null;
  subjectName?: string | null;
  chapterTitle?: string | null;
  title: string;
  questionType: AIQuizQuestionType;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionCount: number;
  timeLimitMinutes?: number;
  positiveMarks?: number;
  negativeMarks?: number;
  isAiGenerated: true;
  lastScore: number | null;
  completedAt: string | null;
  questions?: GeneratedQuestionDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface RevisionItemDTO {
  id: string;
  resourceId: string | null;
  subjectId: string | null;
  topicId: string | null;
  itemType: 'CONCEPT' | 'FORMULA' | 'NOTE' | 'FLASHCARD' | 'WEAK_TOPIC';
  title: string;
  summary: string;
  sourceReference: string | null;
  priorityScore: number;
  status: 'DUE' | 'REVIEWED' | 'MASTERED';
  nextReviewAt: string | null;
  createdAt: string;
}

export type AIProviderId = 'gemini' | 'groq' | 'openrouter';

export interface AIModelOption {
  id: string;
  label: string;
  tier?: 'fast' | 'reasoning' | 'balanced';
  contextWindow?: number;
  isFreeTier?: boolean;
  supportsVision?: boolean;
  inputCostPer1MUsd: number;
  outputCostPer1MUsd: number;
  notes?: string;
}

export interface AIOfficialQuotaSnapshot {
  remainingRequests: number | null;
  limitRequests?: number | null;
  remainingTokens: number | null;
  limitUsd?: number | null;
  remainingUsd?: number | null;
  freeModelRemainingRequests?: number | null;
  resetAt: string | null;
  sourceNote: string;
}

export interface AIProviderDescriptor {
  id: AIProviderId;
  name: string;
  shortName?: string;
  baseUrl?: string;
  configured: boolean;
  enabled: boolean;
  supportsVision?: boolean;
  defaultModel: string;
  reasoningModel?: string;
  models: AIModelOption[];
  connectionStatus: 'CONNECTED' | 'UNCONFIGURED' | 'ERROR' | 'DISABLED';
  lastSuccessfulAt: string | null;
  lastCheckedAt?: string | null;
  lastError: string | null;
  officialRemainingQuota: AIOfficialQuotaSnapshot | null;
}

export interface AIUsageSummaryStats {
  requestsMade: number;
  successfulRequests: number;
  failedRequests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  lastSuccessfulAt: string | null;
}

export interface AIUsageLogEntryDTO {
  id: string;
  provider: AIProviderId;
  feature: string;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

export interface NeetUsageTelemetryDTO {
  cacheHits: number;
  geminiRequests: number;
  groqRequests: number;
  openrouterRequests: number;
  providerErrors: number;
  totalApiErrors: number;
  quotaExhaustedCount: number;
}

export interface AdminAIProviderSettingsCardDTO {
  id: AIProviderId;
  name: string;
  shortName: string;
  enabled: boolean;
  configured: boolean;
  status: 'CONNECTED' | 'UNCONFIGURED' | 'ERROR' | 'DISABLED';
  selectedDefaultProvider: boolean;
  selectedModel: string;
  reasoningModel: string;
  availableModels: AIModelOption[];
  requestsToday: number;
  requestsThisMonth: number;
  inputTokensToday: number;
  outputTokensToday: number;
  estimatedSpendTodayUsd: number;
  estimatedSpendThisMonthUsd: number;
  lastSuccessfulAt: string | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
  quotaStatus: {
    summary: string;
    isQuotaExhausted: boolean;
    remainingRequests: number | null;
    limitRequests: number | null;
    remainingTokens: number | null;
    remainingUsd: number | null;
    resetAt: string | null;
    source: 'PROVIDER_HEADERS' | 'OPENROUTER_KEY_API' | 'NONE';
  };
}

export interface AdminAISettingsOverviewDTO {
  defaultProvider: AIProviderId;
  allowPaidModels: boolean;
  dailyUserRequestLimit: number;
  globalDailyRequestLimit: number;
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  globalRequestsToday: number;
  globalSpendTodayUsd: number;
  globalSpendThisMonthUsd: number;
  isDailyBudgetExceeded: boolean;
  isMonthlyBudgetExceeded: boolean;
  cacheHitsToday: number;
  providers: AdminAIProviderSettingsCardDTO[];
}

export interface AdminUpdateAISettingsPayload {
  defaultProvider?: AIProviderId;
  allowPaidModels?: boolean;
  dailyUserRequestLimit?: number;
  globalDailyRequestLimit?: number;
  dailyBudgetUsd?: number;
  monthlyBudgetUsd?: number;
  providers?: Partial<
    Record<
      AIProviderId,
      {
        enabled?: boolean;
        defaultModel?: string;
        reasoningModel?: string;
      }
    >
  >;
}

export interface AIUsageDashboardDTO {
  activeProvider: AIProviderId;
  activeModel: string;
  providers: AIProviderDescriptor[];
  daily: AIUsageSummaryStats;
  monthly: AIUsageSummaryStats;
  allTime: AIUsageSummaryStats;
  byProvider: Record<AIProviderId, AIUsageSummaryStats>;
  neetTelemetry?: NeetUsageTelemetryDTO;
  recentLogs: AIUsageLogEntryDTO[];
}

export interface AIStatusResponse {
  configured: boolean;
  provider: AIProviderId;
  activeProvider: AIProviderId;
  activeModel: string;
  defaultModel: string;
  reasoningModel: string;
  dailyLimit: number;
  usedToday: number;
  providers: AIProviderDescriptor[];
}

export interface AIProviderTestResultDTO {
  ok: boolean;
  provider: AIProviderId;
  modelUsed: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  replyPreview: string;
  officialRemainingQuota: AIOfficialQuotaSnapshot | null;
}

export type LectureStudyPackOutputKey =
  | 'DETAILED_NOTES'
  | 'SHORT_NOTES'
  | 'REVISION_NOTES'
  | 'FORMULA_SHEET'
  | 'DEFINITIONS'
  | 'MIND_MAP'
  | 'FLASHCARDS'
  | 'NEET_MCQS';

export interface LectureStudyPackItemResultDTO {
  key: LectureStudyPackOutputKey;
  status: 'SUCCESS' | 'FAILED';
  fromCache: boolean;
  modelUsed: string | null;
  errorMessage?: string;
  note?: GeneratedNoteDTO;
  mindMap?: MindMapDTO;
  flashcardDeck?: FlashcardDeckDTO;
  quiz?: GeneratedQuizDTO;
}

export interface LectureStudyPackResponseDTO {
  resourceId: string;
  resourceTitle: string;
  language: string;
  chunkCountProcessed: number;
  uncertainTermsCount: number;
  transcriptionWarningsCount: number;
  items: LectureStudyPackItemResultDTO[];
}
