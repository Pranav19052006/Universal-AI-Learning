import {
  AIFeatureType,
  AIQuizQuestionType,
  DifficultyLevel,
  RevisionItemType,
} from '@prisma/client';
import type { GeneratedQuizDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository, mapGeneratedQuizDTO } from '../../repositories/ai.repository';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta } from '../../utils/apiResponse';
import { quizStructuredSchema } from '../../validators/ai.validator';
import { aiProvider, runLoggedAI } from './aiProvider';
import { buildQuizPrompt, type RetrievedChunkContext } from './promptTemplates';
import { retrievalService } from './retrievalService';

function normalizeAnswerText(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseAnswerSet(
  raw: string,
  options: Array<{ key: string; text: string }> | null,
): string[] {
  const tokens = raw
    .split(/[,;|]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const mapped = tokens.map((token) => {
    const matched = options?.find(
      (opt) =>
        opt.key.trim().toLowerCase() === token ||
        opt.text.trim().toLowerCase() === token,
    );
    return matched ? matched.key.trim().toLowerCase() : token;
  });
  return Array.from(new Set(mapped)).sort();
}

export function evaluateQuestionAnswer(params: {
  questionType: AIQuizQuestionType;
  userAnswer: string;
  correctAnswer: string;
  options: Array<{ key: string; text: string }> | null;
}): boolean {
  const userNorm = normalizeAnswerText(params.userAnswer);
  const correctNorm = normalizeAnswerText(params.correctAnswer);
  if (!userNorm) return false;

  if (params.questionType === AIQuizQuestionType.MCQ_MULTI) {
    const userSet = parseAnswerSet(params.userAnswer, params.options);
    const correctSet = parseAnswerSet(params.correctAnswer, params.options);
    return (
      userSet.length > 0 &&
      userSet.length === correctSet.length &&
      userSet.every((item, idx) => item === correctSet[idx])
    );
  }

  if (userNorm === correctNorm) return true;

  if (
    (params.questionType === AIQuizQuestionType.MCQ_SINGLE ||
      params.questionType === AIQuizQuestionType.ASSERTION_REASON ||
      params.questionType === AIQuizQuestionType.TRUE_FALSE) &&
    params.options
  ) {
    const matchedOption = params.options.find(
      (opt) =>
        normalizeAnswerText(opt.key) === correctNorm ||
        normalizeAnswerText(opt.text) === correctNorm,
    );
    if (matchedOption) {
      if (
        userNorm === normalizeAnswerText(matchedOption.key) ||
        userNorm === normalizeAnswerText(matchedOption.text)
      ) {
        return true;
      }
    }
  }

  if (
    params.questionType === AIQuizQuestionType.SHORT_ANSWER ||
    params.questionType === AIQuizQuestionType.DESCRIPTIVE ||
    params.questionType === AIQuizQuestionType.CODING
  ) {
    const keywords = correctNorm
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    if (keywords.length === 0) {
      return userNorm.includes(correctNorm);
    }
    const hits = keywords.filter((kw) => userNorm.includes(kw)).length;
    return hits / keywords.length >= 0.5;
  }

  return false;
}

export class QuizGeneratorService {
  async generateQuiz(params: {
    userId: string;
    resourceId?: string | null;
    subjectId?: string | null;
    examId?: string | null;
    topicId?: string | null;
    title?: string;
    topicPrompt?: string;
    subjectName?: string;
    chapterTitle?: string;
    questionType: AIQuizQuestionType;
    difficulty: DifficultyLevel;
    questionCount: number;
    timeLimitMinutes?: number;
    positiveMarks?: number;
    negativeMarks?: number;
    preferredLanguage: string;
  }): Promise<GeneratedQuizDTO> {
    if (!params.resourceId && !params.topicPrompt && !params.title) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Provide a learning resource or topic prompt to generate a practice quiz.',
      );
    }

    let chunks: RetrievedChunkContext[] = [];
    let resolvedTitle = params.title || params.topicPrompt || 'AI Practice Quiz';

    if (params.resourceId) {
      const retrieved = await retrievalService.retrieveRelevantChunks({
        userId: params.userId,
        resourceIds: [params.resourceId],
        query: params.topicPrompt || params.title || 'concepts equations practice problems',
        topK: 7,
      });
      chunks = retrieved.chunks;
      if (chunks.length === 0) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          'Selected resource has no extracted text available yet. Please process the document first.',
        );
      }
      if (!params.title) {
        const resTitle = retrieved.resourceTitles.get(params.resourceId);
        if (resTitle) resolvedTitle = `${resTitle} — AI Practice Quiz`;
      }
    }

    const { systemInstruction, prompt } = buildQuizPrompt({
      titleHint: resolvedTitle,
      topicPrompt: params.topicPrompt,
      questionType: params.questionType,
      difficulty: params.difficulty,
      questionCount: params.questionCount,
      preferredLanguage: params.preferredLanguage,
      chunks,
    });

    const structured = await runLoggedAI(
      { userId: params.userId, feature: AIFeatureType.QUIZ },
      async () => {
        const out = await aiProvider.generateStructured({
          systemInstruction,
          prompt,
          schema: quizStructuredSchema,
          temperature: 0.35,
        });
        return {
          result: out,
          providerUsed: out.providerUsed,
          modelUsed: out.modelUsed,
          inputTokens: out.inputTokens,
          outputTokens: out.outputTokens,
          latencyMs: out.latencyMs,
        };
      },
    );

    const created = await aiRepository.createGeneratedQuiz({
      userId: params.userId,
      resourceId: params.resourceId,
      subjectId: params.subjectId,
      examId: params.examId,
      topicId: params.topicId,
      title: params.title || structured.data.title || resolvedTitle,
      subjectName: params.subjectName ?? null,
      chapterTitle: params.chapterTitle ?? null,
      questionType: params.questionType,
      difficulty: params.difficulty,
      timeLimitMinutes: params.timeLimitMinutes ?? null,
      positiveMarks: params.positiveMarks ?? null,
      negativeMarks: params.negativeMarks ?? null,
      questions: structured.data.questions.map((q) => ({
        questionType: q.questionType === 'MIXED' ? 'MCQ_SINGLE' : q.questionType,
        difficulty: q.difficulty ?? params.difficulty,
        stem: q.stem,
        options: q.options ?? null,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        sourceReference: q.sourceReference ?? null,
      })),
    });

    return mapGeneratedQuizDTO(created);
  }

  async prepareWeeklyTest(params: {
    userId: string;
    studiedTopics: string[];
    weakTopics?: string[];
    mistakeSummaries?: string[];
    resourceIds?: string[];
    questionCount: number;
    preferredLanguage: string;
  }): Promise<GeneratedQuizDTO> {
    let chunks: RetrievedChunkContext[] = [];
    if (params.resourceIds && params.resourceIds.length > 0) {
      const retrieved = await retrievalService.retrieveRelevantChunks({
        userId: params.userId,
        resourceIds: params.resourceIds,
        query: params.studiedTopics.join(' '),
        topK: 8,
      });
      chunks = retrieved.chunks;
    }

    const topicSummary = [
      `Topics Studied in Last 7 Days: ${params.studiedTopics.join(', ')}`,
      params.weakTopics && params.weakTopics.length > 0
        ? `Weak Topics Needing Remediation: ${params.weakTopics.join(', ')}`
        : '',
      params.mistakeSummaries && params.mistakeSummaries.length > 0
        ? `Recent Mistake Patterns: ${params.mistakeSummaries.join(' | ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return this.generateQuiz({
      userId: params.userId,
      resourceId: params.resourceIds?.[0] ?? null,
      title: `7-Day Weekly Revision Test (${params.studiedTopics.slice(0, 3).join(', ')})`,
      topicPrompt: `${topicSummary}\nGenerate a balanced weekly revision assessment testing these studied concepts, prioritising weak areas, with detailed step-by-step solutions. Note: ${chunks.length} source chunk(s) retrieved.`,
      questionType: 'MIXED',
      difficulty: 'MEDIUM',
      questionCount: params.questionCount,
      preferredLanguage: params.preferredLanguage,
    });
  }

  async listQuizzes(userId: string, page = 1, limit = 20) {
    const { items, total } = await aiRepository.listGeneratedQuizzesForUser(userId, page, limit);
    return {
      items: items.map(mapGeneratedQuizDTO),
      meta: buildPaginationMeta(page, limit, total),
    };
  }

  async getQuiz(userId: string, quizId: string): Promise<GeneratedQuizDTO> {
    const row = await aiRepository.findGeneratedQuizForUser(quizId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Generated quiz not found');
    }
    return mapGeneratedQuizDTO(row);
  }

  async submitQuiz(
    userId: string,
    quizId: string,
    answers: Array<{ questionId: string; answer: string }>,
  ): Promise<GeneratedQuizDTO> {
    const quiz = await aiRepository.findGeneratedQuizForUser(quizId, userId);
    if (!quiz) {
      throw new AppError(404, 'NOT_FOUND', 'Generated quiz not found');
    }

    const dto = mapGeneratedQuizDTO(quiz);
    const answerMap = new Map(answers.map((a) => [a.questionId, a.answer]));
    const updates: Array<{ questionId: string; userAnswer: string; isCorrect: boolean }> = [];
    const weakRevisionCandidates: Array<{
      resourceId?: string | null;
      subjectId?: string | null;
      topicId?: string | null;
      itemType: RevisionItemType;
      title: string;
      summary: string;
      sourceReference?: string | null;
      priorityScore: number;
    }> = [];

    const positiveMarks = dto.positiveMarks ?? 1;
    const negativeMarks = dto.negativeMarks ?? 0;

    let correctCount = 0;
    let incorrectAnsweredCount = 0;
    for (const q of dto.questions ?? []) {
      const userAnswer = answerMap.get(q.id) ?? '';
      const isAttempted = userAnswer.trim().length > 0;
      const isCorrect = evaluateQuestionAnswer({
        questionType: q.questionType,
        userAnswer,
        correctAnswer: q.correctAnswer,
        options: q.options,
      });
      if (isCorrect) {
        correctCount += 1;
      } else {
        if (isAttempted) incorrectAnsweredCount += 1;
        weakRevisionCandidates.push({
          resourceId: dto.resourceId,
          subjectId: dto.subjectId,
          topicId: dto.topicId,
          itemType: RevisionItemType.WEAK_TOPIC,
          title: `Review: ${q.stem.slice(0, 120)}`,
          summary: q.explanation,
          sourceReference: q.sourceReference,
          priorityScore: 85,
        });
      }
      updates.push({ questionId: q.id, userAnswer, isCorrect });
    }

    const totalQuestions = Math.max(1, (dto.questions ?? []).length);
    const maxScore = totalQuestions * positiveMarks;
    const rawScore = correctCount * positiveMarks - incorrectAnsweredCount * negativeMarks;
    const scorePercent =
      maxScore > 0 ? Math.max(0, Number(((rawScore / maxScore) * 100).toFixed(2))) : 0;

    const updated = await aiRepository.recordQuizSubmission({
      quizId,
      userId,
      scorePercent,
      updates,
    });

    if (weakRevisionCandidates.length > 0) {
      await aiRepository.createRevisionItems(userId, weakRevisionCandidates.slice(0, 5));
    }

    return mapGeneratedQuizDTO(updated);
  }

  async deleteQuiz(userId: string, quizId: string): Promise<void> {
    const deleted = await aiRepository.deleteGeneratedQuiz(quizId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Generated quiz not found');
    }
  }
}

export const quizGeneratorService = new QuizGeneratorService();
