import type { LearnerCategory } from './user';

export interface UserSettingsDTO {
  reducedMotion: boolean;
  themePreference: string;
  emailNotifications: boolean;
  pushNotifications: boolean;
  studyReminders: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface UpdateUserSettingsRequest {
  reducedMotion?: boolean;
  themePreference?: string;
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  studyReminders?: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
}

export interface DashboardStudyPlanItem {
  id: string;
  title: string;
  dailyTargetMinutes: number;
  targetDate: string;
  status: string;
}

export interface DashboardPracticeSummary {
  id: string;
  sessionType: string;
  totalQuestions: number;
  correctCount: number;
  score: number;
  startedAt: string;
}

export interface DashboardAttemptSummary {
  id: string;
  title: string;
  status: string;
  totalScore: number | null;
  maxScore: number;
  accuracyPercent: number | null;
  startedAt: string;
}

export interface DashboardSummaryData {
  activeStudyPlans: DashboardStudyPlanItem[];
  recentPracticeSessions: DashboardPracticeSummary[];
  recentTestAttempts: DashboardAttemptSummary[];
  unreadNotificationCount: number;
  stats: {
    totalPracticeSessions: number;
    totalTestAttempts: number;
    averageAccuracyPercent: number | null;
  };
  upcomingExams: Array<{
    id: string;
    code: string;
    name: string;
    category: LearnerCategory;
    durationMinutes: number;
    totalMarks: number;
  }>;
}
