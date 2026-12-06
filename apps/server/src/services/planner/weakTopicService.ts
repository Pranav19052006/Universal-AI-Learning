import type { StudyActivityType, WeakTopicInsightDTO } from '@universal-ai-learning/shared';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { plannerRepository } from '../../repositories/planner.repository';

export class WeakTopicService {
  async detectWeakTopics(userId: string): Promise<WeakTopicInsightDTO[]> {
    const [signals, syllabus, revisionSchedules] = await Promise.all([
      plannerRepository.collectLearningSignalsForUser(userId),
      plannerRepository.listSyllabusProgressForUser(userId),
      plannerRepository.listRevisionSchedulesForUser(userId),
    ]);

    const agg = new Map<
      string,
      {
        topicName: string;
        subjectName: string;
        attempts: number;
        correct: number;
        totalTimeSeconds: number;
        slowCount: number;
        missedCount: number;
        overdueRevision: boolean;
        selfDifficulty: number | null;
      }
    >();

    const ensure = (topicName: string, subjectName: string) => {
      const key = `${subjectName.toLowerCase()}::${topicName.toLowerCase()}`;
      let entry = agg.get(key);
      if (!entry) {
        entry = {
          topicName,
          subjectName,
          attempts: 0,
          correct: 0,
          totalTimeSeconds: 0,
          slowCount: 0,
          missedCount: 0,
          overdueRevision: false,
          selfDifficulty: null,
        };
        agg.set(key, entry);
      }
      return { key, entry };
    };

    for (const resp of signals.testResponses) {
      const topicName = resp.question.topic?.title ?? resp.question.subtopic ?? 'Core Topic';
      const subjectName = resp.question.subject?.name ?? 'General';
      const { entry } = ensure(topicName, subjectName);
      if (resp.isCorrect !== null) {
        entry.attempts += 1;
        if (resp.isCorrect) entry.correct += 1;
        entry.totalTimeSeconds += resp.timeSpentSeconds;
        if (resp.timeSpentSeconds > resp.question.recommendedTimeSeconds * 1.3) {
          entry.slowCount += 1;
        }
      }
    }

    for (const inc of signals.incorrectQuestions) {
      const topicName = inc.question.topic?.title ?? inc.question.subtopic ?? 'Core Topic';
      const subjectName = inc.question.subject?.name ?? 'General';
      const { entry } = ensure(topicName, subjectName);
      entry.missedCount += inc.timesMissed;
      if (entry.attempts === 0) entry.attempts = inc.timesMissed;
    }

    const now = new Date();
    for (const rev of revisionSchedules) {
      if (rev.dueAt < now || rev.lastRating === 'AGAIN') {
        const { entry } = ensure(rev.topicName ?? rev.title.slice(0, 80), rev.subjectName ?? 'General');
        entry.overdueRevision = true;
      }
    }

    for (const syl of syllabus) {
      if (syl.selfDifficulty !== null && syl.selfDifficulty >= 4) {
        const { entry } = ensure(syl.topicTitle, syl.subjectName);
        entry.selfDifficulty = syl.selfDifficulty;
      }
    }

    const insights: WeakTopicInsightDTO[] = [];
    const tomorrowIso = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const todayIso = new Date().toISOString().slice(0, 10);

    for (const [topicKey, data] of agg.entries()) {
      const accuracy =
        data.attempts > 0 ? Number(((data.correct / data.attempts) * 100).toFixed(1)) : null;
      const avgTime =
        data.attempts > 0 ? Math.round(data.totalTimeSeconds / data.attempts) : null;

      const isWeakByAccuracy = accuracy !== null && accuracy < 65;
      const isWeakByMistakes = data.missedCount >= 1;
      const isWeakByDifficulty = (data.selfDifficulty ?? 0) >= 4;
      const isWeakBySlowSpeed = data.slowCount >= 2;

      if (!isWeakByAccuracy && !isWeakByMistakes && !isWeakByDifficulty && !isWeakBySlowSpeed && !data.overdueRevision) {
        continue;
      }

      const reasons: string[] = [];
      if (data.missedCount > 0) reasons.push(`Missed ${data.missedCount} time(s)`);
      if (isWeakByAccuracy) reasons.push(`Accuracy ${accuracy}% (<65%)`);
      if (isWeakBySlowSpeed) reasons.push(`Slow solving speed (${avgTime}s avg)`);
      if (data.overdueRevision) reasons.push('Overdue/forgotten spaced revision');
      if (isWeakByDifficulty) reasons.push(`Self-rated difficulty ${data.selfDifficulty}/5`);

      // Enforce minimum data threshold before making high-confidence conclusions
      const sampleCount = data.attempts + data.missedCount;
      const confidence: WeakTopicInsightDTO['confidence'] =
        sampleCount >= 3 ? 'HIGH' : sampleCount >= 2 ? 'MODERATE' : 'LOW_DATA';

      if (confidence === 'LOW_DATA') {
        reasons.push('Preliminary signal (fewer than 2 attempts)');
      }

      const suggestedPracticeType: StudyActivityType =
        data.missedCount >= 2
          ? 'REVIEW_MISTAKES'
          : isWeakByAccuracy
            ? 'COMPLETE_DPP'
            : 'REVISE_CHAPTER';

      const recommendedAction =
        suggestedPracticeType === 'REVIEW_MISTAKES'
          ? `Re-solve missed questions and log mistake notes for ${data.topicName}.`
          : suggestedPracticeType === 'COMPLETE_DPP'
            ? `Generate a Weak-Topic DPP focusing on ${data.topicName}.`
            : `Complete a spaced revision cycle for ${data.topicName}.`;

      insights.push({
        topicKey,
        topicName: data.topicName,
        subjectName: data.subjectName,
        reason: reasons.join(' • '),
        accuracyPercent: accuracy,
        avgTimeSeconds: avgTime,
        missedCount: data.missedCount,
        confidence,
        recommendedAction,
        suggestedPracticeType,
        suggestedRevisionDate: data.overdueRevision ? todayIso : tomorrowIso,
      });

      await prisma.topicMastery
        .upsert({
          where: { userId_topicKey: { userId, topicKey: topicKey.slice(0, 160) } },
          update: {
            attemptsCount: data.attempts,
            correctCount: data.correct,
            avgTimeSeconds: avgTime ?? 0,
            masteryScore: new Prisma.Decimal(accuracy ?? 0),
            isWeakTopic: true,
            weakReason: reasons.join(' • ').slice(0, 300),
            lastEvaluatedAt: new Date(),
          },
          create: {
            userId,
            topicKey: topicKey.slice(0, 160),
            subjectName: data.subjectName,
            topicName: data.topicName,
            attemptsCount: data.attempts,
            correctCount: data.correct,
            avgTimeSeconds: avgTime ?? 0,
            masteryScore: new Prisma.Decimal(accuracy ?? 0),
            isWeakTopic: true,
            weakReason: reasons.join(' • ').slice(0, 300),
            lastEvaluatedAt: new Date(),
          },
        })
        .catch(() => undefined);
    }

    insights.sort((a, b) => b.missedCount - a.missedCount);
    return insights;
  }
}

export const weakTopicService = new WeakTopicService();
