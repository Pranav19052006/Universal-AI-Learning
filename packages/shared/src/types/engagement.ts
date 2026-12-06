import type { LearnerCategory, UserRole, UserStatus } from './user';

export type NotificationCategoryCode =
  | 'REMINDER'
  | 'EXAM'
  | 'DPP'
  | 'AI'
  | 'SYSTEM'
  | 'STUDY_REMINDER'
  | 'DAILY_TARGET'
  | 'MISSED_TASK'
  | 'REVISION_REMINDER'
  | 'EXAM_COUNTDOWN'
  | 'UPCOMING_DEADLINE'
  | 'MOCK_RESULT'
  | 'WEAK_TOPIC'
  | 'MILESTONE'
  | 'CAREER_RECOMMENDATION'
  | 'SECURITY_ALERT'
  | 'ANNOUNCEMENT';

export type DeliveryChannel = 'IN_APP' | 'PUSH' | 'EMAIL';

export type DeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'FAILED'
  | 'SKIPPED_PREFERENCE'
  | 'SKIPPED_QUIET_HOURS'
  | 'NOT_CONFIGURED';

export type ReminderFrequency = 'ONCE' | 'DAILY' | 'WEEKLY';

export type ReminderSourceType =
  | 'DAILY_SCHEDULE'
  | 'PENDING_TASK'
  | 'MISSED_TASK'
  | 'REVISION_DUE'
  | 'OVERDUE_REVISION'
  | 'EXAM_COUNTDOWN'
  | 'WEEKLY_PROGRESS'
  | 'CUSTOM';

export type SupportCategory =
  | 'TECHNICAL'
  | 'LOGIN'
  | 'INCORRECT_QUESTION'
  | 'INCORRECT_EXPLANATION'
  | 'AI_TUTOR'
  | 'UPLOAD_FAILURE'
  | 'FEATURE_REQUEST'
  | 'GENERAL_FEEDBACK';

export type SupportTicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_STUDENT'
  | 'RESOLVED'
  | 'CLOSED';

export interface NotificationDTO {
  id: string;
  userId: string;
  category: NotificationCategoryCode;
  title: string;
  body: string;
  deepLink: string | null;
  isRead: boolean;
  readAt: string | null;
  metadata: Record<string, unknown> | null;
  announcementId: string | null;
  createdAt: string;
}

export interface NotificationPreferenceDTO {
  userId: string;
  preferredReminderTime: string;
  timezone: string;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  weeklyReportEnabled: boolean;
  reminderFrequency: ReminderFrequency;
  enabledCategories: NotificationCategoryCode[];
  updatedAt: string;
}

export interface NotificationDeviceDTO {
  id: string;
  platform: 'ANDROID' | 'WEB';
  deviceTokenMasked: string;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface NotificationDeliveryDTO {
  id: string;
  notificationId: string | null;
  userId: string;
  channel: DeliveryChannel;
  templateKey: string | null;
  status: DeliveryStatus;
  providerName: string | null;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  nextRetryAt: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface SmartReminderDTO {
  id: string;
  reminderType: ReminderSourceType;
  title: string;
  message: string;
  scheduledTime: string;
  nextTriggerAt: string;
  timezone: string;
  frequency: ReminderFrequency;
  isEnabled: boolean;
  respectQuietHours: boolean;
  lastTriggeredAt: string | null;
  lastDeliveryStatus: DeliveryStatus | null;
  createdAt: string;
}

export interface PushConfigurationStatusDTO {
  firebaseConfigured: boolean;
  providerMode: 'fcm_http_v1' | 'unconfigured';
  missingEnvKeys: string[];
  emailConfigured: boolean;
  emailProviderMode: 'smtp' | 'dev_console_only';
  schedulerActive: boolean;
}

export interface AchievementDTO {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  points: number;
  conditionType: string;
  threshold: number;
  currentProgress: number;
  earned: boolean;
  earnedAt: string | null;
}

export interface StudentStreakDTO {
  currentStreak: number;
  longestStreak: number;
  timezone: string;
  lastActivityDateKey: string | null;
  totalActiveDays: number;
}

export interface StudentPointsDTO {
  totalPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  level: number;
  nextLevelPoints: number;
}

export interface MotivationDashboardDTO {
  dailyMessage: string;
  encouragementNote: string;
  weeklySummary: {
    studyMinutes: number;
    sessionsCount: number;
    completedTasks: number;
    revisionsCompleted: number;
    testsCompleted: number;
  };
  streak: StudentStreakDTO;
  points: StudentPointsDTO;
  recentAchievements: AchievementDTO[];
  milestoneHighlights: Array<{
    title: string;
    detail: string;
  }>;
  newlyUnlockedCodes: string[];
}

export interface AnnouncementDTO {
  id: string;
  title: string;
  body: string;
  targetAudience: 'ALL' | 'STUDENTS' | 'EDUCATORS' | 'CATEGORY';
  targetCategory: LearnerCategory | null;
  priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
  deepLink: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface SupportResponseDTO {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string | null;
  authorRole: UserRole;
  message: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface SupportTicketDTO {
  id: string;
  ticketNumber: string;
  userId: string;
  studentEmail?: string | null;
  studentName?: string | null;
  category: SupportCategory;
  subject: string;
  description: string;
  attachmentUrl: string | null;
  relatedQuestionId: string | null;
  status: SupportTicketStatus;
  assignedAdminId: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  responses: SupportResponseDTO[];
}

export interface AdminOverviewDTO {
  totals: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    totalResources: number;
    failedProcessingJobs: number;
    totalQuestions: number;
    pendingQuestionReviews: number;
    aiRequestsCount: number;
    aiFailedCount: number;
    openSupportTickets: number;
    storageUsedBytes: number;
    unreadAuditFailures: number;
  };
  providerStatus: PushConfigurationStatusDTO;
  recentAuditErrors: Array<{
    id: string;
    action: string;
    resourceType: string;
    status: string;
    createdAt: string;
  }>;
  recentFailedDeliveries: NotificationDeliveryDTO[];
}

export interface AdminStudentSummaryDTO {
  id: string;
  email: string | null;
  mobileNumber: string | null;
  fullName: string | null;
  role: UserRole;
  status: UserStatus;
  learnerCategory: LearnerCategory | null;
  lastLoginAt: string | null;
  createdAt: string;
  activityCounts: {
    resources: number;
    testAttempts: number;
    studySessions: number;
  };
}

export interface AdminActivityLogDTO {
  id: string;
  adminId: string;
  adminEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface DailyMotivationQuoteDTO {
  id: string;
  dateKey: string;
  quoteEn: string;
  quoteHi: string;
  authorOrSource: string;
  isSaved: boolean;
  isAiGenerated: boolean;
  providerUsed: string | null;
  createdAt: string;
}
