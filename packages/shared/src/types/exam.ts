export type ExamDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type ExamCategory = 'SCHOOL' | 'COLLEGE' | 'COMPETITIVE' | 'PROFESSIONAL';

export type ExamQuestionType =
  | 'MCQ_SINGLE'
  | 'MCQ_MULTI'
  | 'ASSERTION_REASON'
  | 'TRUE_FALSE'
  | 'MATCH_FOLLOWING'
  | 'FILL_BLANK'
  | 'NUMERICAL'
  | 'INTEGER'
  | 'SHORT_ANSWER'
  | 'LONG_ANSWER'
  | 'DESCRIPTIVE'
  | 'CODING'
  | 'SUBJECTIVE';

export type QuestionGeneratorSourceMode =
  | 'AI_GENERATED'
  | 'VERIFIED_PYQ'
  | 'HYBRID'
  | 'USER_IMPORTED'
  | 'MATERIAL_GENERATED';

export type QuestionGeneratorFocusMode =
  | 'GENERAL'
  | 'NCERT'
  | 'CONCEPTUAL_APPLICATION'
  | 'NUMERICAL_STEPWISE'
  | 'EXAM_PATTERN';

export type QuestionGeneratorDifficultyMode = ExamDifficulty | 'MIXED';

export type QuestionVerificationStatus =
  | 'VERIFIED_PYQ'
  | 'UNVERIFIED_IMPORTED'
  | 'AI_GENERATED';

export type DppKind =
  | 'DAILY'
  | 'CHAPTER_WISE'
  | 'MIXED_TOPIC'
  | 'WEAK_TOPIC'
  | 'REVISION';

export type MockTestKind =
  | 'FULL_LENGTH'
  | 'SUBJECT_WISE'
  | 'CHAPTER_WISE'
  | 'SECTIONAL'
  | 'CUSTOM'
  | 'PYQ_PAPER'
  | 'AI_MOCK';

export type ExamTestAttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED'
  | 'EVALUATED';

export interface ExamSectionConfigDTO {
  id: string;
  title: string;
  subjectId: string | null;
  subjectName?: string | null;
  questionCount: number;
  positiveMarks: number;
  negativeMarks: number;
  allowedQuestionTypes: ExamQuestionType[];
  sortOrder: number;
}

export interface ConfigurableExamDTO {
  id: string;
  code: string;
  name: string;
  category: ExamCategory;
  conductingBody: string | null;
  syllabusVersion: string;
  durationMinutes: number;
  totalMarks: number;
  positiveMarks: number;
  negativeMarks: number;
  instructions: string | null;
  distribution: Record<string, unknown> | null;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    weightagePercent: number | null;
  }>;
  sections: ExamSectionConfigDTO[];
}

export interface QuestionOptionDTO {
  id?: string;
  optionKey: string;
  optionText: string;
  isCorrect?: boolean;
}

export interface QuestionSourceDTO {
  sourceName: string;
  examinationName: string;
  year: number | null;
  shiftOrPaper: string | null;
  attributionNote: string | null;
  isLicensedOrAuthorized: boolean;
}

export interface QuestionDTO {
  id: string;
  examId: string | null;
  examName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  chapterId: string | null;
  chapterTitle: string | null;
  topicId: string | null;
  topicTitle: string | null;
  subtopic: string | null;
  customExamName?: string | null;
  customSubjectName?: string | null;
  customChapters?: string[];
  customTopicName?: string | null;
  generationBatchId?: string | null;
  isFlaggedIncorrect?: boolean;
  reportReason?: string | null;
  questionType: ExamQuestionType;
  difficulty: ExamDifficulty;
  stemMarkdown: string;
  options: QuestionOptionDTO[];
  correctAnswerKey?: string;
  acceptedAnswers?: string[];
  explanationMarkdown: string | null;
  marks: number;
  negativeMarks: number;
  recommendedTimeSeconds: number;
  isPyq: boolean;
  pyqYear: number | null;
  isAiGenerated: boolean;
  verificationStatus: QuestionVerificationStatus;
  reviewStatus: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
  source: QuestionSourceDTO | null;
  isBookmarked?: boolean;
  createdAt: string;
}

export interface DailyPracticeQuestionDTO {
  id: string;
  sortOrder: number;
  question: QuestionDTO;
  userAnswer: string | null;
  isCorrect: boolean | null;
  marksAwarded: number | null;
}

export interface DailyPracticeSetDTO {
  id: string;
  title: string;
  dppKind: DppKind;
  examId: string | null;
  examName: string | null;
  difficulty: ExamDifficulty;
  questionCount: number;
  timeLimitMinutes: number;
  dailyTargetCount: number;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  score: number | null;
  maxScore: number | null;
  accuracyPercent: number | null;
  startedAt: string;
  completedAt: string | null;
  items?: DailyPracticeQuestionDTO[];
}

export interface MockTestSectionDTO {
  id: string;
  title: string;
  subjectId: string | null;
  questionCount: number;
  positiveMarks: number;
  negativeMarks: number;
  sortOrder: number;
}

export interface MockTestDTO {
  id: string;
  examId: string;
  examName: string;
  title: string;
  testKind: MockTestKind;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  instructions: string | null;
  isAiGenerated: boolean;
  sections: MockTestSectionDTO[];
  createdAt: string;
}

export interface TestResponseDTO {
  id: string;
  questionId: string;
  sectionId: string | null;
  selectedAnswer: string | null;
  isMarkedForReview: boolean;
  timeSpentSeconds: number;
  isCorrect: boolean | null;
  marksAwarded: number | null;
  aiEstimatedScore: number | null;
  isAiEstimated: boolean;
  evaluationNote: string | null;
}

export interface TopicBreakdownItem {
  topicName: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface SubjectBreakdownItem {
  subjectName: string;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface ChapterBreakdownItem {
  chapterTitle: string;
  correct: number;
  total: number;
  accuracyPercent: number;
}

export interface TestResultReportDTO {
  id: string;
  attemptId: string;
  totalScore: number;
  maxScore: number;
  percentageScore?: number;
  accuracyPercent: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  hasAiEstimatedSubjective: boolean;
  topicBreakdown: TopicBreakdownItem[];
  subjectBreakdown: SubjectBreakdownItem[];
  chapterBreakdown?: ChapterBreakdownItem[];
  weakTopics?: string[];
  recommendedActions?: string[];
  completedAt: string;
}

export interface TestAttemptDTO {
  id: string;
  mockTestId: string | null;
  examId: string;
  examName: string;
  title: string;
  status: ExamTestAttemptStatus;
  configSnapshot: {
    durationMinutes: number;
    totalMarks: number;
    positiveMarks: number;
    negativeMarks: number;
    syllabusVersion: string;
    instructions: string | null;
    sections: Array<{
      id: string;
      title: string;
      positiveMarks: number;
      negativeMarks: number;
    }>;
  };
  startedAt: string;
  endsAt: string;
  submittedAt: string | null;
  totalScore: number | null;
  maxScore: number;
  accuracyPercent: number | null;
  responses: TestResponseDTO[];
  questions?: QuestionDTO[];
  resultReport?: TestResultReportDTO | null;
}

export interface QuestionCollectionDTO {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
  createdAt: string;
}

export interface QuestionBookmarkDTO {
  id: string;
  questionId: string;
  collectionId: string | null;
  personalNote: string | null;
  question: QuestionDTO;
  createdAt: string;
}

export interface IncorrectQuestionDTO {
  id: string;
  questionId: string;
  attemptId: string | null;
  dppSetId: string | null;
  sourceType: 'MOCK_TEST' | 'DPP' | 'PYQ' | 'AI_PRACTICE';
  timesMissed: number;
  lastMissedAt: string;
  mastered: boolean;
  notes: string | null;
  question: QuestionDTO;
}

export interface ExamPerformanceAnalyticsDTO {
  totalTests: number;
  totalDpps: number;
  totalQuestionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredQuestions: number;
  overallAccuracyPercent: number;
  avgTimePerQuestionSeconds: number;
  scoreProgression: Array<{
    attemptId: string;
    title: string;
    scorePercent: number;
    accuracyPercent: number;
    date: string;
  }>;
  subjectPerformance: SubjectBreakdownItem[];
  chapterPerformance: Array<{
    chapterTitle: string;
    correct: number;
    total: number;
    accuracyPercent: number;
  }>;
  topicPerformance: TopicBreakdownItem[];
  strongTopics: string[];
  weakTopics: string[];
  frequentlyIncorrectConcepts: Array<{
    questionId: string;
    stem: string;
    topicName: string;
    timesMissed: number;
  }>;
  comparativeNotice: string;
}

export interface QuestionGenerationBatchDTO {
  id: string;
  title: string;
  examName: string;
  subjectName: string;
  chapters: string[];
  topics: string[];
  difficultyMode: QuestionGeneratorDifficultyMode;
  questionTypes: ExamQuestionType[];
  sourceMode: QuestionGeneratorSourceMode;
  focusMode: QuestionGeneratorFocusMode;
  resourceId: string | null;
  questionCount: number;
  questionIds: string[];
  providerUsed: string | null;
  modelUsed: string | null;
  createdAt: string;
  questions?: QuestionDTO[];
}

export interface QuestionAttemptFeedbackDTO {
  questionId: string;
  isCorrect: boolean | null;
  correctAnswerKey: string;
  acceptedAnswers: string[];
  explanationMarkdown: string | null;
  evaluationNote: string | null;
  addedToMistakeBank: boolean;
}
