import type {
  ExamDifficulty,
  ExamQuestionType,
  QuestionAttemptFeedbackDTO,
  QuestionDTO,
  QuestionGenerationBatchDTO,
  QuestionGeneratorDifficultyMode,
  QuestionGeneratorFocusMode,
  QuestionGeneratorSourceMode,
} from '@universal-ai-learning/shared';
import { examApi } from '../../lib/examApi';
import { apiRequest } from './client';

export interface GenerateQuestionsBatchRequest {
  title?: string;
  examId?: string | null;
  customExamName?: string | null;
  subjectName: string;
  chapters: string[];
  topics: string[];
  questionCount: number;
  difficultyMode: QuestionGeneratorDifficultyMode;
  questionTypes: ExamQuestionType[];
  sourceMode: QuestionGeneratorSourceMode;
  focusMode: QuestionGeneratorFocusMode;
  resourceId?: string | null;
  positiveMarks?: number;
  negativeMarks?: number;
  saveToBank?: boolean;
  createPracticeTest?: boolean;
}

export const questionsApi = {
  listConfigs: examApi.listConfigs,
  getConfig: examApi.getConfig,
  listQuestions: examApi.listQuestions,
  createQuestion: examApi.createQuestion,

  // AI Question Generator
  generateQuestions: (payload: GenerateQuestionsBatchRequest) =>
    apiRequest<{
      batch: QuestionGenerationBatchDTO;
      questions: QuestionDTO[];
      practiceMockTestId?: string | null;
      notes?: string;
    }>('/exams/generator/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listGenerationBatches: () =>
    apiRequest<{ batches: QuestionGenerationBatchDTO[] }>('/exams/generator/batches'),

  getGenerationBatch: (batchId: string) =>
    apiRequest<{ batch: QuestionGenerationBatchDTO; questions: QuestionDTO[] }>(
      `/exams/generator/batches/${encodeURIComponent(batchId)}`,
    ),

  checkGeneratedQuestionAnswer: (
    questionId: string,
    payload: { answer: string; timeSpentSeconds?: number },
  ) =>
    apiRequest<{ feedback: QuestionAttemptFeedbackDTO }>(
      `/exams/questions/${encodeURIComponent(questionId)}/check`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  reportQuestion: (
    questionId: string,
    payload: { reason: string; difficulty?: ExamDifficulty },
  ) =>
    apiRequest<{ question: QuestionDTO }>(
      `/exams/questions/${encodeURIComponent(questionId)}/report`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  listCollections: examApi.listCollections,
  createCollection: examApi.createCollection,
  listBookmarks: examApi.listBookmarks,
  bookmarkQuestion: examApi.bookmarkQuestion,
  deleteBookmark: examApi.deleteBookmark,
  listIncorrectQuestions: examApi.listIncorrectQuestions,
  updateIncorrectQuestion: examApi.updateIncorrectQuestion,
};
