import type { ExamCategory } from './exam';

export type PreferredStudySlot =
  | 'MORNING'
  | 'AFTERNOON'
  | 'EVENING'
  | 'NIGHT'
  | 'FLEXIBLE';

export type StudyPlanKind =
  | 'DAILY'
  | 'WEEKLY'
  | 'MONTHLY'
  | 'EXAM_PREP'
  | 'CHAPTER_SCHEDULE'
  | 'REVISION_SCHEDULE'
  | 'MOCK_SCHEDULE';

export type StudyActivityType =
  | 'LEARN_CONCEPT'
  | 'WATCH_LECTURE'
  | 'READ_NOTES'
  | 'SOLVE_PRACTICE'
  | 'COMPLETE_DPP'
  | 'TAKE_MOCK_TEST'
  | 'REVISE_CHAPTER'
  | 'REVIEW_MISTAKES';

export type StudyTaskStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'MISSED'
  | 'RESCHEDULED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SyllabusTopicStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NEEDS_REVISION';

export type RevisionRating = 'AGAIN' | 'DIFFICULT' | 'GOOD' | 'EASY';

export type RevisionSourceKind =
  | 'FLASHCARD'
  | 'INCORRECT_QUESTION'
  | 'BOOKMARK'
  | 'WEAK_TOPIC'
  | 'MANUAL';

export type ReminderTriggerType =
  | 'UPCOMING_TASK'
  | 'MISSED_TASK'
  | 'REVISION_DUE'
  | 'EXAM_COUNTDOWN'
  | 'WEEKLY_PROGRESS';

export interface LearningGoalDTO {
  id: string;
  goalCategory: ExamCategory;
  educationLevel: string;
  courseOrDegree: string;
  examId: string | null;
  examName: string | null;
  targetTitle: string;
  examDate: string | null;
  targetScore: string | null;
  subjects: string[];
  completedChapters: string[];
  pendingChapters: string[];
  strongSubjects: string[];
  weakSubjects: string[];
  skillTags: string[]; // Prepares Part 10 Professional Learning reuse
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyAvailabilityDTO {
  id: string;
  dailyStudyHours: number;
  preferredSlot: PreferredStudySlot;
  preferredStartTime: string | null;
  weeklyHolidays: string[];
  unavailableDates: string[];
  updatedAt: string;
}

export interface StudyPlanTaskDTO {
  id: string;
  planId: string;
  subjectId: string | null;
  subjectName: string;
  chapterTitle: string | null;
  topicTitle: string;
  activityType: StudyActivityType;
  estimatedMinutes: number;
  priority: TaskPriority;
  scheduledDate: string;
  timeSlotLabel: string | null;
  status: StudyTaskStatus;
  linkedResourceId: string | null;
  linkedDppOrTestRef: string | null;
  adaptationReason: string | null;
  completedAt: string | null;
}

export interface StudyPlanDTO {
  id: string;
  goalId: string | null;
  examId: string | null;
  title: string;
  planKind: StudyPlanKind;
  startDate: string;
  targetDate: string;
  dailyTargetMinutes: number;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  explanation: string | null;
  tasks: StudyPlanTaskDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AdaptiveRescheduleProposalDTO {
  planId: string;
  requiresConfirmation: boolean;
  dailyCapacityMinutes: number;
  reasonSummary: string;
  proposedChanges: Array<{
    taskId: string;
    topicTitle: string;
    fromDate: string;
    toDate: string;
    action: 'RESCHEDULE' | 'INSERT_REVISION' | 'REDUCE_LOAD';
  }>;
}

export interface StudySessionDTO {
  id: string;
  planTaskId: string | null;
  subjectName: string;
  topicTitle: string;
  activityType: StudyActivityType;
  durationMinutes: number;
  focusRating: number | null;
  notes: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface SyllabusProgressDTO {
  id: string;
  subjectName: string;
  chapterTitle: string;
  topicTitle: string;
  status: SyllabusTopicStatus;
  practiceAttempts: number;
  practiceAccuracy: number | null;
  revisionCount: number;
  selfDifficulty: number | null; // 1..5
  lastPracticedAt: string | null;
  updatedAt: string;
}

export interface ExamMilestoneDTO {
  id: string;
  title: string;
  targetDate: string;
  isCompleted: boolean;
}

export interface ExamCountdownDTO {
  goalTitle: string;
  examDate: string | null;
  daysRemaining: number | null;
  totalItems: number;
  notStartedCount: number;
  inProgressCount: number;
  completedCount: number;
  needsRevisionCount: number;
  completionPercent: number;
  milestones: ExamMilestoneDTO[];
}

export interface RevisionScheduleDTO {
  id: string;
  sourceKind: RevisionSourceKind;
  sourceRefId: string;
  title: string;
  subjectName: string | null;
  topicName: string | null;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: string;
  status: 'DUE' | 'OVERDUE' | 'COMPLETED';
  lastRating: RevisionRating | null;
  reviewCount: number;
  correctReviews: number;
}

export interface RevisionCenterSummaryDTO {
  todayList: RevisionScheduleDTO[];
  overdueList: RevisionScheduleDTO[];
  upcomingList: RevisionScheduleDTO[];
  completedList: RevisionScheduleDTO[];
  revisionAccuracyPercent: number;
  repeatedlyForgotten: RevisionScheduleDTO[];
}

export interface WeakTopicInsightDTO {
  topicKey: string;
  topicName: string;
  subjectName: string;
  reason: string;
  accuracyPercent: number | null;
  avgTimeSeconds: number | null;
  missedCount: number;
  confidence: 'LOW_DATA' | 'MODERATE' | 'HIGH';
  recommendedAction: string;
  suggestedPracticeType: StudyActivityType;
  suggestedRevisionDate: string;
}

export interface ComprehensiveAnalyticsDTO {
  study: {
    dailyMinutes: number;
    weeklyMinutes: number;
    monthlyMinutes: number;
    completedTasks: number;
    pendingTasks: number;
    missedTasks: number;
    consistencyDays: number;
    dailyTrend: Array<{ date: string; minutes: number }>;
  };
  practice: {
    questionsAttempted: number;
    correctAnswers: number;
    incorrectAnswers: number;
    accuracyPercent: number;
    avgTimePerQuestionSeconds: number;
    subjectPerformance: Array<{
      subjectName: string;
      accuracyPercent: number;
      correct: number;
      total: number;
    }>;
    chapterPerformance: Array<{
      chapterTitle: string;
      accuracyPercent: number;
      correct: number;
      total: number;
    }>;
  };
  examination: {
    mockTestsCompleted: number;
    avgScorePercent: number | null;
    scoreProgression: Array<{
      title: string;
      scorePercent: number;
      accuracyPercent: number;
      date: string;
    }>;
    strongSubjects: string[];
    weakSubjects: string[];
  };
  revision: {
    topicsRevised: number;
    overdueRevisions: number;
    revisionAccuracyPercent: number;
    repeatedMistakesCount: number;
  };
  honestyNotice: string;
}

export interface StudyAssistantResponseDTO {
  question: string;
  answerMarkdown: string;
  usedAi: boolean;
  recommendations: Array<{
    title: string;
    actionType: StudyActivityType;
    estimatedMinutes: number;
  }>;
}

export interface StudyReminderDTO {
  id: string;
  triggerType: ReminderTriggerType;
  title: string;
  body: string;
  scheduledFor: string;
  isSent: boolean;
}
