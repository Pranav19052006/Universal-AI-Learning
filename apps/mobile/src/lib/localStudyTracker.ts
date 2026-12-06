import * as SecureStore from 'expo-secure-store';

export interface MobileDailyActivity {
  date: string;
  minutes: number;
  sessions: number;
  topicsStudied: string[];
}

export interface MobileLectureEntry {
  id: string;
  resourceId: string | null;
  title: string;
  topic: string;
  subject: string;
  completedAt: string;
  minutes: number;
}

export interface MobilePracticeAttemptEntry {
  id: string;
  topic: string;
  subject: string;
  correctCount: number;
  totalCount: number;
  accuracyPercent: number;
  createdAt: string;
}

export interface MobileMistakeEntry {
  id: string;
  question: string;
  yourAnswer: string;
  correctAnswer: string;
  topic: string;
  subject: string;
  explanation: string | null;
  createdAt: string;
  resolved: boolean;
}

export interface MobileWeeklyTestResultEntry {
  id: string;
  takenAt: string;
  weekStartDate: string;
  topicsTested: string[];
  score: number;
  total: number;
  accuracyPercent: number;
  weakTopics: string[];
  questionResults: Array<{
    question: string;
    topic: string;
    correct: boolean;
    yourAnswer: string;
    correctAnswer: string;
  }>;
}

export interface MobileRevisionItem {
  id: string;
  topic: string;
  subject: string;
  dueDate: string;
  completed: boolean;
}

export interface MobileStudyTrackerStore {
  version: 1;
  updatedAt: string;
  currentStreak: number;
  longestStreak: number;
  dailyActivities: Record<string, MobileDailyActivity>;
  lecturesCompleted: MobileLectureEntry[];
  practiceAttempts: MobilePracticeAttemptEntry[];
  mistakeNotebook: MobileMistakeEntry[];
  weeklyTestResults: MobileWeeklyTestResultEntry[];
  syllabusCompletion: Record<string, number>;
  revisionSchedule: MobileRevisionItem[];
}

const CHUNK_META_KEY = 'ual_mobile_study_tracker_meta';
const CHUNK_PREFIX = 'ual_mobile_study_tracker_c_';
const CHUNK_SIZE = 1800;

function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function defaultStore(): MobileStudyTrackerStore {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    currentStreak: 0,
    longestStreak: 0,
    dailyActivities: {},
    lecturesCompleted: [],
    practiceAttempts: [],
    mistakeNotebook: [],
    weeklyTestResults: [],
    syllabusCompletion: {},
    revisionSchedule: [],
  };
}

let memoryStore: MobileStudyTrackerStore = defaultStore();

function recalculateStreaks(
  dailyActivities: Record<string, MobileDailyActivity>,
): { currentStreak: number; longestStreak: number } {
  const activeDates = Object.values(dailyActivities)
    .filter((d) => d.minutes > 0 || d.sessions > 0)
    .map((d) => d.date)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i += 1) {
    const prev = new Date(`${activeDates[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${activeDates[i]}T00:00:00Z`).getTime();
    if (Math.round((curr - prev) / 86400000) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const today = todayKey();
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  const activeSet = new Set(activeDates);
  let cursor = activeSet.has(today) ? today : activeSet.has(yesterday) ? yesterday : '';
  let current = 0;
  while (cursor && activeSet.has(cursor)) {
    current += 1;
    const prevTime = new Date(`${cursor}T00:00:00Z`).getTime() - 86400000;
    cursor = new Date(prevTime).toISOString().slice(0, 10);
  }

  return { currentStreak: current, longestStreak: Math.max(longest, current) };
}

async function persistMobileStore(store: MobileStudyTrackerStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  const streaks = recalculateStreaks(store.dailyActivities);
  store.currentStreak = streaks.currentStreak;
  store.longestStreak = Math.max(store.longestStreak, streaks.longestStreak);
  memoryStore = store;

  const serialized = JSON.stringify(store);
  try {
    const chunkCount = Math.max(1, Math.ceil(serialized.length / CHUNK_SIZE));
    await SecureStore.setItemAsync(CHUNK_META_KEY, String(chunkCount), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    for (let i = 0; i < chunkCount; i += 1) {
      const part = serialized.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${CHUNK_PREFIX}${i}`, part, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
  } catch {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(CHUNK_META_KEY, serialized);
    }
  }
}

export async function hydrateMobileStudyStore(): Promise<MobileStudyTrackerStore> {
  try {
    const rawCount = await SecureStore.getItemAsync(CHUNK_META_KEY);
    if (rawCount) {
      const count = Number(rawCount);
      if (Number.isInteger(count) && count > 0) {
        let joined = '';
        for (let i = 0; i < count; i += 1) {
          joined += (await SecureStore.getItemAsync(`${CHUNK_PREFIX}${i}`)) ?? '';
        }
        if (joined) {
          const parsed = JSON.parse(joined) as Partial<MobileStudyTrackerStore>;
          memoryStore = { ...defaultStore(), ...parsed, version: 1 };
          return memoryStore;
        }
      }
    }
  } catch {
    if (typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(CHUNK_META_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<MobileStudyTrackerStore>;
          memoryStore = { ...defaultStore(), ...parsed, version: 1 };
          return memoryStore;
        } catch {
          // ignore malformed cache
        }
      }
    }
  }
  return memoryStore;
}

export function getMobileStudyStore(): MobileStudyTrackerStore {
  return memoryStore;
}

export async function recordMobileDailyStudyMinutes(
  minutes: number,
  topics: string[] = [],
): Promise<MobileStudyTrackerStore> {
  const store = { ...memoryStore, dailyActivities: { ...memoryStore.dailyActivities } };
  const date = todayKey();
  const current = store.dailyActivities[date] ?? {
    date,
    minutes: 0,
    sessions: 0,
    topicsStudied: [],
  };
  const topicSet = new Set(current.topicsStudied);
  for (const t of topics) {
    if (t.trim()) topicSet.add(t.trim());
  }
  store.dailyActivities[date] = {
    date,
    minutes: current.minutes + Math.max(1, Math.round(minutes)),
    sessions: current.sessions + 1,
    topicsStudied: Array.from(topicSet),
  };
  await persistMobileStore(store);
  return store;
}

export async function recordMobileLectureCompleted(entry: {
  resourceId?: string | null;
  title: string;
  topic?: string;
  subject?: string;
  minutes?: number;
}): Promise<MobileStudyTrackerStore> {
  const topic = (entry.topic ?? entry.title).trim();
  const subject = (entry.subject ?? 'General').trim();
  const minutes = Math.max(10, Math.round(entry.minutes ?? 45));

  const next: MobileStudyTrackerStore = {
    ...memoryStore,
    lecturesCompleted: [
      {
        id: `lec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        resourceId: entry.resourceId ?? null,
        title: entry.title.trim(),
        topic,
        subject,
        completedAt: new Date().toISOString(),
        minutes,
      },
      ...memoryStore.lecturesCompleted,
    ].slice(0, 200),
  };
  memoryStore = next;
  return recordMobileDailyStudyMinutes(minutes, [topic]);
}

export async function recordMobileQuizAttemptAndMistakes(input: {
  topic: string;
  subject?: string;
  correctCount: number;
  totalCount: number;
  mistakes: Array<{
    question: string;
    yourAnswer: string;
    correctAnswer: string;
    explanation?: string | null;
  }>;
}): Promise<MobileStudyTrackerStore> {
  const accuracyPercent =
    input.totalCount > 0
      ? Math.round((input.correctCount / input.totalCount) * 100)
      : 0;

  const newMistakes: MobileMistakeEntry[] = input.mistakes.map((m, idx) => ({
    id: `mst_${Date.now()}_${idx}`,
    question: m.question,
    yourAnswer: m.yourAnswer || 'Skipped',
    correctAnswer: m.correctAnswer,
    topic: input.topic,
    subject: input.subject ?? 'General',
    explanation: m.explanation ?? null,
    createdAt: new Date().toISOString(),
    resolved: false,
  }));

  memoryStore = {
    ...memoryStore,
    practiceAttempts: [
      {
        id: `att_${Date.now()}`,
        topic: input.topic,
        subject: input.subject ?? 'General',
        correctCount: input.correctCount,
        totalCount: input.totalCount,
        accuracyPercent,
        createdAt: new Date().toISOString(),
      },
      ...memoryStore.practiceAttempts,
    ].slice(0, 200),
    mistakeNotebook: [...newMistakes, ...memoryStore.mistakeNotebook].slice(0, 250),
  };

  return recordMobileDailyStudyMinutes(Math.max(10, input.totalCount * 2), [input.topic]);
}

export async function recordMobileWeeklyTestResult(
  entry: Omit<MobileWeeklyTestResultEntry, 'id' | 'takenAt'>,
): Promise<MobileStudyTrackerStore> {
  memoryStore = {
    ...memoryStore,
    weeklyTestResults: [
      {
        id: `wk_${Date.now()}`,
        takenAt: new Date().toISOString(),
        ...entry,
      },
      ...memoryStore.weeklyTestResults,
    ].slice(0, 60),
  };
  return recordMobileDailyStudyMinutes(Math.max(15, entry.total * 2), entry.topicsTested);
}

export async function toggleMobileMistakeResolved(id: string): Promise<MobileStudyTrackerStore> {
  const next: MobileStudyTrackerStore = {
    ...memoryStore,
    mistakeNotebook: memoryStore.mistakeNotebook.map((m) =>
      m.id === id ? { ...m, resolved: !m.resolved } : m,
    ),
  };
  await persistMobileStore(next);
  return next;
}

export async function setMobileSyllabusCompletion(
  subject: string,
  percent: number,
): Promise<MobileStudyTrackerStore> {
  const clean = subject.trim();
  if (!clean) return memoryStore;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const next: MobileStudyTrackerStore = {
    ...memoryStore,
    syllabusCompletion: {
      ...memoryStore.syllabusCompletion,
      [clean]: clamped,
    },
  };
  await persistMobileStore(next);
  return next;
}

export async function scheduleMobileRevision(
  topic: string,
  subject: string,
  dueDate: string,
): Promise<MobileStudyTrackerStore> {
  const next: MobileStudyTrackerStore = {
    ...memoryStore,
    revisionSchedule: [
      {
        id: `rev_${Date.now()}`,
        topic: topic.trim(),
        subject: subject.trim() || 'General',
        dueDate,
        completed: false,
      },
      ...memoryStore.revisionSchedule,
    ].slice(0, 120),
  };
  await persistMobileStore(next);
  return next;
}

export async function toggleMobileRevisionCompleted(id: string): Promise<MobileStudyTrackerStore> {
  const next: MobileStudyTrackerStore = {
    ...memoryStore,
    revisionSchedule: memoryStore.revisionSchedule.map((r) =>
      r.id === id ? { ...r, completed: !r.completed } : r,
    ),
  };
  await persistMobileStore(next);
  return next;
}

export function getMobileStudiedTopicsLast7Days(): {
  topics: string[];
  weakTopics: string[];
  weekStartDate: string;
} {
  const cutoff = Date.now() - 7 * 86400000;
  const weekStartDate = new Date(cutoff).toISOString().slice(0, 10);
  const topics = new Set<string>();
  const weakTopics = new Set<string>();

  for (const act of Object.values(memoryStore.dailyActivities)) {
    if (new Date(`${act.date}T00:00:00Z`).getTime() >= cutoff) {
      act.topicsStudied.forEach((t) => topics.add(t));
    }
  }
  for (const lec of memoryStore.lecturesCompleted) {
    if (new Date(lec.completedAt).getTime() >= cutoff) {
      topics.add(lec.topic);
    }
  }
  for (const att of memoryStore.practiceAttempts) {
    if (new Date(att.createdAt).getTime() >= cutoff) {
      topics.add(att.topic);
      if (att.accuracyPercent < 70) weakTopics.add(att.topic);
    }
  }
  for (const mst of memoryStore.mistakeNotebook) {
    if (!mst.resolved) {
      weakTopics.add(mst.topic);
      topics.add(mst.topic);
    }
  }

  return {
    topics: Array.from(topics).slice(0, 20),
    weakTopics: Array.from(weakTopics).slice(0, 15),
    weekStartDate,
  };
}

export function exportMobileStudyBackupJson(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      product: 'UNIVERSAL AI LEARNING - Powered by VIDYA x VIGYAN',
      note: 'Local device study tracker backup JSON. Keep securely for manual restore.',
      studyTracker: memoryStore,
    },
    null,
    2,
  );
}

export async function importMobileStudyBackupJson(rawJson: string): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const parsed = JSON.parse(rawJson) as {
      studyTracker?: Partial<MobileStudyTrackerStore>;
      version?: number;
    };
    const tracker = parsed.studyTracker ?? (parsed as Partial<MobileStudyTrackerStore>);
    if (!tracker || typeof tracker !== 'object' || tracker.version !== 1) {
      return { ok: false, message: 'Invalid study backup JSON format.' };
    }
    const merged: MobileStudyTrackerStore = {
      ...defaultStore(),
      ...tracker,
      version: 1,
    };
    await persistMobileStore(merged);
    return { ok: true, message: 'Local study tracker restored successfully.' };
  } catch {
    return { ok: false, message: 'Unable to parse backup JSON.' };
  }
}
