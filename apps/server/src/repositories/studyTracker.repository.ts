import crypto from 'node:crypto';
import {
  RevisionScheduleStatus,
  RevisionSourceKind,
  StudyActivityType,
  SyllabusTopicStatus,
} from '@prisma/client';
import { prisma } from '../config/database';

function todayIsoDate(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function daysBetweenDates(a: string, b: string): number {
  const ta = Date.parse(`${a}T00:00:00Z`);
  const tb = Date.parse(`${b}T00:00:00Z`);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
  return Math.round((tb - ta) / 86400000);
}

export interface StudyTrackerSnapshot {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  dailyActivities: Array<{
    date: string;
    minutesStudied: number;
    sessionsCount: number;
    topicsStudied: string[];
  }>;
  lecturesCompleted: Array<{
    id: string;
    resourceId: string | null;
    title: string;
    subject: string;
    topic: string;
    sourceUrl: string | null;
    minutes: number;
    completedAt: string;
  }>;
  mistakeNotebook: Array<{
    id: string;
    topic: string;
    subject: string;
    prompt: string;
    yourAnswer: string;
    correctAnswer: string;
    explanation: string | null;
    reviewed: boolean;
    createdAt: string;
  }>;
  syllabusCompletion: Array<{
    id: string;
    subject: string;
    chapter: string;
    topic: string;
    completed: boolean;
  }>;
  weeklyTestResults: Array<{
    id: string;
    title: string;
    weekStartDate: string;
    topicsTested: string[];
    weakTopics: string[];
    totalQuestions: number;
    correctCount: number;
    accuracyPercent: number;
    takenAt: string;
  }>;
  revisionSchedule: Array<{
    id: string;
    topic: string;
    subject: string;
    dueDate: string;
    completed: boolean;
  }>;
  studiedTopicsLast7Days: string[];
  weakTopics: string[];
  weeklyTestDue: boolean;
}

export class StudyTrackerRepository {
  private async updateStreak(userId: string): Promise<void> {
    const today = todayIsoDate();
    const existing = await prisma.studentStreak.findUnique({ where: { userId } });
    if (!existing) {
      await prisma.studentStreak.create({
        data: {
          userId,
          currentStreak: 1,
          longestStreak: 1,
          lastActivityDateKey: today,
          totalActiveDays: 1,
        },
      });
      return;
    }

    if (existing.lastActivityDateKey === today) {
      return;
    }

    const gap = existing.lastActivityDateKey
      ? daysBetweenDates(existing.lastActivityDateKey, today)
      : 999;

    const nextCurrent = gap === 1 ? existing.currentStreak + 1 : 1;
    const nextLongest = Math.max(existing.longestStreak, nextCurrent);

    await prisma.studentStreak.update({
      where: { userId },
      data: {
        currentStreak: nextCurrent,
        longestStreak: nextLongest,
        lastActivityDateKey: today,
        totalActiveDays: existing.totalActiveDays + 1,
      },
    });
  }

  async recordActivity(
    userId: string,
    input: {
      minutes: number;
      subject?: string;
      topic?: string;
      activityType?: StudyActivityType;
    },
  ): Promise<StudyTrackerSnapshot> {
    await prisma.studySession.create({
      data: {
        userId,
        subjectName: input.subject?.trim() || 'General',
        topicTitle: input.topic?.trim() || 'Self Study',
        activityType: input.activityType ?? StudyActivityType.LEARN_CONCEPT,
        durationMinutes: Math.max(1, Math.round(input.minutes)),
        startedAt: new Date(),
        endedAt: new Date(),
      },
    });
    await this.updateStreak(userId);
    return this.getSnapshot(userId);
  }

  async recordLectureCompleted(
    userId: string,
    input: {
      resourceId?: string | null;
      title: string;
      subject?: string;
      topic?: string;
      sourceUrl?: string | null;
      minutes?: number;
    },
  ): Promise<StudyTrackerSnapshot> {
    const topic = (input.topic ?? input.title).trim();
    const subject = (input.subject ?? 'General').trim();
    const minutes = Math.max(1, Math.round(input.minutes ?? 45));

    await prisma.studyLectureCompletion.create({
      data: {
        userId,
        resourceId: input.resourceId ?? null,
        title: input.title.trim(),
        subjectName: subject,
        topicTitle: topic,
        sourceUrl: input.sourceUrl ?? null,
        minutes,
      },
    });

    await prisma.studySession.create({
      data: {
        userId,
        subjectName: subject,
        topicTitle: topic,
        activityType: StudyActivityType.WATCH_LECTURE,
        durationMinutes: minutes,
        startedAt: new Date(),
        endedAt: new Date(),
      },
    });

    await this.updateStreak(userId);
    return this.getSnapshot(userId);
  }

  async addMistakes(
    userId: string,
    items: Array<{
      topic: string;
      subject?: string;
      prompt: string;
      yourAnswer: string;
      correctAnswer: string;
      explanation?: string | null;
    }>,
  ): Promise<StudyTrackerSnapshot> {
    await prisma.studyMistakeNote.createMany({
      data: items.map((item) => ({
        userId,
        topicTitle: item.topic.trim(),
        subjectName: item.subject?.trim() || 'General',
        prompt: item.prompt.trim(),
        yourAnswer: item.yourAnswer.trim() || 'Skipped',
        correctAnswer: item.correctAnswer.trim(),
        explanation: item.explanation ?? null,
        reviewed: false,
      })),
    });
    return this.getSnapshot(userId);
  }

  async toggleMistakeReviewed(
    userId: string,
    id: string,
  ): Promise<StudyTrackerSnapshot | null> {
    const row = await prisma.studyMistakeNote.findFirst({
      where: { id, userId },
    });
    if (!row) return null;

    await prisma.studyMistakeNote.update({
      where: { id },
      data: { reviewed: !row.reviewed },
    });
    return this.getSnapshot(userId);
  }

  async addSyllabusTopic(
    userId: string,
    input: { subject: string; chapter?: string; topic: string },
  ): Promise<StudyTrackerSnapshot> {
    const subjectName = input.subject.trim();
    const chapterTitle = (input.chapter ?? 'Core').trim();
    const topicTitle = input.topic.trim();

    await prisma.syllabusProgress.upsert({
      where: {
        userId_subjectName_chapterTitle_topicTitle: {
          userId,
          subjectName,
          chapterTitle,
          topicTitle,
        },
      },
      update: {},
      create: {
        userId,
        subjectName,
        chapterTitle,
        topicTitle,
        status: SyllabusTopicStatus.NOT_STARTED,
      },
    });
    return this.getSnapshot(userId);
  }

  async toggleSyllabusTopic(
    userId: string,
    id: string,
  ): Promise<StudyTrackerSnapshot | null> {
    const row = await prisma.syllabusProgress.findFirst({ where: { id, userId } });
    if (!row) return null;

    await prisma.syllabusProgress.update({
      where: { id },
      data: {
        status:
          row.status === SyllabusTopicStatus.COMPLETED
            ? SyllabusTopicStatus.IN_PROGRESS
            : SyllabusTopicStatus.COMPLETED,
      },
    });
    return this.getSnapshot(userId);
  }

  async recordWeeklyTestResult(
    userId: string,
    input: {
      title: string;
      weekStartDate: string;
      topicsTested: string[];
      weakTopics: string[];
      totalQuestions: number;
      correctCount: number;
      accuracyPercent: number;
    },
  ): Promise<StudyTrackerSnapshot> {
    await prisma.studyWeeklyTestRecord.create({
      data: {
        userId,
        title: input.title.trim(),
        weekStartDate: input.weekStartDate,
        topicsTestedJson: input.topicsTested,
        weakTopicsJson: input.weakTopics,
        totalQuestions: input.totalQuestions,
        correctCount: input.correctCount,
        accuracyPercent: input.accuracyPercent,
      },
    });

    await this.recordActivity(userId, {
      minutes: Math.max(10, input.totalQuestions * 2),
      subject: 'Weekly Review',
      topic: input.topicsTested[0] ?? 'Weekly Review',
      activityType: StudyActivityType.TAKE_MOCK_TEST,
    });

    return this.getSnapshot(userId);
  }

  async addRevisionItem(
    userId: string,
    input: { topic: string; subject: string; dueDate: string },
  ): Promise<StudyTrackerSnapshot> {
    await prisma.revisionSchedule.create({
      data: {
        userId,
        sourceKind: RevisionSourceKind.MANUAL,
        sourceRefId: `manual_${crypto.randomUUID().slice(0, 16)}`,
        title: input.topic.trim(),
        subjectName: input.subject.trim() || 'General',
        topicName: input.topic.trim(),
        dueAt: new Date(`${input.dueDate}T09:00:00Z`),
        status: RevisionScheduleStatus.DUE,
      },
    });
    return this.getSnapshot(userId);
  }

  async toggleRevisionItem(
    userId: string,
    id: string,
  ): Promise<StudyTrackerSnapshot | null> {
    const row = await prisma.revisionSchedule.findFirst({ where: { id, userId } });
    if (!row) return null;

    await prisma.revisionSchedule.update({
      where: { id },
      data: {
        status:
          row.status === RevisionScheduleStatus.COMPLETED
            ? RevisionScheduleStatus.DUE
            : RevisionScheduleStatus.COMPLETED,
      },
    });
    return this.getSnapshot(userId);
  }

  async getSnapshot(userId: string): Promise<StudyTrackerSnapshot> {
    const [sessions, streak, lectures, mistakes, syllabus, weeklyTests, revisions] =
      await Promise.all([
        prisma.studySession.findMany({
          where: { userId },
          orderBy: { startedAt: 'desc' },
          take: 250,
        }),
        prisma.studentStreak.findUnique({ where: { userId } }),
        prisma.studyLectureCompletion.findMany({
          where: { userId },
          orderBy: { completedAt: 'desc' },
          take: 150,
        }),
        prisma.studyMistakeNote.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
        prisma.syllabusProgress.findMany({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          take: 200,
        }),
        prisma.studyWeeklyTestRecord.findMany({
          where: { userId },
          orderBy: { takenAt: 'desc' },
          take: 50,
        }),
        prisma.revisionSchedule.findMany({
          where: { userId },
          orderBy: { dueAt: 'asc' },
          take: 100,
        }),
      ]);

    const dailyMap = new Map<
      string,
      { date: string; minutesStudied: number; sessionsCount: number; topics: Set<string> }
    >();
    const studied7d = new Set<string>();
    const cutoff = Date.now() - 7 * 86400000;

    for (const s of sessions) {
      const dateKey = s.startedAt.toISOString().slice(0, 10);
      const entry = dailyMap.get(dateKey) ?? {
        date: dateKey,
        minutesStudied: 0,
        sessionsCount: 0,
        topics: new Set<string>(),
      };
      entry.minutesStudied += s.durationMinutes;
      entry.sessionsCount += 1;
      if (s.topicTitle) {
        entry.topics.add(s.topicTitle);
        if (s.startedAt.getTime() >= cutoff) studied7d.add(s.topicTitle);
      }
      dailyMap.set(dateKey, entry);
    }

    for (const lec of lectures) {
      if (lec.completedAt.getTime() >= cutoff) {
        studied7d.add(lec.topicTitle);
      }
    }

    const weakTopicsSet = new Set<string>();
    for (const m of mistakes) {
      if (!m.reviewed) {
        weakTopicsSet.add(m.topicTitle);
        studied7d.add(m.topicTitle);
      }
    }

    const latestWeekly = weeklyTests[0];
    const weeklyTestDue =
      studied7d.size > 0 &&
      (!latestWeekly || Date.now() - latestWeekly.takenAt.getTime() >= 7 * 86400000);

    return {
      currentStreak: streak?.currentStreak ?? 0,
      longestStreak: streak?.longestStreak ?? 0,
      lastActiveDate: streak?.lastActivityDateKey ?? null,
      dailyActivities: Array.from(dailyMap.values())
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((d) => ({
          date: d.date,
          minutesStudied: d.minutesStudied,
          sessionsCount: d.sessionsCount,
          topicsStudied: Array.from(d.topics),
        })),
      lecturesCompleted: lectures.map((l) => ({
        id: l.id,
        resourceId: l.resourceId,
        title: l.title,
        subject: l.subjectName,
        topic: l.topicTitle,
        sourceUrl: l.sourceUrl,
        minutes: l.minutes,
        completedAt: l.completedAt.toISOString(),
      })),
      mistakeNotebook: mistakes.map((m) => ({
        id: m.id,
        topic: m.topicTitle,
        subject: m.subjectName,
        prompt: m.prompt,
        yourAnswer: m.yourAnswer,
        correctAnswer: m.correctAnswer,
        explanation: m.explanation,
        reviewed: m.reviewed,
        createdAt: m.createdAt.toISOString(),
      })),
      syllabusCompletion: syllabus.map((s) => ({
        id: s.id,
        subject: s.subjectName,
        chapter: s.chapterTitle,
        topic: s.topicTitle,
        completed: s.status === SyllabusTopicStatus.COMPLETED,
      })),
      weeklyTestResults: weeklyTests.map((w) => ({
        id: w.id,
        title: w.title,
        weekStartDate: w.weekStartDate,
        topicsTested: Array.isArray(w.topicsTestedJson)
          ? (w.topicsTestedJson as string[])
          : [],
        weakTopics: Array.isArray(w.weakTopicsJson)
          ? (w.weakTopicsJson as string[])
          : [],
        totalQuestions: w.totalQuestions,
        correctCount: w.correctCount,
        accuracyPercent: w.accuracyPercent,
        takenAt: w.takenAt.toISOString(),
      })),
      revisionSchedule: revisions.map((r) => ({
        id: r.id,
        topic: r.topicName ?? r.title,
        subject: r.subjectName ?? 'General',
        dueDate: r.dueAt.toISOString().slice(0, 10),
        completed: r.status === RevisionScheduleStatus.COMPLETED,
      })),
      studiedTopicsLast7Days: Array.from(studied7d),
      weakTopics: Array.from(weakTopicsSet),
      weeklyTestDue,
    };
  }
}

export const studyTrackerRepository = new StudyTrackerRepository();
