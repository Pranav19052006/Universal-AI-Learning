import {
  AIFeatureType,
  DifficultyLevel,
  MockTestKind,
  QuestionType,
  QuestionVerificationStatus,
} from '@prisma/client';
import type {
  ExamQuestionType,
  QuestionAttemptFeedbackDTO,
  QuestionDTO,
  QuestionGenerationBatchDTO,
  QuestionGeneratorDifficultyMode,
  QuestionGeneratorFocusMode,
  QuestionGeneratorSourceMode,
} from '@universal-ai-learning/shared';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import {
  examRepository,
  mapQuestionDTO,
  questionWithRelationsInclude,
} from '../../repositories/exam.repository';
import { AppError } from '../../utils/AppError';
import { aiExamQuestionsStructuredSchema } from '../../validators/exam.validator';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';
import { extractedContentService } from '../learning/extractedContentService';
import { evaluationService } from './evaluationService';

const TYPE_FORMAT_INSTRUCTIONS: Record<string, string> = {
  MCQ_SINGLE: '4 options A/B/C/D with exactly 1 correct option.',
  MCQ_MULTI: '4 options A/B/C/D with 2 or more correct options; correctAnswerKey comma-separated e.g. "A,C".',
  ASSERTION_REASON:
    'Include Assertion (A) and Reason (R) in stemMarkdown and 4 standard A/B/C/D options explaining truth & reason validity.',
  TRUE_FALSE: '2 options TRUE and FALSE; correctAnswerKey "TRUE" or "FALSE".',
  MATCH_FOLLOWING:
    'Present Column I (P,Q,R,S) and Column II (1,2,3,4) clearly in stemMarkdown with 4 options A/B/C/D.',
  FILL_BLANK: 'Stem with ____ blank and exact short answer in correctAnswerKey.',
  NUMERICAL: 'Numerical calculation problem with exact numeric value in correctAnswerKey.',
  INTEGER: 'Single integer or whole-number answer (0-9999) in correctAnswerKey.',
  SHORT_ANSWER: 'Concise 2-4 sentence academic question with model reference answer in correctAnswerKey.',
  LONG_ANSWER: 'Detailed structured derivation/essay question with complete rubric answer in correctAnswerKey.',
};

export interface GenerateQuestionSetInput {
  userId: string;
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
  positiveMarks: number;
  negativeMarks: number;
  saveToBank: boolean;
  createPracticeTest: boolean;
}

export class QuestionGeneratorService {
  async generateQuestionSet(input: GenerateQuestionSetInput): Promise<{
    batch: QuestionGenerationBatchDTO;
    questions: QuestionDTO[];
    practiceMockTestId: string | null;
    notes?: string;
  }> {
    const examConfig = input.examId
      ? await examRepository.findExamConfigById(input.examId)
      : null;

    if (input.examId && !examConfig) {
      throw new AppError(404, 'NOT_FOUND', 'Selected examination configuration was not found.');
    }

    const examName =
      examConfig?.name ?? input.customExamName?.trim() ?? 'General Practice';
    const title =
      input.title?.trim() ||
      `${examName} — ${input.subjectName} (${input.questionCount} Qs)`;

    const collectedQuestions: QuestionDTO[] = [];
    const collectedIds: string[] = [];
    let noteMessage: string | undefined;

    // 1. Pull real verified PYQs from MySQL when VERIFIED_PYQ or HYBRID is requested
    if (input.sourceMode === 'VERIFIED_PYQ' || input.sourceMode === 'HYBRID') {
      const targetPyqLimit =
        input.sourceMode === 'VERIFIED_PYQ'
          ? input.questionCount
          : Math.max(1, Math.floor(input.questionCount / 2));

      const searchTerm =
        input.topics[0] || input.chapters[0] || input.subjectName;
      const pyqResult = await examRepository.listQuestions({
        examId: input.examId ?? undefined,
        isPyq: true,
        verificationStatus: QuestionVerificationStatus.VERIFIED_PYQ,
        search: searchTerm,
        page: 1,
        limit: targetPyqLimit,
      });

      const allowedSet = new Set(input.questionTypes);
      const matchingPyqs = pyqResult.items.filter((q) =>
        allowedSet.has(q.questionType as ExamQuestionType),
      );
      const chosenPyqs =
        matchingPyqs.length > 0 ? matchingPyqs : pyqResult.items;

      for (const row of chosenPyqs.slice(0, targetPyqLimit)) {
        collectedQuestions.push(mapQuestionDTO(row, { includeAnswers: true }));
        collectedIds.push(row.id);
      }

      if (input.sourceMode === 'VERIFIED_PYQ') {
        if (collectedQuestions.length === 0) {
          noteMessage =
            'No verified PYQs in the repository matched those exact filters yet. Switch to AI Practice or Hybrid mode to generate new practice questions.';
        }
        const batch = await examRepository.createGenerationBatch({
          userId: input.userId,
          title,
          examName,
          subjectName: input.subjectName,
          chapters: input.chapters,
          topics: input.topics,
          difficultyMode: input.difficultyMode,
          questionTypes: input.questionTypes,
          sourceMode: input.sourceMode,
          focusMode: input.focusMode,
          resourceId: input.resourceId ?? null,
          questionIds: collectedIds,
          providerUsed: null,
          modelUsed: null,
        });
        return {
          batch: { ...batch, questions: collectedQuestions },
          questions: collectedQuestions,
          practiceMockTestId: null,
          notes: noteMessage,
        };
      }
    }

    // 2. Generate remaining (or all) AI Practice Questions via active AI Provider
    const needed = Math.max(0, input.questionCount - collectedQuestions.length);
    let lastProviderUsed: string | null = null;
    let lastModelUsed: string | null = null;

    let resourceContextText = '';
    if (input.resourceId) {
      try {
        const ctx = await extractedContentService.getResourceContentForAI(
          input.userId,
          input.resourceId,
          5000,
        );
        resourceContextText = `\nStudy Material Context (${ctx.title}):\n${ctx.combinedText}`;
      } catch {
        // Optional grounding resource missing or unextracted; continue with curriculum topics
      }
    }

    let batchRecord = await examRepository.createGenerationBatch({
      userId: input.userId,
      title,
      examName,
      subjectName: input.subjectName,
      chapters: input.chapters,
      topics: input.topics,
      difficultyMode: input.difficultyMode,
      questionTypes: input.questionTypes,
      sourceMode: input.sourceMode,
      focusMode: input.focusMode,
      resourceId: input.resourceId ?? null,
      questionIds: [],
      providerUsed: null,
      modelUsed: null,
    });

    if (needed > 0) {
      const typeGuide = input.questionTypes
        .map((qt) => `- ${qt}: ${TYPE_FORMAT_INSTRUCTIONS[qt] ?? 'Clear academic format.'}`)
        .join('\n');

      const chunkSize = 15;
      let remaining = needed;
      let chunkIndex = 1;

      while (remaining > 0) {
        const currentChunkCount = Math.min(chunkSize, remaining);
        const aiResult = await runLoggedAI(
          {
            userId: input.userId,
            feature: AIFeatureType.QUIZ,
          },
          async () => {
            const out = await aiProvider.generateStructured({
              systemInstruction: [
                'You are VIDYA × VIGYAN AI Question Generator.',
                'Generate strictly original, mathematically/academically accurate AI practice questions.',
                'NEVER claim an AI-generated question is an official PYQ or past exam paper.',
                'Use valid LaTeX math ($...$ / $$...$$) only where formulas help clarity, explain symbols in simple student-friendly language inside explanationMarkdown, and keep optionText free of leading option-letter duplicates.',
                STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
                'Return ONLY JSON matching { "questions": [ { questionType, difficulty, stemMarkdown, options: [{ optionKey, optionText, isCorrect }], correctAnswerKey, explanationMarkdown, subtopic } ] }.',
              ].join('\n'),
              prompt: [
                `Batch #${chunkIndex} — Generate exactly ${currentChunkCount} unique practice questions.`,
                `Exam Target: ${examName}`,
                `Subject: ${input.subjectName}`,
                `Chapters: ${input.chapters.length ? input.chapters.join(', ') : input.subjectName}`,
                `Topics: ${input.topics.length ? input.topics.join(', ') : 'Core exam syllabus concepts'}`,
                `Difficulty Mode: ${input.difficultyMode}`,
                `Focus Mode: ${input.focusMode}`,
                `Allowed Question Types (distribute across these types):\n${typeGuide}`,
                resourceContextText,
              ]
                .filter(Boolean)
                .join('\n'),
              schema: aiExamQuestionsStructuredSchema,
              temperature: 0.4,
              maxOutputTokens: 4096,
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

        lastProviderUsed = aiResult.providerUsed;
        lastModelUsed = aiResult.modelUsed;

        for (const item of aiResult.data.questions.slice(0, currentChunkCount)) {
          const fallbackType =
            input.questionTypes[collectedQuestions.length % input.questionTypes.length];
          const chosenType = (item.questionType || fallbackType) as QuestionType;
          const difficulty =
            input.difficultyMode === 'MIXED'
              ? (item.difficulty ?? DifficultyLevel.MEDIUM)
              : (input.difficultyMode as DifficultyLevel);

          const createdRow = await examRepository.createQuestion({
            userId: input.userId,
            examId: input.examId ?? null,
            customExamName: examName,
            customSubjectName: input.subjectName,
            customChapters: input.chapters,
            customTopicName: input.topics[0] ?? item.subtopic ?? null,
            generationBatchId: batchRecord.id,
            subtopic: item.subtopic ?? input.topics[0] ?? input.chapters[0] ?? null,
            questionType: chosenType,
            difficulty,
            stemMarkdown: item.stemMarkdown,
            options: item.options ?? [],
            correctAnswerKey: item.correctAnswerKey,
            explanationMarkdown: item.explanationMarkdown,
            marks: input.positiveMarks,
            negativeMarks: input.negativeMarks,
            recommendedTimeSeconds: 90,
            isPyq: false,
            isAiGenerated: true,
            verificationStatus: QuestionVerificationStatus.AI_GENERATED,
          });

          collectedQuestions.push(mapQuestionDTO(createdRow, { includeAnswers: true }));
          collectedIds.push(createdRow.id);
        }

        remaining -= currentChunkCount;
        chunkIndex += 1;
      }
    }

    await prisma.questionGenerationBatch.update({
      where: { id: batchRecord.id },
      data: {
        questionIdsJson: collectedIds,
        questionCount: collectedIds.length,
        providerUsed: lastProviderUsed,
        modelUsed: lastModelUsed,
      },
    });

    let practiceMockTestId: string | null = null;
    if (input.createPracticeTest && collectedIds.length > 0) {
      let targetExamId = input.examId ?? null;
      if (!targetExamId) {
        const exams = await examRepository.listConfigurableExams();
        targetExamId = exams[0]?.id ?? null;
      }
      if (targetExamId) {
        const mock = await examRepository.createMockTest({
          examId: targetExamId,
          createdByUserId: input.userId,
          title: `${title} (Practice Test)`,
          testKind: MockTestKind.AI_MOCK,
          durationMinutes: Math.max(10, collectedIds.length * 2),
          totalMarks: collectedIds.length * input.positiveMarks,
          instructions:
            'Practice test generated by VIDYA × VIGYAN AI Question Generator.',
          questionIds: collectedIds,
          isAiGenerated:
            input.sourceMode === 'AI_GENERATED' ||
            input.sourceMode === 'HYBRID' ||
            input.sourceMode === 'MATERIAL_GENERATED',
          sections: [
            {
              title: input.subjectName,
              subjectId: null,
              questionCount: collectedIds.length,
              positiveMarks: input.positiveMarks,
              negativeMarks: input.negativeMarks,
            },
          ],
        });
        practiceMockTestId = mock.id;
      }
    }

    const refreshed = await examRepository.getGenerationBatchByIdForUser(
      input.userId,
      batchRecord.id,
    );
    batchRecord = refreshed?.batch ?? {
      ...batchRecord,
      questionCount: collectedIds.length,
      questionIds: collectedIds,
      providerUsed: lastProviderUsed,
      modelUsed: lastModelUsed,
    };

    return {
      batch: batchRecord,
      questions: collectedQuestions,
      practiceMockTestId,
      notes: noteMessage,
    };
  }

  async listBatches(userId: string): Promise<QuestionGenerationBatchDTO[]> {
    return examRepository.listGenerationBatchesForUser(userId);
  }

  async getBatch(
    userId: string,
    batchId: string,
  ): Promise<{ batch: QuestionGenerationBatchDTO; questions: QuestionDTO[] }> {
    const result = await examRepository.getGenerationBatchByIdForUser(userId, batchId);
    if (!result) {
      throw new AppError(404, 'NOT_FOUND', 'Generated question batch not found.');
    }
    return result;
  }

  async checkQuestionAnswer(
    userId: string,
    questionId: string,
    answer: string,
  ): Promise<QuestionAttemptFeedbackDTO> {
    const row = await prisma.question.findUnique({
      where: { id: questionId },
      include: questionWithRelationsInclude,
    });
    if (!row) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found.');
    }

    const evaluation = await evaluationService.evaluateSingleResponse({
      question: row,
      userAnswer: answer,
    });

    let addedToMistakeBank = false;
    if (evaluation.isCorrect === false) {
      await examRepository.recordIncorrectPracticeQuestion(
        userId,
        row.id,
        `Your answer: ${answer} | Expected: ${row.correctAnswerKey}`,
      );
      addedToMistakeBank = true;
    }

    const acceptedAnswers = Array.isArray(row.acceptedAnswersJson)
      ? (row.acceptedAnswersJson as unknown[]).map((v) => String(v))
      : [];

    return {
      questionId: row.id,
      isCorrect: evaluation.isCorrect,
      correctAnswerKey: row.correctAnswerKey,
      acceptedAnswers,
      explanationMarkdown: row.explanationMarkdown,
      evaluationNote: evaluation.evaluationNote,
      addedToMistakeBank,
    };
  }

  async reportQuestion(questionId: string, reason: string): Promise<QuestionDTO> {
    const updated = await examRepository.reportQuestion(questionId, reason);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found.');
    }
    return updated;
  }
}

export const questionGeneratorService = new QuestionGeneratorService();
