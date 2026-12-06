import { QuestionType } from '@prisma/client';
import type { TestAttemptDTO, TestResultReportDTO } from '@universal-ai-learning/shared';
import type { QuestionWithRelations } from '../../repositories/exam.repository';
import { aiSubjectiveGradeStructuredSchema } from '../../validators/exam.validator';
import { aiProvider } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';

export interface EvaluatedAnswerResult {
  questionId: string;
  isCorrect: boolean | null;
  marksAwarded: number;
  maxMarks: number;
  aiEstimatedScore: number | null;
  isAiEstimated: boolean;
  evaluationNote: string | null;
}

function normalizeMultiKeys(raw: string): string {
  return raw
    .split(/[\s,;]+/)
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
}

function normalizeText(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export class EvaluationService {
  async evaluateSingleResponse(params: {
    question: QuestionWithRelations;
    userAnswer: string | null | undefined;
    sectionPositiveMarks?: number;
    sectionNegativeMarks?: number;
  }): Promise<EvaluatedAnswerResult> {
    const positiveMarks = params.sectionPositiveMarks ?? Number(params.question.marks);
    const negativeMarks = params.sectionNegativeMarks ?? Number(params.question.negativeMarks);
    const trimmed = (params.userAnswer ?? '').trim();

    if (!trimmed) {
      return {
        questionId: params.question.id,
        isCorrect: null,
        marksAwarded: 0,
        maxMarks: positiveMarks,
        aiEstimatedScore: null,
        isAiEstimated: false,
        evaluationNote: 'Unanswered',
      };
    }

    const qType = params.question.questionType;
    const expected = params.question.correctAnswerKey.trim();

    if (
      qType === QuestionType.MCQ_SINGLE ||
      qType === QuestionType.ASSERTION_REASON ||
      qType === QuestionType.TRUE_FALSE ||
      qType === QuestionType.MATCH_FOLLOWING ||
      qType === QuestionType.FILL_BLANK
    ) {
      const acceptedList = Array.isArray(params.question.acceptedAnswersJson)
        ? (params.question.acceptedAnswersJson as unknown[]).map((a) => normalizeText(String(a)))
        : [];
      const uNorm = normalizeText(trimmed);
      const isCorrect =
        uNorm === normalizeText(expected) || acceptedList.includes(uNorm);
      return {
        questionId: params.question.id,
        isCorrect,
        marksAwarded: isCorrect ? positiveMarks : -negativeMarks,
        maxMarks: positiveMarks,
        aiEstimatedScore: null,
        isAiEstimated: false,
        evaluationNote: isCorrect ? 'Correct objective match' : 'Incorrect answer',
      };
    }

    if (qType === QuestionType.MCQ_MULTI) {
      const isCorrect = normalizeMultiKeys(trimmed) === normalizeMultiKeys(expected);
      return {
        questionId: params.question.id,
        isCorrect,
        marksAwarded: isCorrect ? positiveMarks : -negativeMarks,
        maxMarks: positiveMarks,
        aiEstimatedScore: null,
        isAiEstimated: false,
        evaluationNote: isCorrect ? 'All correct options matched' : 'Option set mismatch',
      };
    }

    if (qType === QuestionType.NUMERICAL || qType === QuestionType.INTEGER) {
      const userNum = Number(trimmed);
      const expectedNum = Number(expected);
      const tolerance = qType === QuestionType.INTEGER ? 0 : 0.01;
      const isCorrect =
        !Number.isNaN(userNum) && !Number.isNaN(expectedNum)
          ? Math.abs(userNum - expectedNum) <= tolerance
          : normalizeText(trimmed) === normalizeText(expected);
      return {
        questionId: params.question.id,
        isCorrect,
        marksAwarded: isCorrect ? positiveMarks : -negativeMarks,
        maxMarks: positiveMarks,
        aiEstimatedScore: null,
        isAiEstimated: false,
        evaluationNote: isCorrect ? 'Numerical answer within tolerance' : 'Numerical mismatch',
      };
    }

    // DESCRIPTIVE / CODING / SUBJECTIVE -> rubric evaluation + optional AI-estimated grading
    if (aiProvider.isConfigured()) {
      try {
        const aiOut = await aiProvider.generateStructured({
          systemInstruction: [
            'Evaluate this student subjective/coding answer fairly against the rubric and max marks.',
            'Write constructive, easy-to-understand feedback with zero raw LaTeX/HTML/JSON artifacts.',
            STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
            'Return JSON { "scoreAwarded": number, "feedback": string }. Score must be between 0 and maxMarks.',
          ].join('\n'),
          prompt: `Question: ${params.question.stemMarkdown}\nReference Answer: ${expected}\nMax Marks: ${positiveMarks}\nStudent Answer: ${trimmed}`,
          schema: aiSubjectiveGradeStructuredSchema,
          temperature: 0.2,
          maxOutputTokens: 512,
        });
        const clamped = Math.max(
          0,
          Math.min(positiveMarks, Number(aiOut.data.scoreAwarded.toFixed(2))),
        );
        return {
          questionId: params.question.id,
          isCorrect: clamped >= positiveMarks * 0.5,
          marksAwarded: clamped,
          maxMarks: positiveMarks,
          aiEstimatedScore: clamped,
          isAiEstimated: true,
          evaluationNote: `AI-estimated rubric score (not officially evaluated): ${aiOut.data.feedback}`,
        };
      } catch {
        // Fall through cleanly to deterministic keyword rubric below
      }
    }

    const keywords = normalizeText(expected)
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    const uNorm = normalizeText(trimmed);
    const ratio =
      keywords.length === 0
        ? uNorm === normalizeText(expected)
          ? 1
          : 0
        : keywords.filter((kw) => uNorm.includes(kw)).length / keywords.length;
    const rubricScore = Number((positiveMarks * ratio).toFixed(2));
    return {
      questionId: params.question.id,
      isCorrect: ratio >= 0.5,
      marksAwarded: rubricScore,
      maxMarks: positiveMarks,
      aiEstimatedScore: rubricScore,
      isAiEstimated: true,
      evaluationNote:
        'Automated heuristic rubric estimate (not officially evaluated by an instructor).',
    };
  }

  async evaluateAttempt(params: {
    questions: QuestionWithRelations[];
    answerByQuestionId: Map<string, { selectedAnswer: string | null; sectionId: string | null }>;
    configSnapshot: TestAttemptDTO['configSnapshot'];
  }): Promise<{
    totalScore: number;
    maxScore: number;
    percentageScore: number;
    accuracyPercent: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    hasAiEstimatedSubjective: boolean;
    topicBreakdown: TestResultReportDTO['topicBreakdown'];
    subjectBreakdown: TestResultReportDTO['subjectBreakdown'];
    chapterBreakdown: NonNullable<TestResultReportDTO['chapterBreakdown']>;
    weakTopics: string[];
    recommendedActions: string[];
    evaluations: EvaluatedAnswerResult[];
  }> {
    const sectionMap = new Map(
      params.configSnapshot.sections.map((s) => [s.id, s]),
    );

    const evaluations: EvaluatedAnswerResult[] = [];
    const topicAgg = new Map<string, { correct: number; total: number }>();
    const subjectAgg = new Map<
      string,
      { score: number; maxScore: number; correct: number; total: number }
    >();

    let totalScore = 0;
    let maxScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let hasAiEstimatedSubjective = false;

    for (const q of params.questions) {
      const resp = params.answerByQuestionId.get(q.id);
      const section = resp?.sectionId ? sectionMap.get(resp.sectionId) : undefined;
      const ev = await this.evaluateSingleResponse({
        question: q,
        userAnswer: resp?.selectedAnswer ?? null,
        sectionPositiveMarks: section?.positiveMarks ?? params.configSnapshot.positiveMarks,
        sectionNegativeMarks: section?.negativeMarks ?? params.configSnapshot.negativeMarks,
      });

      evaluations.push(ev);
      totalScore += ev.marksAwarded;
      maxScore += ev.maxMarks;

      if (ev.isAiEstimated) hasAiEstimatedSubjective = true;
      if (ev.isCorrect === true) correctCount += 1;
      else if (ev.isCorrect === false) incorrectCount += 1;
      else unansweredCount += 1;

      const topicLabel = q.topic?.title ?? q.subtopic ?? 'General';
      const tEntry = topicAgg.get(topicLabel) ?? { correct: 0, total: 0 };
      tEntry.total += 1;
      if (ev.isCorrect === true) tEntry.correct += 1;
      topicAgg.set(topicLabel, tEntry);

      const subjLabel = q.subject?.name ?? 'General';
      const sEntry = subjectAgg.get(subjLabel) ?? {
        score: 0,
        maxScore: 0,
        correct: 0,
        total: 0,
      };
      sEntry.score += ev.marksAwarded;
      sEntry.maxScore += ev.maxMarks;
      sEntry.total += 1;
      if (ev.isCorrect === true) sEntry.correct += 1;
      subjectAgg.set(subjLabel, sEntry);
    }

    const attempted = correctCount + incorrectCount;
    const accuracyPercent =
      attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;

    const topicBreakdown = Array.from(topicAgg.entries()).map(([topicName, val]) => ({
      topicName,
      correct: val.correct,
      total: val.total,
      accuracyPercent:
        val.total > 0 ? Number(((val.correct / val.total) * 100).toFixed(2)) : 0,
    }));

    const subjectBreakdown = Array.from(subjectAgg.entries()).map(([subjectName, val]) => ({
      subjectName,
      score: Number(val.score.toFixed(2)),
      maxScore: Number(val.maxScore.toFixed(2)),
      correct: val.correct,
      total: val.total,
      accuracyPercent:
        val.total > 0 ? Number(((val.correct / val.total) * 100).toFixed(2)) : 0,
    }));

    const chapterBreakdown = topicBreakdown.map((item) => ({
      chapterTitle: item.topicName,
      correct: item.correct,
      total: item.total,
      accuracyPercent: item.accuracyPercent,
    }));

    const weakTopics = topicBreakdown
      .filter((item) => item.accuracyPercent < 70)
      .map((item) => item.topicName);

    const recommendedActions =
      weakTopics.length > 0
        ? [
            `Revise weak chapters/topics (${weakTopics.slice(0, 3).join(', ')}) in Revision Centre`,
            'Generate targeted Short Notes or Mind Maps for missed concepts',
            'Attempt a focused 10-question practice quiz after revising mistakes',
          ]
        : [
            'Strong performance across all tested chapters!',
            'Try a timed full-syllabus Mock Exam or increase difficulty to HARD',
          ];

    const roundedTotal = Number(totalScore.toFixed(2));
    const roundedMax = Number(maxScore.toFixed(2));
    const percentageScore =
      roundedMax > 0
        ? Number(Math.max(0, (roundedTotal / roundedMax) * 100).toFixed(2))
        : 0;

    return {
      totalScore: roundedTotal,
      maxScore: roundedMax,
      percentageScore,
      accuracyPercent,
      correctCount,
      incorrectCount,
      unansweredCount,
      hasAiEstimatedSubjective,
      topicBreakdown,
      subjectBreakdown,
      chapterBreakdown,
      weakTopics,
      recommendedActions,
      evaluations,
    };
  }
}

export const evaluationService = new EvaluationService();
