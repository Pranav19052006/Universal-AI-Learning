import {
  AIFeatureType,
  DifficultyLevel,
  DppKind,
  IncorrectSourceType,
  QuestionType,
  QuestionVerificationStatus,
  RevisionItemType,
} from '@prisma/client';
import type { DailyPracticeSetDTO } from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { aiRepository } from '../../repositories/ai.repository';
import { examRepository, mapDppSetDTO } from '../../repositories/exam.repository';
import { AppError } from '../../utils/AppError';
import { aiExamQuestionsStructuredSchema } from '../../validators/exam.validator';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';
import { evaluationService } from './evaluationService';

export class DppService {
  async generateDpp(params: {
    userId: string;
    title?: string;
    dppKind: DppKind;
    examId?: string | null;
    subjectIds: string[];
    chapterIds: string[];
    topicPrompt?: string;
    difficulty: DifficultyLevel;
    questionCount: number;
    timeLimitMinutes: number;
    dailyTargetCount: number;
    useAiGeneration: boolean;
  }): Promise<DailyPracticeSetDTO> {
    let selectedQuestionIds: string[] = [];

    if (params.dppKind === DppKind.WEAK_TOPIC || params.dppKind === DppKind.REVISION) {
      const incorrects = await examRepository.listIncorrectQuestionsForUser(params.userId);
      const pending = incorrects.filter((item) => !item.mastered);
      selectedQuestionIds = pending.slice(0, params.questionCount).map((i) => i.questionId);
    }

    if (selectedQuestionIds.length < params.questionCount && !params.useAiGeneration) {
      const bank = await examRepository.listQuestions({
        examId: params.examId ?? undefined,
        subjectId: params.subjectIds[0],
        chapterId: params.chapterIds[0],
        difficulty: params.difficulty,
        page: 1,
        limit: params.questionCount,
      });
      for (const q of bank.items) {
        if (selectedQuestionIds.length >= params.questionCount) break;
        if (!selectedQuestionIds.includes(q.id)) selectedQuestionIds.push(q.id);
      }

      // Broaden search across exam/difficulty if strict filter yielded fewer questions
      if (selectedQuestionIds.length < params.questionCount) {
        const broader = await examRepository.listQuestions({
          examId: params.examId ?? undefined,
          page: 1,
          limit: params.questionCount,
        });
        for (const q of broader.items) {
          if (selectedQuestionIds.length >= params.questionCount) break;
          if (!selectedQuestionIds.includes(q.id)) selectedQuestionIds.push(q.id);
        }
      }
    }

    if (params.useAiGeneration && selectedQuestionIds.length < params.questionCount) {
      const needed = params.questionCount - selectedQuestionIds.length;
      const structured = await runLoggedAI(
        { userId: params.userId, feature: AIFeatureType.QUIZ },
        async () => {
          const out = await aiProvider.generateStructured({
            systemInstruction: [
              'Generate Daily Practice Problems (DPP) strictly tagged as AI practice questions.',
              STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
              'Return valid JSON { "questions": [{ "questionType": "MCQ_SINGLE"|"NUMERICAL"|"TRUE_FALSE"|"FILL_BLANK", "difficulty": "EASY"|"MEDIUM"|"HARD", "stemMarkdown": string, "options": [{ "optionKey": string, "optionText": string, "isCorrect": boolean }], "correctAnswerKey": string, "explanationMarkdown": string, "subtopic"?: string }] }.',
            ].join('\n'),
            prompt: `DPP Kind: ${params.dppKind}. Count: ${needed}. Difficulty: ${params.difficulty}. Topic Focus: ${params.topicPrompt || params.title || 'Core exam preparation'}.`,
            schema: aiExamQuestionsStructuredSchema,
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

      for (const item of structured.data.questions.slice(0, needed)) {
        const createdQ = await examRepository.createQuestion({
          userId: params.userId,
          examId: params.examId ?? null,
          subjectId: params.subjectIds[0] ?? null,
          chapterId: params.chapterIds[0] ?? null,
          subtopic: item.subtopic ?? null,
          questionType: item.questionType as QuestionType,
          difficulty: item.difficulty ?? params.difficulty,
          stemMarkdown: item.stemMarkdown,
          options: item.options ?? [],
          correctAnswerKey: item.correctAnswerKey,
          explanationMarkdown: item.explanationMarkdown,
          marks: 4,
          negativeMarks: 1,
          recommendedTimeSeconds: 90,
          isPyq: false,
          isAiGenerated: true,
          verificationStatus: QuestionVerificationStatus.AI_GENERATED,
        });
        selectedQuestionIds.push(createdQ.id);
      }
    }

    if (selectedQuestionIds.length === 0) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'No matching questions found in the Question Bank for this DPP filter. Add questions or enable AI generation.',
      );
    }

    const dpp = await examRepository.createDppSet({
      userId: params.userId,
      examId: params.examId ?? null,
      title:
        params.title ||
        `${params.dppKind.replace(/_/g, ' ')} DPP (${selectedQuestionIds.length} Qs)`,
      dppKind: params.dppKind,
      subjectIds: params.subjectIds,
      chapterIds: params.chapterIds,
      difficulty: params.difficulty,
      timeLimitMinutes: params.timeLimitMinutes,
      dailyTargetCount: params.dailyTargetCount,
      questionIds: selectedQuestionIds,
    });

    return mapDppSetDTO(dpp);
  }

  async listDpps(userId: string): Promise<DailyPracticeSetDTO[]> {
    const rows = await examRepository.listDppSetsForUser(userId);
    return rows.map(mapDppSetDTO);
  }

  async getDpp(userId: string, dppId: string): Promise<DailyPracticeSetDTO> {
    const row = await examRepository.findDppSetForUser(dppId, userId);
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Daily Practice Set not found');
    }
    return mapDppSetDTO(row);
  }

  async submitDpp(
    userId: string,
    dppId: string,
    answers: Array<{ questionId: string; answer: string }>,
  ): Promise<DailyPracticeSetDTO> {
    const dpp = await examRepository.findDppSetForUser(dppId, userId);
    if (!dpp) {
      throw new AppError(404, 'NOT_FOUND', 'Daily Practice Set not found');
    }

    const answerMap = new Map(answers.map((a) => [a.questionId, a.answer]));
    const updates: Array<{
      itemId: string;
      userAnswer: string;
      isCorrect: boolean;
      marksAwarded: number;
    }> = [];
    const missedQuestionIds: string[] = [];

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;

    for (const item of dpp.questions) {
      const userAns = answerMap.get(item.questionId) ?? '';
      const ev = await evaluationService.evaluateSingleResponse({
        question: item.question,
        userAnswer: userAns,
      });
      score += ev.marksAwarded;
      maxScore += ev.maxMarks;
      const isCorrect = Boolean(ev.isCorrect);
      if (isCorrect) {
        correctCount += 1;
      } else {
        missedQuestionIds.push(item.questionId);
      }
      updates.push({
        itemId: item.id,
        userAnswer: userAns,
        isCorrect,
        marksAwarded: ev.marksAwarded,
      });
    }

    const total = Math.max(1, dpp.questions.length);
    const accuracyPercent = Number(((correctCount / total) * 100).toFixed(2));

    const completed = await examRepository.completeDppSet({
      dppSetId: dppId,
      userId,
      score: Number(score.toFixed(2)),
      maxScore: Number(maxScore.toFixed(2)),
      accuracyPercent,
      updates,
    });

    if (missedQuestionIds.length > 0) {
      await examRepository.recordIncorrectQuestions({
        userId,
        questionIds: missedQuestionIds,
        sourceType: IncorrectSourceType.DPP,
        dppSetId: dppId,
      });
    }

    return mapDppSetDTO(completed);
  }
}

export const dppService = new DppService();
