import type {
  ConfigurableExamDTO,
  DailyPracticeSetDTO,
  DppKind,
  ExamDifficulty,
  ExamPerformanceAnalyticsDTO,
  ExamQuestionType,
  IncorrectQuestionDTO,
  MockTestDTO,
  MockTestKind,
  QuestionBookmarkDTO,
  QuestionCollectionDTO,
  QuestionDTO,
  QuestionVerificationStatus,
  TestAttemptDTO,
  TestResponseDTO,
} from '@universal-ai-learning/shared';
import { apiRequest } from './apiClient';

export const examApi = {
  // Configurable Exams
  listConfigs: (category?: string, search?: string) => {
    const qs = new URLSearchParams();
    if (category) qs.set('category', category);
    if (search) qs.set('search', search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ exams: ConfigurableExamDTO[] }>(`/exams/configs${suffix}`);
  },
  getConfig: (id: string) =>
    apiRequest<{ exam: ConfigurableExamDTO }>(`/exams/configs/${id}`),

  // Question Bank & PYQ
  listQuestions: (params?: {
    examId?: string;
    difficulty?: ExamDifficulty;
    questionType?: ExamQuestionType;
    isPyq?: boolean;
    pyqYear?: number;
    verificationStatus?: QuestionVerificationStatus;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.examId) qs.set('examId', params.examId);
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.questionType) qs.set('questionType', params.questionType);
    if (params?.isPyq !== undefined) qs.set('isPyq', String(params.isPyq));
    if (params?.pyqYear) qs.set('pyqYear', String(params.pyqYear));
    if (params?.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<QuestionDTO[]>(`/exams/questions${suffix}`);
  },

  createQuestion: (payload: {
    examId?: string | null;
    subtopic?: string | null;
    questionType: ExamQuestionType;
    difficulty: ExamDifficulty;
    stemMarkdown: string;
    options: Array<{ optionKey: string; optionText: string; isCorrect: boolean }>;
    correctAnswerKey: string;
    explanationMarkdown?: string | null;
    marks?: number;
    negativeMarks?: number;
    isPyq?: boolean;
    pyqYear?: number | null;
    isAiGenerated?: boolean;
    verificationStatus?: QuestionVerificationStatus;
    source?: {
      sourceName: string;
      examinationName: string;
      year?: number | null;
      shiftOrPaper?: string | null;
      attributionNote?: string | null;
      isLicensedOrAuthorized: boolean;
    } | null;
  }) =>
    apiRequest<{ question: QuestionDTO }>('/exams/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // DPP
  generateDpp: (payload: {
    title?: string;
    dppKind: DppKind;
    examId?: string | null;
    topicPrompt?: string;
    difficulty?: ExamDifficulty;
    questionCount?: number;
    timeLimitMinutes?: number;
    dailyTargetCount?: number;
    useAiGeneration?: boolean;
  }) =>
    apiRequest<{ dpp: DailyPracticeSetDTO }>('/exams/dpp/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listDpps: () => apiRequest<{ dpps: DailyPracticeSetDTO[] }>('/exams/dpp'),
  getDpp: (id: string) => apiRequest<{ dpp: DailyPracticeSetDTO }>(`/exams/dpp/${id}`),
  submitDpp: (id: string, answers: Array<{ questionId: string; answer: string }>) =>
    apiRequest<{ dpp: DailyPracticeSetDTO }>(`/exams/dpp/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  // Mock Tests & Timed CBT Attempts
  listMockTests: (examId?: string, testKind?: MockTestKind) => {
    const qs = new URLSearchParams();
    if (examId) qs.set('examId', examId);
    if (testKind) qs.set('testKind', testKind);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ mockTests: MockTestDTO[] }>(`/exams/mock-tests${suffix}`);
  },

  createMockTest: (payload: {
    examId: string;
    title: string;
    testKind: MockTestKind;
    durationMinutes: number;
    questionCount?: number;
    isPyqOnly?: boolean;
    useAiMock?: boolean;
    topicPrompt?: string;
  }) =>
    apiRequest<{ mockTest: MockTestDTO }>('/exams/mock-tests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startAttempt: (payload: {
    mockTestId?: string | null;
    examId?: string | null;
    mode?: 'DPP' | 'CHAPTER' | 'PYQ' | 'MOCK';
    title?: string;
  }) =>
    apiRequest<{ attempt: TestAttemptDTO }>('/exams/attempts/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listAttempts: () => apiRequest<{ attempts: TestAttemptDTO[] }>('/exams/attempts'),
  getAttempt: (id: string) =>
    apiRequest<{ attempt: TestAttemptDTO }>(`/exams/attempts/${id}`),

  saveResponse: (
    attemptId: string,
    payload: {
      questionId: string;
      selectedAnswer?: string | null;
      isMarkedForReview?: boolean;
      timeSpentSeconds?: number;
    },
  ) =>
    apiRequest<{ response?: TestResponseDTO; autoSubmittedAttempt?: TestAttemptDTO }>(
      `/exams/attempts/${attemptId}/responses`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  submitAttempt: (
    attemptId: string,
    payload?: {
      forceAutoSubmit?: boolean;
      responses?: Array<{
        questionId: string;
        selectedAnswer: string | null;
        isMarkedForReview?: boolean;
        timeSpentSeconds?: number;
      }>;
    },
  ) =>
    apiRequest<{ attempt: TestAttemptDTO }>(`/exams/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  // Bookmarks, Collections, Incorrect Questions & Analytics
  listCollections: () =>
    apiRequest<{ collections: QuestionCollectionDTO[] }>('/exams/collections'),
  createCollection: (name: string, description?: string) =>
    apiRequest<{ collection: QuestionCollectionDTO }>('/exams/collections', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  listBookmarks: () =>
    apiRequest<{ bookmarks: QuestionBookmarkDTO[] }>('/exams/bookmarks'),
  bookmarkQuestion: (payload: {
    questionId: string;
    collectionId?: string | null;
    personalNote?: string | null;
  }) =>
    apiRequest<{ bookmark: QuestionBookmarkDTO }>('/exams/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteBookmark: (questionId: string) =>
    apiRequest<{ deleted: boolean }>(`/exams/bookmarks/${questionId}`, {
      method: 'DELETE',
    }),
  listIncorrectQuestions: () =>
    apiRequest<{ items: IncorrectQuestionDTO[] }>('/exams/incorrect'),
  updateIncorrectQuestion: (
    id: string,
    payload: { mastered?: boolean; notes?: string | null },
  ) =>
    apiRequest<{ item: IncorrectQuestionDTO }>(`/exams/incorrect/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAnalytics: () =>
    apiRequest<{ analytics: ExamPerformanceAnalyticsDTO }>('/exams/analytics'),
};
