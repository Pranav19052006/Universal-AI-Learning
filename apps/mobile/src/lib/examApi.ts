import type {
  ConfigurableExamDTO,
  DailyPracticeSetDTO,
  DppKind,
  ExamDifficulty,
  ExamPerformanceAnalyticsDTO,
  IncorrectQuestionDTO,
  MockTestDTO,
  MockTestKind,
  QuestionBookmarkDTO,
  QuestionDTO,
  TestAttemptDTO,
  TestResponseDTO,
} from '@universal-ai-learning/shared';
import { mobileApiRequest } from './apiClient';

export const mobileExamApi = {
  listConfigs: (search?: string) => {
    const suffix = search?.trim()
      ? `?search=${encodeURIComponent(search.trim())}`
      : '';
    return mobileApiRequest<{ exams: ConfigurableExamDTO[] }>(
      `/exams/configs${suffix}`,
      { method: 'GET' },
    );
  },

  listQuestions: (params?: {
    examId?: string;
    isPyq?: boolean;
    pyqYear?: number;
    difficulty?: ExamDifficulty;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.examId) qs.set('examId', params.examId);
    if (params?.isPyq !== undefined) qs.set('isPyq', String(params.isPyq));
    if (params?.pyqYear) qs.set('pyqYear', String(params.pyqYear));
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return mobileApiRequest<QuestionDTO[]>(`/exams/questions${suffix}`, {
      method: 'GET',
    });
  },

  generateDpp: (payload: {
    dppKind: DppKind;
    examId?: string | null;
    topicPrompt?: string;
    difficulty?: ExamDifficulty;
    questionCount?: number;
    useAiGeneration?: boolean;
  }) =>
    mobileApiRequest<{ dpp: DailyPracticeSetDTO }>('/exams/dpp/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listDpps: () =>
    mobileApiRequest<{ dpps: DailyPracticeSetDTO[] }>('/exams/dpp', { method: 'GET' }),

  submitDpp: (id: string, answers: Array<{ questionId: string; answer: string }>) =>
    mobileApiRequest<{ dpp: DailyPracticeSetDTO }>(`/exams/dpp/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  listMockTests: (examId?: string, testKind?: MockTestKind) => {
    const qs = new URLSearchParams();
    if (examId) qs.set('examId', examId);
    if (testKind) qs.set('testKind', testKind);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return mobileApiRequest<{ mockTests: MockTestDTO[] }>(
      `/exams/mock-tests${suffix}`,
      { method: 'GET' },
    );
  },

  startAttempt: (payload: {
    mockTestId?: string | null;
    examId?: string | null;
    mode?: 'DPP' | 'CHAPTER' | 'PYQ' | 'MOCK';
    title?: string;
  }) =>
    mobileApiRequest<{ attempt: TestAttemptDTO }>('/exams/attempts/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAttempt: (id: string) =>
    mobileApiRequest<{ attempt: TestAttemptDTO }>(`/exams/attempts/${id}`, {
      method: 'GET',
    }),

  saveResponse: (
    attemptId: string,
    payload: {
      questionId: string;
      selectedAnswer?: string | null;
      isMarkedForReview?: boolean;
      timeSpentSeconds?: number;
    },
  ) =>
    mobileApiRequest<{ response?: TestResponseDTO; autoSubmittedAttempt?: TestAttemptDTO }>(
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
    mobileApiRequest<{ attempt: TestAttemptDTO }>(`/exams/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    }),

  listBookmarks: () =>
    mobileApiRequest<{ bookmarks: QuestionBookmarkDTO[] }>('/exams/bookmarks', {
      method: 'GET',
    }),

  bookmarkQuestion: (payload: { questionId: string; personalNote?: string | null }) =>
    mobileApiRequest<{ bookmark: QuestionBookmarkDTO }>('/exams/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBookmark: (questionId: string) =>
    mobileApiRequest<{ deleted: boolean }>(`/exams/bookmarks/${questionId}`, {
      method: 'DELETE',
    }),

  listIncorrectQuestions: () =>
    mobileApiRequest<{ items: IncorrectQuestionDTO[] }>('/exams/incorrect', {
      method: 'GET',
    }),

  updateIncorrectQuestion: (
    id: string,
    payload: { mastered?: boolean; notes?: string | null },
  ) =>
    mobileApiRequest<{ item: IncorrectQuestionDTO }>(`/exams/incorrect/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAnalytics: () =>
    mobileApiRequest<{ analytics: ExamPerformanceAnalyticsDTO }>('/exams/analytics', {
      method: 'GET',
    }),
};
