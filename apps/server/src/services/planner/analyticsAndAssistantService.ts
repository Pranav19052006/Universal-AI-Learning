import { AIFeatureType, StudyTaskStatus } from '@prisma/client';
import type {
  ComprehensiveAnalyticsDTO,
  StudyAssistantResponseDTO,
} from '@universal-ai-learning/shared';
import { env } from '../../config/env';
import { plannerRepository } from '../../repositories/planner.repository';
import { aiStudyAssistantStructuredSchema } from '../../validators/planner.validator';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { STUDENT_FRIENDLY_CONTENT_SHORT_RULE } from '../ai/promptTemplates';
import { studyPlannerService } from './studyPlannerService';
import { weakTopicService } from './weakTopicService';

export class AnalyticsAndAssistantService {
  async getComprehensiveAnalytics(userId: string): Promise<ComprehensiveAnalyticsDTO> {
    const [sessions, plans, signals, revisions] = await Promise.all([
      plannerRepository.listStudySessionsForUser(userId),
      plannerRepository.listStudyPlansForUser(userId),
      plannerRepository.collectLearningSignalsForUser(userId),
      plannerRepository.listRevisionSchedulesForUser(userId),
    ]);

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const monthAgo = new Date(now.getTime() - 30 * 86_400_000);

    let dailyMinutes = 0;
    let weeklyMinutes = 0;
    let monthlyMinutes = 0;
    const activeDates = new Set<string>();
    const dailyTrendMap = new Map<string, number>();

    for (const s of sessions) {
      const dIso = s.startedAt.toISOString().slice(0, 10);
      activeDates.add(dIso);
      dailyTrendMap.set(dIso, (dailyTrendMap.get(dIso) ?? 0) + s.durationMinutes);
      if (s.startedAt >= startOfDay) dailyMinutes += s.durationMinutes;
      if (s.startedAt >= weekAgo) weeklyMinutes += s.durationMinutes;
      if (s.startedAt >= monthAgo) monthlyMinutes += s.durationMinutes;
    }

    const allTasks = plans.flatMap((p) => p.tasks);
    const completedTasks = allTasks.filter((t) => t.status === StudyTaskStatus.COMPLETED).length;
    const pendingTasks = allTasks.filter(
      (t) => t.status === StudyTaskStatus.PENDING || t.status === StudyTaskStatus.IN_PROGRESS,
    ).length;
    const missedTasks = allTasks.filter((t) => t.status === StudyTaskStatus.MISSED).length;

    let correctAnswers = 0;
    let incorrectAnswers = 0;
    let totalTime = 0;
    const subjectAgg = new Map<string, { correct: number; total: number }>();
    const chapterAgg = new Map<string, { correct: number; total: number }>();

    for (const r of signals.testResponses) {
      if (r.isCorrect === null) continue;
      totalTime += r.timeSpentSeconds;
      if (r.isCorrect) correctAnswers += 1;
      else incorrectAnswers += 1;

      const sName = r.question.subject?.name ?? 'General';
      const sEntry = subjectAgg.get(sName) ?? { correct: 0, total: 0 };
      sEntry.total += 1;
      if (r.isCorrect) sEntry.correct += 1;
      subjectAgg.set(sName, sEntry);

      const cTitle = r.question.chapter?.title ?? 'Core Chapter';
      const cEntry = chapterAgg.get(cTitle) ?? { correct: 0, total: 0 };
      cEntry.total += 1;
      if (r.isCorrect) cEntry.correct += 1;
      chapterAgg.set(cTitle, cEntry);
    }

    const questionsAttempted = correctAnswers + incorrectAnswers;
    const accuracyPercent =
      questionsAttempted > 0
        ? Number(((correctAnswers / questionsAttempted) * 100).toFixed(1))
        : 0;
    const avgTimePerQuestionSeconds =
      questionsAttempted > 0 ? Math.round(totalTime / questionsAttempted) : 0;

    const subjectPerformance = Array.from(subjectAgg.entries()).map(([subjectName, v]) => ({
      subjectName,
      correct: v.correct,
      total: v.total,
      accuracyPercent: v.total > 0 ? Number(((v.correct / v.total) * 100).toFixed(1)) : 0,
    }));

    const scoreProgression = signals.testAttempts.map((a) => {
      const totalS = Number(a.totalScore ?? 0);
      const maxS = Math.max(1, Number(a.maxScore));
      return {
        title: a.title,
        scorePercent: Number(((totalS / maxS) * 100).toFixed(1)),
        accuracyPercent: Number(a.accuracyPercent ?? 0),
        date: (a.submittedAt ?? a.startedAt).toISOString(),
      };
    });

    const avgScorePercent =
      scoreProgression.length > 0
        ? Number(
            (
              scoreProgression.reduce((acc, s) => acc + s.scorePercent, 0) /
              scoreProgression.length
            ).toFixed(1),
          )
        : null;

    const totalRevAttempts = revisions.reduce((sum, r) => sum + r.reviewCount, 0);
    const totalRevCorrect = revisions.reduce((sum, r) => sum + r.correctReviews, 0);

    return {
      study: {
        dailyMinutes,
        weeklyMinutes,
        monthlyMinutes,
        completedTasks,
        pendingTasks,
        missedTasks,
        consistencyDays: activeDates.size,
        dailyTrend: Array.from(dailyTrendMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-14)
          .map(([date, minutes]) => ({ date, minutes })),
      },
      practice: {
        questionsAttempted,
        correctAnswers,
        incorrectAnswers,
        accuracyPercent,
        avgTimePerQuestionSeconds,
        subjectPerformance,
        chapterPerformance: Array.from(chapterAgg.entries()).map(([chapterTitle, v]) => ({
          chapterTitle,
          correct: v.correct,
          total: v.total,
          accuracyPercent: v.total > 0 ? Number(((v.correct / v.total) * 100).toFixed(1)) : 0,
        })),
      },
      examination: {
        mockTestsCompleted: signals.testAttempts.length,
        avgScorePercent,
        scoreProgression,
        strongSubjects: subjectPerformance
          .filter((s) => s.accuracyPercent >= 75)
          .map((s) => s.subjectName),
        weakSubjects: subjectPerformance
          .filter((s) => s.accuracyPercent < 60)
          .map((s) => s.subjectName),
      },
      revision: {
        topicsRevised: revisions.filter((r) => r.reviewCount > 0).length,
        overdueRevisions: revisions.filter(
          (r) => r.dueAt < startOfDay && r.status !== 'COMPLETED',
        ).length,
        revisionAccuracyPercent:
          totalRevAttempts > 0
            ? Number(((totalRevCorrect / totalRevAttempts) * 100).toFixed(1))
            : 0,
        repeatedMistakesCount: signals.incorrectQuestions.filter((i) => i.timesMissed >= 2)
          .length,
      },
      honestyNotice:
        'All metrics reflect your recorded study sessions, tests, DPPs, and revisions. Unsupported rank or percentile predictions are omitted.',
    };
  }

  async askStudyAssistant(
    userId: string,
    question: string,
    useAi = true,
  ): Promise<StudyAssistantResponseDTO> {
    const [analytics, countdown, weakTopics, plans] = await Promise.all([
      this.getComprehensiveAnalytics(userId),
      studyPlannerService.getExamCountdown(userId),
      weakTopicService.detectWeakTopics(userId),
      plannerRepository.listStudyPlansForUser(userId),
    ]);

    const todayIso = new Date().toISOString().slice(0, 10);
    const todaysPendingTasks = plans
      .flatMap((p) => p.tasks)
      .filter(
        (t) =>
          t.status === StudyTaskStatus.PENDING &&
          t.scheduledDate.toISOString().slice(0, 10) <= todayIso,
      )
      .slice(0, 5);

    if (useAi && aiProvider.isConfigured()) {
      const out = await runLoggedAI(
        { userId, feature: AIFeatureType.TUTOR },
        async () => {
          const res = await aiProvider.generateStructured({
            systemInstruction: [
              'You are the VIDYA Smart Study Assistant. Answer ONLY using the supplied student metrics.',
              'Never fabricate test scores, syllabus completion, or guarantee exam ranks.',
              'Write warmly in simple student-friendly language without raw JSON, internal field names, or technical jargon.',
              STUDENT_FRIENDLY_CONTENT_SHORT_RULE,
              'Return JSON { "answerMarkdown": string, "recommendations": [{ "title": string, "actionType": "LEARN_CONCEPT"|"SOLVE_PRACTICE"|"COMPLETE_DPP"|"TAKE_MOCK_TEST"|"REVISE_CHAPTER"|"REVIEW_MISTAKES", "estimatedMinutes": number }] }.',
            ].join('\n'),
            prompt: `Student Question: ${question}\nCountdown: ${JSON.stringify(countdown)}\nStudy & Exam Analytics: ${JSON.stringify(analytics)}\nWeak Topics: ${JSON.stringify(weakTopics.slice(0, 5))}\nPending Tasks Today: ${JSON.stringify(todaysPendingTasks.map((t) => t.topicTitle))}`,
            schema: aiStudyAssistantStructuredSchema,
            temperature: 0.25,
          });
          return {
            result: res,
            providerUsed: res.providerUsed,
            modelUsed: res.modelUsed,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            latencyMs: res.latencyMs,
          };
        },
      );

      return {
        question,
        answerMarkdown: out.data.answerMarkdown,
        usedAi: true,
        recommendations: out.data.recommendations.map((r) => ({
          title: r.title,
          actionType: r.actionType ?? 'REVISE_CHAPTER',
          estimatedMinutes: r.estimatedMinutes ?? 30,
        })),
      };
    }

    // Deterministic data-grounded summary when no AI provider is configured or useAi=false
    const lines = [
      `**Goal Status (${countdown.goalTitle}):** ${countdown.daysRemaining !== null ? `${countdown.daysRemaining} days remaining` : 'No exam date set'} • Syllabus ${countdown.completionPercent}% completed (${countdown.completedCount}/${countdown.totalItems}).`,
      `**Study Activity:** ${analytics.study.weeklyMinutes} mins logged in the last 7 days • ${analytics.study.completedTasks} completed / ${analytics.study.pendingTasks} pending tasks.`,
      `**Weak Topics Detected (${weakTopics.length}):** ${weakTopics.slice(0, 3).map((w) => `${w.topicName} (${w.reason})`).join('; ') || 'No weak topics flagged yet (need >=2 attempts for high confidence).'}`,
      `**Priority Focus Today:** ${todaysPendingTasks.map((t) => `${t.topicTitle} (${t.estimatedMinutes}m)`).join(', ') || 'Schedule or generate your daily plan to begin.'}`,
    ];

    const recommendations: StudyAssistantResponseDTO['recommendations'] = [
      ...todaysPendingTasks.slice(0, 2).map((t) => ({
        title: t.topicTitle,
        actionType: t.activityType,
        estimatedMinutes: t.estimatedMinutes,
      })),
      ...weakTopics.slice(0, 2).map((w) => ({
        title: `Revise ${w.topicName}`,
        actionType: w.suggestedPracticeType,
        estimatedMinutes: 30,
      })),
    ];

    return {
      question,
      answerMarkdown: lines.join('\n\n'),
      usedAi: false,
      recommendations,
    };
  }
}

export const analyticsAndAssistantService = new AnalyticsAndAssistantService();
