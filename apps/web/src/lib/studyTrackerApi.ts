import { apiRequest } from './apiClient';
import {
  loadStudyTracker,
  saveStudyTracker,
  type LocalStudyTrackerState,
} from './localStudyTracker';

export interface ServerStudyTrackerSnapshot {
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

function syncSnapshotToCache(snap: ServerStudyTrackerSnapshot): LocalStudyTrackerState {
  const current = loadStudyTracker();
  const next: LocalStudyTrackerState = {
    ...current,
    currentStreak: snap.currentStreak,
    longestStreak: snap.longestStreak,
    lastActiveDate: snap.lastActiveDate,
    dailyActivities: snap.dailyActivities.map((d) => ({
      date: d.date,
      studyMinutes: d.minutesStudied,
      lecturesCount: 0,
      quizzesCount: d.sessionsCount,
      notesGenerated: 0,
      topicsStudied: d.topicsStudied,
    })),
    lecturesCompleted: snap.lecturesCompleted.map((l) => ({
      id: l.id,
      title: l.title,
      subject: l.subject,
      topic: l.topic,
      sourceUrl: l.sourceUrl,
      completedAt: l.completedAt,
    })),
    mistakeNotebook: snap.mistakeNotebook.map((m) => ({
      id: m.id,
      questionStem: m.prompt,
      subject: m.subject,
      topic: m.topic,
      userAnswer: m.yourAnswer,
      correctAnswer: m.correctAnswer,
      explanation: m.explanation ?? '',
      personalNote: m.explanation ?? '',
      reviewed: m.reviewed,
      createdAt: m.createdAt,
    })),
    syllabusCompletion: snap.syllabusCompletion,
    weeklyTestResults: snap.weeklyTestResults.map((w) => ({
      id: w.id,
      title: w.title,
      weekStart: w.weekStartDate,
      weekEnd: w.takenAt.slice(0, 10),
      topicsCovered: w.topicsTested,
      weakTopics: w.weakTopics,
      scorePercent: w.accuracyPercent,
      totalQuestions: w.totalQuestions,
      correctCount: w.correctCount,
      completedAt: w.takenAt,
    })),
    revisionSchedule: snap.revisionSchedule.map((r) => ({
      id: r.id,
      topic: r.topic,
      subject: r.subject,
      dueDate: r.dueDate,
      status: r.completed ? 'REVIEWED' : 'DUE',
      sourceLabel: 'Study Plan',
    })),
  };
  saveStudyTracker(next);
  return next;
}

export const studyTrackerApi = {
  async fetchSnapshot(): Promise<{
    snapshot: ServerStudyTrackerSnapshot;
    trackerState: LocalStudyTrackerState;
  }> {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker',
      { method: 'GET' },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async recordActivity(payload: {
    minutes: number;
    subject?: string;
    topic?: string;
  }) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/activity',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async recordLectureCompleted(payload: {
    resourceId?: string | null;
    title: string;
    subject?: string;
    topic?: string;
    sourceUrl?: string | null;
    minutes?: number;
  }) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/lectures',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async addMistakes(
    items: Array<{
      topic: string;
      subject?: string;
      prompt: string;
      yourAnswer: string;
      correctAnswer: string;
      explanation?: string | null;
    }>,
  ) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/mistakes',
      { method: 'POST', body: JSON.stringify({ items }) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async toggleMistakeReviewed(id: string) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/mistakes/${id}`,
      { method: 'PATCH' },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async addSyllabusTopic(payload: {
    subject: string;
    chapter?: string;
    topic: string;
  }) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/syllabus',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async toggleSyllabusTopic(id: string) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/syllabus/${id}`,
      { method: 'PATCH' },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async recordWeeklyTestResult(payload: {
    title: string;
    weekStartDate: string;
    topicsTested: string[];
    weakTopics: string[];
    totalQuestions: number;
    correctCount: number;
    accuracyPercent: number;
  }) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/weekly-tests',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async addRevisionItem(payload: {
    topic: string;
    subject: string;
    dueDate: string;
  }) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/revisions',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },

  async toggleRevisionItem(id: string) {
    const snapshot = await apiRequest<ServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/revisions/${id}`,
      { method: 'PATCH' },
    );
    return { snapshot, trackerState: syncSnapshotToCache(snapshot) };
  },
};
