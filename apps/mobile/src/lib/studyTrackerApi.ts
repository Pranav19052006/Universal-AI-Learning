import { mobileApiRequest } from './apiClient';

export interface MobileServerStudyTrackerSnapshot {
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

export const mobileStudyTrackerApi = {
  fetchSnapshot: () =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>('/users/me/study-tracker', {
      method: 'GET',
    }),

  recordActivity: (payload: {
    minutes: number;
    subject?: string;
    topic?: string;
  }) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/activity',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  recordLectureCompleted: (payload: {
    resourceId?: string | null;
    title: string;
    subject?: string;
    topic?: string;
    sourceUrl?: string | null;
    minutes?: number;
  }) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/lectures',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  addMistakes: (
    items: Array<{
      topic: string;
      subject?: string;
      prompt: string;
      yourAnswer: string;
      correctAnswer: string;
      explanation?: string | null;
    }>,
  ) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/mistakes',
      { method: 'POST', body: JSON.stringify({ items }) },
    ),

  toggleMistakeReviewed: (id: string) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/mistakes/${id}`,
      { method: 'PATCH' },
    ),

  addSyllabusTopic: (payload: {
    subject: string;
    chapter?: string;
    topic: string;
  }) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/syllabus',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  toggleSyllabusTopic: (id: string) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/syllabus/${id}`,
      { method: 'PATCH' },
    ),

  recordWeeklyTestResult: (payload: {
    title: string;
    weekStartDate: string;
    topicsTested: string[];
    weakTopics: string[];
    totalQuestions: number;
    correctCount: number;
    accuracyPercent: number;
  }) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/weekly-tests',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  addRevisionItem: (payload: {
    topic: string;
    subject: string;
    dueDate: string;
  }) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      '/users/me/study-tracker/revisions',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  toggleRevisionItem: (id: string) =>
    mobileApiRequest<MobileServerStudyTrackerSnapshot>(
      `/users/me/study-tracker/revisions/${id}`,
      { method: 'PATCH' },
    ),
};
