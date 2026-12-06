import {
  DifficultyLevel,
  LearnerCategory,
  QuestionType,
  QuestionVerificationStatus,
} from '@prisma/client';
import type {
  ConfigurableExamDTO,
  IncorrectQuestionDTO,
  QuestionBookmarkDTO,
  QuestionCollectionDTO,
  QuestionDTO,
} from '@universal-ai-learning/shared';
import { examRepository, mapQuestionDTO } from '../../repositories/exam.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';

export class QuestionBankService {
  async listConfigurableExams(
    category?: LearnerCategory,
    search?: string,
  ): Promise<ConfigurableExamDTO[]> {
    return examRepository.listConfigurableExams(category, search);
  }

  async getExamConfig(examId: string): Promise<ConfigurableExamDTO> {
    const config = await examRepository.findExamConfigById(examId);
    if (!config) {
      throw new AppError(404, 'NOT_FOUND', 'Examination configuration not found');
    }
    return config;
  }

  async upsertExamConfig(
    params: Parameters<typeof examRepository.upsertExamConfig>[0],
  ): Promise<ConfigurableExamDTO> {
    return examRepository.upsertExamConfig(params);
  }

  async createQuestion(params: {
    userId: string;
    examId?: string | null;
    subjectId?: string | null;
    chapterId?: string | null;
    topicId?: string | null;
    subtopic?: string | null;
    questionType: QuestionType;
    difficulty: DifficultyLevel;
    stemMarkdown: string;
    options: Array<{ optionKey: string; optionText: string; isCorrect: boolean }>;
    correctAnswerKey: string;
    acceptedAnswers?: string[];
    explanationMarkdown?: string | null;
    marks: number;
    negativeMarks: number;
    recommendedTimeSeconds: number;
    isPyq: boolean;
    pyqYear?: number | null;
    isAiGenerated: boolean;
    verificationStatus: QuestionVerificationStatus;
    source?: {
      sourceName: string;
      examinationName: string;
      year?: number | null;
      shiftOrPaper?: string | null;
      attributionNote?: string | null;
      isLicensedOrAuthorized: boolean;
    } | null;
  }): Promise<QuestionDTO> {
    // Enforce absolute distinction between AI practice questions and verified PYQs
    if (params.isAiGenerated && (params.isPyq || params.verificationStatus === 'VERIFIED_PYQ')) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'AI-generated questions must never be labeled as verified PYQs.',
      );
    }

    const effectiveStatus: QuestionVerificationStatus = params.isAiGenerated
      ? QuestionVerificationStatus.AI_GENERATED
      : params.verificationStatus;

    const row = await examRepository.createQuestion({
      ...params,
      verificationStatus: effectiveStatus,
    });
    return mapQuestionDTO(row, { includeAnswers: true });
  }

  async listQuestions(params: {
    userId: string;
    examId?: string;
    subjectId?: string;
    chapterId?: string;
    topicId?: string;
    difficulty?: DifficultyLevel;
    questionType?: QuestionType;
    isPyq?: boolean;
    pyqYear?: number;
    verificationStatus?: QuestionVerificationStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const [{ items, total }, bookmarks] = await Promise.all([
      examRepository.listQuestions(params),
      examRepository.listBookmarksForUser(params.userId),
    ]);
    const bookmarkedIds = new Set(bookmarks.map((b) => b.questionId));

    return {
      items: items.map((q) => mapQuestionDTO(q, { includeAnswers: true, bookmarkedIds })),
      meta: buildPaginationMeta(params.page, params.limit, total),
    };
  }

  async getQuestionById(userId: string, questionId: string): Promise<QuestionDTO> {
    const [row, bookmarks] = await Promise.all([
      examRepository.findQuestionById(questionId),
      examRepository.listBookmarksForUser(userId),
    ]);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found');
    }
    const bookmarkedIds = new Set(bookmarks.map((b) => b.questionId));
    return mapQuestionDTO(row, { includeAnswers: true, bookmarkedIds });
  }

  // Bookmarks, Collections & Incorrect Questions
  async createCollection(
    userId: string,
    name: string,
    description?: string | null,
  ): Promise<QuestionCollectionDTO> {
    return examRepository.createCollection(userId, name, description);
  }

  async listCollections(userId: string): Promise<QuestionCollectionDTO[]> {
    return examRepository.listCollectionsForUser(userId);
  }

  async bookmarkQuestion(params: {
    userId: string;
    questionId: string;
    collectionId?: string | null;
    personalNote?: string | null;
  }): Promise<QuestionBookmarkDTO> {
    const q = await examRepository.findQuestionById(params.questionId);
    if (!q) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found');
    }
    return examRepository.upsertBookmark(params);
  }

  async listBookmarks(userId: string): Promise<QuestionBookmarkDTO[]> {
    return examRepository.listBookmarksForUser(userId);
  }

  async deleteBookmark(userId: string, questionId: string): Promise<void> {
    const deleted = await examRepository.deleteBookmark(userId, questionId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Question bookmark not found');
    }
  }

  async listIncorrectQuestions(userId: string): Promise<IncorrectQuestionDTO[]> {
    return examRepository.listIncorrectQuestionsForUser(userId);
  }

  async updateIncorrectQuestion(
    userId: string,
    id: string,
    data: { mastered?: boolean; notes?: string | null },
  ): Promise<IncorrectQuestionDTO> {
    const updated = await examRepository.updateIncorrectQuestion(userId, id, data);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Incorrect question record not found');
    }
    return updated;
  }
}

export const questionBankService = new QuestionBankService();
