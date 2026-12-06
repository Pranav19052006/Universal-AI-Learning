import { AchievementConditionType, AIFeatureType, NotificationCategory } from '@prisma/client';
import type {
  AchievementDTO,
  DailyMotivationQuoteDTO,
  MotivationDashboardDTO,
  StudentPointsDTO,
  StudentStreakDTO,
} from '@universal-ai-learning/shared';
import { z } from 'zod';
import { env } from '../../config/env';
import { engagementRepository } from '../../repositories/engagement.repository';
import { AppError } from '../../utils/AppError';
import { aiProvider, runLoggedAI } from '../ai/aiProvider';
import { getLocalClockInTimezone, notificationAndReminderService } from '../notifications/notificationAndReminderService';

const CURATED_BILINGUAL_QUOTES: Array<{
  quoteEn: string;
  quoteHi: string;
  authorOrSource: string;
}> = [
  {
    quoteEn:
      'Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.',
    quoteHi: 'सपने, सपने, सपने देखें। सपने विचारों में बदलते हैं और विचार कर्म में फलित होते हैं।',
    authorOrSource: 'Dr. A.P.J. Abdul Kalam',
  },
  {
    quoteEn: 'Arise, awake, and stop not till the goal is reached.',
    quoteHi: 'उठो, जागो और तब तक मत रुको जब तक लक्ष्य प्राप्त न हो जाए।',
    authorOrSource: 'Swami Vivekananda',
  },
  {
    quoteEn:
      'Small daily disciplined study sessions compound into extraordinary exam mastery.',
    quoteHi: 'प्रतिदिन का छोटा और अनुशासित अभ्यास ही परीक्षा में असाधारण सफलता की नींव रखता है।',
    authorOrSource: 'VIDYA × VIGYAN',
  },
  {
    quoteEn:
      'Ask questions fearlessly, verify concepts deeply, and build understanding step by step.',
    quoteHi: 'निडर होकर प्रश्न पूछें, अवधारणाओं को गहराई से समझें और कदम-दर-कदम आगे बढ़ें।',
    authorOrSource: 'VIDYA × VIGYAN',
  },
  {
    quoteEn:
      'Learning gives creativity, creativity leads to thinking, thinking provides knowledge, and knowledge makes you great.',
    quoteHi: 'सीखने से रचनात्मकता आती है, रचनात्मकता सोच जगाती है, सोच ज्ञान देती है और ज्ञान आपको महान बनाता है।',
    authorOrSource: 'Dr. A.P.J. Abdul Kalam',
  },
  {
    quoteEn:
      'Every solved mistake today is one less hurdle waiting for you in the examination hall.',
    quoteHi: 'आज सुधारी गई हर गलती परीक्षा कक्ष में आपके रास्ते की एक बाधा कम कर देती है।',
    authorOrSource: 'VIDYA × VIGYAN',
  },
  {
    quoteEn:
      'True science and true knowledge flourish wherever curiosity meets patience.',
    quoteHi: 'जहाँ जिज्ञासा और धैर्य मिलते हैं, वहीं सच्चा ज्ञान और विज्ञान पनपता है।',
    authorOrSource: 'VIDYA × VIGYAN',
  },
];

const quoteSchema = z.object({
  quoteEn: z.string().min(10).max(400),
  quoteHi: z.string().min(10).max(500),
});

const inFlightDailyQuotes = new Map<string, Promise<DailyMotivationQuoteDTO>>();

function mapDailyQuoteDTO(row: {
  id: string;
  dateKey: string;
  quoteEn: string;
  quoteHi: string;
  authorOrSource: string;
  isSaved: boolean;
  isAiGenerated: boolean;
  providerUsed: string | null;
  createdAt: Date;
}): DailyMotivationQuoteDTO {
  return {
    id: row.id,
    dateKey: row.dateKey,
    quoteEn: row.quoteEn,
    quoteHi: row.quoteHi,
    authorOrSource: row.authorOrSource,
    isSaved: row.isSaved,
    isAiGenerated: row.isAiGenerated,
    providerUsed: row.providerUsed,
    createdAt: row.createdAt.toISOString(),
  };
}

function daysBetweenDateKeys(prevKey: string, nextKey: string): number {
  const prev = new Date(`${prevKey}T00:00:00.000Z`).getTime();
  const next = new Date(`${nextKey}T00:00:00.000Z`).getTime();
  if (Number.isNaN(prev) || Number.isNaN(next)) return 0;
  return Math.round((next - prev) / (24 * 60 * 60 * 1000));
}

function mapStreakDTO(s: {
  currentStreak: number;
  longestStreak: number;
  timezone: string;
  lastActivityDateKey: string | null;
  totalActiveDays: number;
}): StudentStreakDTO {
  return {
    currentStreak: s.currentStreak,
    longestStreak: s.longestStreak,
    timezone: s.timezone,
    lastActivityDateKey: s.lastActivityDateKey,
    totalActiveDays: s.totalActiveDays,
  };
}

function mapPointsDTO(p: {
  totalPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  level: number;
}): StudentPointsDTO {
  return {
    totalPoints: p.totalPoints,
    weeklyPoints: p.weeklyPoints,
    monthlyPoints: p.monthlyPoints,
    level: p.level,
    nextLevelPoints: p.level * 150,
  };
}

export class MotivationService {
  /**
   * Records genuine learning activity in the student's configured IANA timezone.
   * Handles consecutive calendar days, same-day idempotency, and missed-day resets.
   */
  async recordLearningActivityCheckin(
    userId: string,
    timezoneInput?: string,
    activityDate?: Date,
  ): Promise<StudentStreakDTO> {
    const existing = await engagementRepository.getOrCreateStreak(
      userId,
      timezoneInput ?? 'Asia/Kolkata',
    );
    const tz = timezoneInput ?? existing.timezone ?? 'Asia/Kolkata';
    const now = activityDate ?? new Date();
    const { dateKey } = getLocalClockInTimezone(now, tz);

    if (!existing.lastActivityDateKey) {
      const updated = await engagementRepository.updateStreak(userId, {
        currentStreak: 1,
        longestStreak: Math.max(1, existing.longestStreak),
        timezone: tz,
        lastActivityDateKey: dateKey,
        totalActiveDays: existing.totalActiveDays + 1,
      });
      return mapStreakDTO(updated);
    }

    const diff = daysBetweenDateKeys(existing.lastActivityDateKey, dateKey);
    if (diff <= 0) {
      // Same local calendar day (or clock earlier across westward timezone travel): preserve idempotency
      if (tz !== existing.timezone) {
        const updated = await engagementRepository.updateStreak(userId, {
          currentStreak: existing.currentStreak,
          longestStreak: existing.longestStreak,
          timezone: tz,
          lastActivityDateKey: existing.lastActivityDateKey,
          totalActiveDays: existing.totalActiveDays,
        });
        return mapStreakDTO(updated);
      }
      return mapStreakDTO(existing);
    }

    const nextStreak = diff === 1 ? existing.currentStreak + 1 : 1;
    const longestStreak = Math.max(existing.longestStreak, nextStreak);
    const updated = await engagementRepository.updateStreak(userId, {
      currentStreak: nextStreak,
      longestStreak,
      timezone: tz,
      lastActivityDateKey: dateKey,
      totalActiveDays: existing.totalActiveDays + 1,
    });
    return mapStreakDTO(updated);
  }

  /**
   * Evaluates achievement unlock rules strictly from verified database records.
   * Never awards achievements without evidence or duplicates points.
   */
  async evaluateAndListAchievements(userId: string): Promise<{
    achievements: AchievementDTO[];
    newlyUnlockedCodes: string[];
    points: StudentPointsDTO;
    streak: StudentStreakDTO;
    signals: Awaited<ReturnType<typeof engagementRepository.collectStudentProgressSignals>>;
  }> {
    const [catalog, existingAwards, signals, streakRecord, pointsRecord] =
      await Promise.all([
        engagementRepository.ensureAchievementCatalog(),
        engagementRepository.listUserAchievements(userId),
        engagementRepository.collectStudentProgressSignals(userId),
        engagementRepository.getOrCreateStreak(userId),
        engagementRepository.getOrCreatePoints(userId),
      ]);

    const awardedMap = new Map(existingAwards.map((a) => [a.achievementId, a]));

    // Check topic accuracy improvement from real mastery or submitted test series
    const hasTopicMasteryGain = signals.topicMasteries.some(
      (t) => Number(t.masteryScore) >= 70 && t.attemptsCount >= 3,
    );
    const numericAccuracies = signals.submittedTests
      .map((t) => (t.accuracyPercent !== null ? Number(t.accuracyPercent) : null))
      .filter((v): v is number => v !== null);
    const hasTestAccuracyGain =
      numericAccuracies.length >= 2 &&
      numericAccuracies[numericAccuracies.length - 1]! > numericAccuracies[0]!;
    const accuracyImprovementProgress = hasTopicMasteryGain || hasTestAccuracyGain ? 1 : 0;

    // Check completed roadmap / learning goal
    const completedGoalRoadmaps = signals.goals.filter((g) => {
      const done = Array.isArray(g.completedChaptersJson)
        ? g.completedChaptersJson.length
        : 0;
      const pending = Array.isArray(g.pendingChaptersJson)
        ? g.pendingChaptersJson.length
        : 0;
      return done > 0 && pending === 0;
    }).length;
    const roadmapProgress = Math.max(signals.completedPlansCount, completedGoalRoadmaps);

    // Check genuine completed coding project milestone (Part 10 / technical goal)
    const completedCodingProjects = signals.goals.filter((g) => {
      const tags = Array.isArray(g.skillTagsJson) ? g.skillTagsJson.map(String) : [];
      const isCodingGoal =
        /coding|project|software|programming/i.test(g.targetTitle) ||
        tags.some((tag) => /coding|project|python|javascript|typescript/i.test(tag));
      const done = Array.isArray(g.completedChaptersJson)
        ? g.completedChaptersJson.length
        : 0;
      const pending = Array.isArray(g.pendingChaptersJson)
        ? g.pendingChaptersJson.length
        : 0;
      return isCodingGoal && done > 0 && pending === 0;
    }).length;

    const effectiveStreak = Math.max(
      streakRecord.currentStreak,
      streakRecord.longestStreak,
    );

    const progressForCondition = (cond: AchievementConditionType): number => {
      switch (cond) {
        case AchievementConditionType.STUDY_SESSIONS:
          return signals.studySessionsCount;
        case AchievementConditionType.COMPLETED_CHAPTERS:
          return signals.completedChaptersCount;
        case AchievementConditionType.MOCK_TESTS:
          return signals.submittedTests.length;
        case AchievementConditionType.REVISION_SESSIONS:
          return signals.revisionAttemptsCount;
        case AchievementConditionType.STREAK_DAYS:
          return effectiveStreak;
        case AchievementConditionType.QUESTIONS_ATTEMPTED:
          return signals.questionsAttemptedCount;
        case AchievementConditionType.TOPIC_ACCURACY_IMPROVEMENT:
          return accuracyImprovementProgress;
        case AchievementConditionType.COMPLETED_ROADMAP:
          return roadmapProgress;
        case AchievementConditionType.COMPLETED_CODING_PROJECT:
          return completedCodingProjects;
      }
    };

    const newlyUnlockedCodes: string[] = [];
    let updatedPoints = pointsRecord;

    for (const def of catalog) {
      const currentVal = progressForCondition(def.conditionType);
      if (currentVal >= def.threshold && !awardedMap.has(def.id)) {
        const award = await engagementRepository.awardAchievement({
          userId,
          achievementId: def.id,
          evidenceJson: {
            conditionType: def.conditionType,
            observedValue: currentVal,
            threshold: def.threshold,
          },
        });
        awardedMap.set(def.id, award);
        newlyUnlockedCodes.push(def.code);
        updatedPoints = await engagementRepository.addPoints(userId, def.points);

        await notificationAndReminderService.dispatchNotification({
          userId,
          category: NotificationCategory.MILESTONE,
          title: `Achievement Unlocked: ${def.title}`,
          body: `${def.description} (+${def.points} points earned from verified progress).`,
          deepLink: '/motivation/achievements',
          dedupeKeyPrefix: `ACH:${userId}:${def.code}`,
        });
      }
    }

    const achievements: AchievementDTO[] = catalog.map((def) => {
      const earned = awardedMap.get(def.id);
      const progress = Math.min(def.threshold, progressForCondition(def.conditionType));
      return {
        id: def.id,
        code: def.code,
        title: def.title,
        description: def.description,
        category: def.category,
        points: def.points,
        conditionType: def.conditionType,
        threshold: def.threshold,
        currentProgress: progress,
        earned: Boolean(earned),
        earnedAt: earned ? earned.earnedAt.toISOString() : null,
      };
    });

    return {
      achievements,
      newlyUnlockedCodes,
      points: mapPointsDTO(updatedPoints),
      streak: mapStreakDTO(streakRecord),
      signals,
    };
  }

  async getMotivationDashboard(userId: string): Promise<MotivationDashboardDTO> {
    const evalResult = await this.evaluateAndListAchievements(userId);
    const { achievements, newlyUnlockedCodes, points, streak, signals } = evalResult;

    const weakTopics = signals.topicMasteries.filter((t) => t.isWeakTopic);
    let dailyMessage =
      'Every focused block counts. Start with one small 25-minute task to build momentum today.';
    if (streak.currentStreak >= 7) {
      dailyMessage = `Strong consistency — ${streak.currentStreak} active learning days in a row. Keep sessions balanced and sustainable.`;
    } else if (signals.weeklyStudyMinutes >= 120) {
      dailyMessage = `You have invested ${signals.weeklyStudyMinutes} minutes of focused study this week across ${signals.weeklySessionsCount} sessions.`;
    } else if (signals.weeklyRevisionsCount > 0) {
      dailyMessage = `Great memory reinforcement — ${signals.weeklyRevisionsCount} spaced revision reviews completed this week.`;
    }

    const encouragementNote =
      weakTopics.length > 0
        ? `Challenging areas like ${weakTopics[0]!.topicName} take iterative practice — steady short reviews steadily turn tough topics into strengths.`
        : 'Steady practice and timely revisions build durable mastery over time.';

    const milestoneHighlights: Array<{ title: string; detail: string }> = [
      {
        title: 'Study Sessions Logged',
        detail: `${signals.studySessionsCount} total completed sessions`,
      },
      {
        title: 'Syllabus Chapters Completed',
        detail: `${signals.completedChaptersCount} chapters/topics marked complete`,
      },
      {
        title: 'Questions Practiced',
        detail: `${signals.questionsAttemptedCount} mock and DPP questions answered`,
      },
      {
        title: 'Spaced Revisions',
        detail: `${signals.revisionAttemptsCount} recall reviews completed`,
      },
    ];

    return {
      dailyMessage,
      encouragementNote,
      weeklySummary: {
        studyMinutes: signals.weeklyStudyMinutes,
        sessionsCount: signals.weeklySessionsCount,
        completedTasks: signals.weeklyCompletedTasksCount,
        revisionsCompleted: signals.weeklyRevisionsCount,
        testsCompleted: signals.submittedTests.length,
      },
      streak,
      points,
      recentAchievements: achievements.filter((a) => a.earned).slice(0, 6),
      milestoneHighlights,
      newlyUnlockedCodes,
    };
  }

  async getStreakSummary(userId: string) {
    const streak = await engagementRepository.getOrCreateStreak(userId);
    const points = await engagementRepository.getOrCreatePoints(userId);
    return {
      streak: mapStreakDTO(streak),
      points: mapPointsDTO(points),
    };
  }

  private async generateAndStoreQuote(
    userId: string,
    dateKey: string,
    forceFresh: boolean,
  ): Promise<DailyMotivationQuoteDTO> {
    const recent = await engagementRepository.listRecentDailyQuotes(userId, 20);
    const seenTexts = new Set(recent.map((q) => q.quoteEn.trim().toLowerCase()));

    if (aiProvider.isConfigured()) {
      try {
        const avoidSnippet =
          recent.length > 0
            ? `Avoid repeating or closely paraphrasing any of these recent quotes:\n${recent
                .slice(0, 8)
                .map((q) => `- "${q.quoteEn}"`)
                .join('\n')}`
            : '';

        const structured = await runLoggedAI(
          {
            userId,
            feature: AIFeatureType.REVISION,
          },
          async () => {
            const out = await aiProvider.generateStructured({
              temperature: forceFresh ? 0.85 : 0.65,
              maxOutputTokens: 700,
              timeoutMs: 6000,
              schema: quoteSchema,
              systemInstruction:
                'You are VIDYA × VIGYAN motivational companion for Indian learners (school, college, NEET/JEE, UPSC/GATE). Generate concise, uplifting, original study wisdom in BOTH English (quoteEn) and natural Hindi (quoteHi). Do NOT invent, attribute, or claim quotes from real people or historical authors.',
              prompt: `Create one original, empowering study motivational quote for today (${dateKey}) with an accurate natural Hindi translation/adaptation. Do not include any author attribution.\n${avoidSnippet}\nReturn JSON with keys: quoteEn, quoteHi.`,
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

        if (!seenTexts.has(structured.data.quoteEn.trim().toLowerCase())) {
          const created = await engagementRepository.createDailyQuote({
            userId,
            dateKey,
            quoteEn: structured.data.quoteEn.trim(),
            quoteHi: structured.data.quoteHi.trim(),
            authorOrSource: 'VIDYA × VIGYAN AI',
            isAiGenerated: true,
            providerUsed: structured.providerUsed,
          });
          return mapDailyQuoteDTO(created);
        }
      } catch {
        // Gracefully fall back to curated non-repeating pool if AI quota/connection fails
      }
    }

    const candidate =
      CURATED_BILINGUAL_QUOTES.find(
        (q) => !seenTexts.has(q.quoteEn.trim().toLowerCase()),
      ) ??
      CURATED_BILINGUAL_QUOTES[recent.length % CURATED_BILINGUAL_QUOTES.length]!;

    const created = await engagementRepository.createDailyQuote({
      userId,
      dateKey,
      quoteEn: candidate.quoteEn,
      quoteHi: candidate.quoteHi,
      authorOrSource: candidate.authorOrSource,
      isAiGenerated: false,
      providerUsed: null,
    });
    return mapDailyQuoteDTO(created);
  }

  async getDailyQuote(userId: string): Promise<DailyMotivationQuoteDTO> {
    const streak = await engagementRepository.getOrCreateStreak(userId);
    const { dateKey } = getLocalClockInTimezone(new Date(), streak.timezone || 'Asia/Kolkata');
    const existingToday = await engagementRepository.findLatestDailyQuote(userId, dateKey);
    if (existingToday) {
      return mapDailyQuoteDTO(existingToday);
    }
    const dedupKey = `${userId}:${dateKey}`;
    const inflight = inFlightDailyQuotes.get(dedupKey);
    if (inflight) {
      return inflight;
    }
    const task = this.generateAndStoreQuote(userId, dateKey, false).finally(() => {
      inFlightDailyQuotes.delete(dedupKey);
    });
    inFlightDailyQuotes.set(dedupKey, task);
    return task;
  }

  async refreshDailyQuote(userId: string): Promise<DailyMotivationQuoteDTO> {
    const streak = await engagementRepository.getOrCreateStreak(userId);
    const { dateKey } = getLocalClockInTimezone(new Date(), streak.timezone || 'Asia/Kolkata');
    return this.generateAndStoreQuote(userId, dateKey, true);
  }

  async toggleSaveQuote(
    userId: string,
    quoteId: string,
    isSaved?: boolean,
  ): Promise<DailyMotivationQuoteDTO> {
    const updated = await engagementRepository.toggleSaveDailyQuote(userId, quoteId, isSaved);
    if (!updated) {
      throw new AppError(404, 'NOT_FOUND', 'Motivational quote not found.');
    }
    return mapDailyQuoteDTO(updated);
  }

  async listSavedQuotes(userId: string): Promise<DailyMotivationQuoteDTO[]> {
    const rows = await engagementRepository.listSavedDailyQuotes(userId);
    return rows.map(mapDailyQuoteDTO);
  }
}

export const motivationService = new MotivationService();
