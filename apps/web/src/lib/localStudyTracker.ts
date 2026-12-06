import { LearnerCategory, type LearningPreferences } from '@universal-ai-learning/shared';

const STORAGE_KEY = 'ual_local_study_tracker_v1';

export interface DailyStudyActivity {
  date: string; // YYYY-MM-DD
  studyMinutes: number;
  lecturesCount: number;
  quizzesCount: number;
  notesGenerated: number;
  topicsStudied: string[];
}

export interface CompletedLectureItem {
  id: string;
  title: string;
  subject: string;
  topic: string;
  sourceUrl?: string | null;
  completedAt: string;
}

export interface LocalPracticeAttempt {
  id: string;
  title: string;
  scorePercent: number;
  totalQuestions: number;
  correctCount: number;
  topics: string[];
  isWeeklyTest?: boolean;
  createdAt: string;
}

export interface MistakeNotebookEntry {
  id: string;
  questionStem: string;
  subject: string;
  topic: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  personalNote: string;
  reviewed: boolean;
  createdAt: string;
}

export interface WeeklyTestResultEntry {
  id: string;
  title: string;
  weekStart: string;
  weekEnd: string;
  topicsCovered: string[];
  weakTopics: string[];
  scorePercent: number;
  totalQuestions: number;
  correctCount: number;
  completedAt: string;
}

export interface SyllabusTopicEntry {
  id: string;
  subject: string;
  chapter: string;
  topic: string;
  completed: boolean;
  completedAt?: string;
}

export interface RevisionScheduleEntry {
  id: string;
  topic: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  status: 'DUE' | 'REVIEWED';
  sourceLabel: string;
  lastReviewedAt?: string;
}

export interface LocalLearnerProfile {
  fullName: string;
  preferredLanguage: string;
  learnerCategory: LearnerCategory | null;
  educationLevel: string | null;
  institution: string | null;
  targetExamName: string | null;
  studyGoals: string | null;
  dailyStudyMinutes: number;
  learningInterests: string[];
  bio: string | null;
  learningPreferences: LearningPreferences;
}

export interface LocalStudyTrackerState {
  version: 1;
  profile: LocalLearnerProfile;
  dailyActivities: DailyStudyActivity[];
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  lecturesCompleted: CompletedLectureItem[];
  practiceAttempts: LocalPracticeAttempt[];
  mistakeNotebook: MistakeNotebookEntry[];
  weeklyTestResults: WeeklyTestResultEntry[];
  syllabusCompletion: SyllabusTopicEntry[];
  revisionSchedule: RevisionScheduleEntry[];
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBetweenDates(a: string, b: string): number {
  const msA = new Date(`${a}T00:00:00Z`).getTime();
  const msB = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((msB - msA) / 86400000);
}

function computeStreaks(activities: DailyStudyActivity[]): {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
} {
  const activeDates = [
    ...new Set(
      activities
        .filter(
          (a) =>
            a.studyMinutes > 0 ||
            a.lecturesCount > 0 ||
            a.quizzesCount > 0 ||
            a.notesGenerated > 0,
        )
        .map((a) => a.date),
    ),
  ].sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastActiveDate: null };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i += 1) {
    if (daysBetweenDates(activeDates[i - 1], activeDates[i]) === 1) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  const last = activeDates[activeDates.length - 1];
  const gapToToday = daysBetweenDates(last, todayIsoDate());
  let current = 0;
  if (gapToToday <= 1) {
    current = 1;
    for (let i = activeDates.length - 1; i > 0; i -= 1) {
      if (daysBetweenDates(activeDates[i - 1], activeDates[i]) === 1) {
        current += 1;
      } else {
        break;
      }
    }
  }

  return { currentStreak: current, longestStreak: longest, lastActiveDate: last };
}

export function createDefaultStudyTrackerState(): LocalStudyTrackerState {
  return {
    version: 1,
    profile: {
      fullName: 'Guest Learner',
      preferredLanguage: 'English',
      learnerCategory: LearnerCategory.COMPETITIVE,
      educationLevel: null,
      institution: null,
      targetExamName: 'JEE / NEET / Self-Paced',
      studyGoals: null,
      dailyStudyMinutes: 90,
      learningInterests: [],
      bio: null,
      learningPreferences: {
        preferredPace: 'BALANCED',
        preferredMode: 'MIXED',
        dailyReminderEnabled: true,
      },
    },
    dailyActivities: [],
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    lecturesCompleted: [],
    practiceAttempts: [],
    mistakeNotebook: [],
    weeklyTestResults: [],
    syllabusCompletion: [
      { id: 'syl_1', subject: 'Physics', chapter: 'Electrostatics', topic: "Coulomb's Law & Gauss Theorem", completed: false },
      { id: 'syl_2', subject: 'Chemistry', chapter: 'Chemical Bonding', topic: 'VSEPR & Hybridization', completed: false },
      { id: 'syl_3', subject: 'Mathematics', chapter: 'Calculus', topic: 'Definite Integration', completed: false },
    ],
    revisionSchedule: [],
  };
}

export function loadStudyTracker(): LocalStudyTrackerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStudyTrackerState();
    const parsed = JSON.parse(raw) as Partial<LocalStudyTrackerState>;
    const defaults = createDefaultStudyTrackerState();
    const merged: LocalStudyTrackerState = {
      ...defaults,
      ...parsed,
      profile: { ...defaults.profile, ...(parsed.profile ?? {}) },
      dailyActivities: Array.isArray(parsed.dailyActivities) ? parsed.dailyActivities : [],
      lecturesCompleted: Array.isArray(parsed.lecturesCompleted) ? parsed.lecturesCompleted : [],
      practiceAttempts: Array.isArray(parsed.practiceAttempts) ? parsed.practiceAttempts : [],
      mistakeNotebook: Array.isArray(parsed.mistakeNotebook) ? parsed.mistakeNotebook : [],
      weeklyTestResults: Array.isArray(parsed.weeklyTestResults) ? parsed.weeklyTestResults : [],
      syllabusCompletion: Array.isArray(parsed.syllabusCompletion)
        ? parsed.syllabusCompletion
        : defaults.syllabusCompletion,
      revisionSchedule: Array.isArray(parsed.revisionSchedule) ? parsed.revisionSchedule : [],
    };
    const streaks = computeStreaks(merged.dailyActivities);
    merged.currentStreak = streaks.currentStreak;
    merged.longestStreak = Math.max(merged.longestStreak || 0, streaks.longestStreak);
    merged.lastActiveDate = streaks.lastActiveDate;
    return merged;
  } catch {
    return createDefaultStudyTrackerState();
  }
}

export function saveStudyTracker(next: LocalStudyTrackerState): LocalStudyTrackerState {
  const streaks = computeStreaks(next.dailyActivities);
  const normalized: LocalStudyTrackerState = {
    ...next,
    currentStreak: streaks.currentStreak,
    longestStreak: Math.max(next.longestStreak || 0, streaks.longestStreak),
    lastActiveDate: streaks.lastActiveDate,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore quota failure
  }
  return normalized;
}

function upsertTodayActivity(
  state: LocalStudyTrackerState,
  delta: { minutes?: number; lectures?: number; quizzes?: number; notes?: number; topic?: string },
): DailyStudyActivity[] {
  const today = todayIsoDate();
  const list = [...state.dailyActivities];
  const idx = list.findIndex((a) => a.date === today);
  const existing = idx >= 0
    ? { ...list[idx] }
    : {
        date: today,
        studyMinutes: 0,
        lecturesCount: 0,
        quizzesCount: 0,
        notesGenerated: 0,
        topicsStudied: [],
      };
  existing.studyMinutes += delta.minutes ?? 0;
  existing.lecturesCount += delta.lectures ?? 0;
  existing.quizzesCount += delta.quizzes ?? 0;
  existing.notesGenerated += delta.notes ?? 0;
  if (delta.topic?.trim() && !existing.topicsStudied.includes(delta.topic.trim())) {
    existing.topicsStudied = [...existing.topicsStudied, delta.topic.trim()];
  }
  if (idx >= 0) list[idx] = existing;
  else list.unshift(existing);
  return list.slice(0, 90);
}

export function recordDailyStudyMinutes(minutes: number, topic?: string): LocalStudyTrackerState {
  const cur = loadStudyTracker();
  return saveStudyTracker({
    ...cur,
    dailyActivities: upsertTodayActivity(cur, { minutes: Math.max(1, minutes), topic }),
  });
}

export function recordLectureCompleted(input: {
  id: string;
  title: string;
  subject?: string;
  topic?: string;
  sourceUrl?: string | null;
  minutes?: number;
}): LocalStudyTrackerState {
  const cur = loadStudyTracker();
  const item: CompletedLectureItem = {
    id: input.id,
    title: input.title,
    subject: input.subject || 'General',
    topic: input.topic || input.title,
    sourceUrl: input.sourceUrl ?? null,
    completedAt: new Date().toISOString(),
  };
  const already = cur.lecturesCompleted.some((l) => l.id === item.id);
  const nextLectures = already
    ? cur.lecturesCompleted
    : [item, ...cur.lecturesCompleted].slice(0, 200);

  const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const revItem: RevisionScheduleEntry = {
    id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    topic: item.topic,
    subject: item.subject,
    dueDate: due,
    status: 'DUE',
    sourceLabel: `Lecture: ${item.title}`,
  };

  return saveStudyTracker({
    ...cur,
    dailyActivities: upsertTodayActivity(cur, {
      minutes: input.minutes ?? 30,
      lectures: 1,
      topic: item.topic,
    }),
    lecturesCompleted: nextLectures,
    revisionSchedule: [revItem, ...cur.revisionSchedule].slice(0, 200),
  });
}

export function recordQuizAttemptAndMistakes(input: {
  id: string;
  title: string;
  scorePercent: number;
  totalQuestions: number;
  correctCount: number;
  topics: string[];
  isWeeklyTest?: boolean;
  mistakes: Array<{
    questionStem: string;
    subject?: string;
    topic?: string;
    userAnswer: string;
    correctAnswer: string;
    explanation: string;
  }>;
}): LocalStudyTrackerState {
  const cur = loadStudyTracker();
  const attempt: LocalPracticeAttempt = {
    id: input.id,
    title: input.title,
    scorePercent: input.scorePercent,
    totalQuestions: input.totalQuestions,
    correctCount: input.correctCount,
    topics: input.topics,
    isWeeklyTest: input.isWeeklyTest,
    createdAt: new Date().toISOString(),
  };

  const newMistakes: MistakeNotebookEntry[] = input.mistakes.map((m, idx) => ({
    id: `msk_${Date.now()}_${idx}`,
    questionStem: m.questionStem,
    subject: m.subject || 'General',
    topic: m.topic || input.topics[0] || input.title,
    userAnswer: m.userAnswer || '(blank)',
    correctAnswer: m.correctAnswer,
    explanation: m.explanation,
    personalNote: '',
    reviewed: false,
    createdAt: new Date().toISOString(),
  }));

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const revEntries: RevisionScheduleEntry[] = newMistakes.slice(0, 5).map((m, idx) => ({
    id: `rev_msk_${Date.now()}_${idx}`,
    topic: m.topic,
    subject: m.subject,
    dueDate: tomorrow,
    status: 'DUE',
    sourceLabel: `Mistake Review: ${input.title}`,
  }));

  let nextWeekly = cur.weeklyTestResults;
  if (input.isWeeklyTest) {
    const end = todayIsoDate();
    const start = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
    const weak = [...new Set(newMistakes.map((m) => m.topic))];
    nextWeekly = [
      {
        id: input.id,
        title: input.title,
        weekStart: start,
        weekEnd: end,
        topicsCovered: input.topics,
        weakTopics: weak,
        scorePercent: input.scorePercent,
        totalQuestions: input.totalQuestions,
        correctCount: input.correctCount,
        completedAt: new Date().toISOString(),
      },
      ...cur.weeklyTestResults,
    ].slice(0, 52);
  }

  return saveStudyTracker({
    ...cur,
    dailyActivities: upsertTodayActivity(cur, {
      minutes: Math.max(10, input.totalQuestions * 2),
      quizzes: 1,
      topic: input.topics[0],
    }),
    practiceAttempts: [attempt, ...cur.practiceAttempts].slice(0, 200),
    mistakeNotebook: [...newMistakes, ...cur.mistakeNotebook].slice(0, 300),
    weeklyTestResults: nextWeekly,
    revisionSchedule: [...revEntries, ...cur.revisionSchedule].slice(0, 200),
  });
}

export function getStudiedTopicsLast7Days(): {
  studiedTopics: string[];
  weakTopics: string[];
  mistakeSummaries: string[];
  weeklyTestDue: boolean;
  daysSinceLastWeeklyTest: number | null;
} {
  const state = loadStudyTracker();
  const cutoff = Date.now() - 7 * 86400000;

  const recentTopics = new Set<string>();
  for (const act of state.dailyActivities) {
    if (new Date(`${act.date}T00:00:00Z`).getTime() >= cutoff) {
      for (const t of act.topicsStudied) recentTopics.add(t);
    }
  }
  for (const lec of state.lecturesCompleted) {
    if (new Date(lec.completedAt).getTime() >= cutoff) {
      recentTopics.add(lec.topic);
    }
  }
  for (const att of state.practiceAttempts) {
    if (new Date(att.createdAt).getTime() >= cutoff) {
      for (const t of att.topics) recentTopics.add(t);
    }
  }

  const weakTopics = [
    ...new Set(
      state.mistakeNotebook.filter((m) => !m.reviewed).map((m) => m.topic),
    ),
  ].slice(0, 10);

  const mistakeSummaries = state.mistakeNotebook
    .filter((m) => !m.reviewed)
    .slice(0, 8)
    .map((m) => `${m.topic}: ${m.questionStem.slice(0, 100)}`);

  const latestWeekly = state.weeklyTestResults[0];
  let daysSince: number | null = null;
  let weeklyTestDue = recentTopics.size > 0 || state.weeklyTestResults.length === 0;
  if (latestWeekly) {
    daysSince = daysBetweenDates(latestWeekly.completedAt.slice(0, 10), todayIsoDate());
    weeklyTestDue = daysSince >= 7;
  }

  return {
    studiedTopics: [...recentTopics],
    weakTopics,
    mistakeSummaries,
    weeklyTestDue,
    daysSinceLastWeeklyTest: daysSince,
  };
}

export function exportStudyBackupJson(): string {
  const state = loadStudyTracker();
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'UNIVERSAL AI LEARNING',
      storageScope: 'device-local',
      data: state,
    },
    null,
    2,
  );
}

export function importStudyBackupJson(raw: string): LocalStudyTrackerState {
  const parsed = JSON.parse(raw) as { data?: Partial<LocalStudyTrackerState> } & Partial<LocalStudyTrackerState>;
  const candidate = parsed.data ?? parsed;
  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.dailyActivities)) {
    throw new Error('Invalid UNIVERSAL AI LEARNING study backup JSON.');
  }
  const defaults = createDefaultStudyTrackerState();
  return saveStudyTracker({
    ...defaults,
    ...candidate,
    profile: { ...defaults.profile, ...(candidate.profile ?? {}) },
  });
}
