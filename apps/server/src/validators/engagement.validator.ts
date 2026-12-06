import { z } from 'zod';

const NOTIFICATION_CATEGORIES = [
  'REMINDER',
  'EXAM',
  'DPP',
  'AI',
  'SYSTEM',
  'STUDY_REMINDER',
  'DAILY_TARGET',
  'MISSED_TASK',
  'REVISION_REMINDER',
  'EXAM_COUNTDOWN',
  'UPCOMING_DEADLINE',
  'MOCK_RESULT',
  'WEAK_TOPIC',
  'MILESTONE',
  'CAREER_RECOMMENDATION',
  'SECURITY_ALERT',
  'ANNOUNCEMENT',
] as const;

export const engagementIdParamSchema = z.object({
  id: z.string().trim().min(2).max(64),
});

export const listNotificationsQuerySchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const updateNotificationPreferencesSchema = z.object({
  preferredReminderTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Format must be HH:mm')
    .optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  quietHoursStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Format must be HH:mm')
    .nullable()
    .optional(),
  quietHoursEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Format must be HH:mm')
    .nullable()
    .optional(),
  emailEnabled: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
  inAppEnabled: z.boolean().optional(),
  weeklyReportEnabled: z.boolean().optional(),
  reminderFrequency: z.enum(['ONCE', 'DAILY', 'WEEKLY']).optional(),
  enabledCategories: z.array(z.enum(NOTIFICATION_CATEGORIES)).optional(),
});

export const registerDeviceSchema = z.object({
  platform: z.enum(['ANDROID', 'WEB']).default('ANDROID'),
  deviceToken: z.string().trim().min(12).max(512),
  deviceName: z.string().trim().max(120).optional(),
  appVersion: z.string().trim().max(40).optional(),
});

export const unregisterDeviceSchema = z.object({
  deviceToken: z.string().trim().min(4).max(512).optional(),
});

export const createReminderSchema = z.object({
  reminderType: z
    .enum([
      'DAILY_SCHEDULE',
      'PENDING_TASK',
      'MISSED_TASK',
      'REVISION_DUE',
      'OVERDUE_REVISION',
      'EXAM_COUNTDOWN',
      'WEEKLY_PROGRESS',
      'CUSTOM',
    ])
    .default('CUSTOM'),
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(3).max(500),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format must be HH:mm').default('08:00'),
  nextTriggerAt: z.string().datetime().optional(),
  timezone: z.string().trim().min(2).max(64).default('Asia/Kolkata'),
  frequency: z.enum(['ONCE', 'DAILY', 'WEEKLY']).default('DAILY'),
  isEnabled: z.boolean().default(true),
  respectQuietHours: z.boolean().default(true),
});

export const updateReminderSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  message: z.string().trim().min(3).max(500).optional(),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format must be HH:mm').optional(),
  nextTriggerAt: z.string().datetime().optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  frequency: z.enum(['ONCE', 'DAILY', 'WEEKLY']).optional(),
  isEnabled: z.boolean().optional(),
  respectQuietHours: z.boolean().optional(),
});

export const processRemindersBodySchema = z.object({
  referenceIso: z.string().datetime().optional(),
  sendEmail: z.boolean().optional(),
  sendPush: z.boolean().optional(),
});

export const streakCheckinSchema = z.object({
  timezone: z.string().trim().min(2).max(64).optional(),
  activityDateIso: z.string().datetime().optional(),
});

export const createSupportTicketSchema = z.object({
  category: z.enum([
    'TECHNICAL',
    'LOGIN',
    'INCORRECT_QUESTION',
    'INCORRECT_EXPLANATION',
    'AI_TUTOR',
    'UPLOAD_FAILURE',
    'FEATURE_REQUEST',
    'GENERAL_FEEDBACK',
  ]),
  subject: z.string().trim().min(4).max(180),
  description: z.string().trim().min(10).max(4000),
  attachmentUrl: z.string().trim().max(500).optional(),
  relatedQuestionId: z.string().trim().max(64).optional(),
});

export const createSupportResponseSchema = z.object({
  message: z.string().trim().min(2).max(3000),
  isInternalNote: z.boolean().optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum([
    'OPEN',
    'IN_PROGRESS',
    'WAITING_FOR_STUDENT',
    'RESOLVED',
    'CLOSED',
  ]),
  assignedAdminId: z.string().trim().max(64).nullable().optional(),
});

export const adminStudentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']).optional(),
  role: z.enum(['STUDENT', 'EDUCATOR', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const adminUpdateStudentStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(300),
  confirmAction: z.literal(true),
});

export const adminReviewQuestionSchema = z.object({
  verificationStatus: z.enum(['VERIFIED_PYQ', 'UNVERIFIED_IMPORTED', 'AI_GENERATED']),
  reviewStatus: z.enum(['DRAFT', 'APPROVED', 'ARCHIVED']),
  sourceName: z.string().trim().max(180).optional(),
  examinationName: z.string().trim().max(160).optional(),
  pyqYear: z.coerce.number().int().min(1950).max(2035).nullable().optional(),
  verificationNotes: z.string().trim().min(3).max(500),
  correctedOptionKey: z.string().trim().max(16).optional(),
  correctedExplanationMarkdown: z.string().trim().max(4000).optional(),
});

export const adminCreateAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  body: z.string().trim().min(5).max(4000),
  targetAudience: z.enum(['ALL', 'STUDENTS', 'EDUCATORS', 'CATEGORY']).default('ALL'),
  targetCategory: z.enum(['SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL']).nullable().optional(),
  priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']).default('NORMAL'),
  deepLink: z.string().trim().max(255).optional(),
  publishNow: z.boolean().default(true),
  sendPush: z.boolean().default(false),
  sendEmail: z.boolean().default(false),
  confirmAction: z.literal(true).optional(),
});

export const adminBroadcastNotificationSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES).default('ANNOUNCEMENT'),
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(500),
  deepLink: z.string().trim().max(255).optional(),
  targetUserIds: z.array(z.string().trim().min(2)).max(200).optional(),
  targetRole: z.enum(['STUDENT', 'EDUCATOR', 'MODERATOR', 'ADMIN', 'SUPER_ADMIN']).optional(),
  sendPush: z.boolean().default(true),
  sendEmail: z.boolean().default(false),
  confirmAction: z.literal(true),
});

export const adminCreateSubjectSchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  examId: z.string().trim().max(64).optional(),
});

export const adminCreateExamSchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  category: z.enum(['SCHOOL', 'COLLEGE', 'COMPETITIVE', 'PROFESSIONAL']),
  conductingBody: z.string().trim().max(160).optional(),
  durationMinutes: z.coerce.number().int().min(10).max(600).default(180),
  totalMarks: z.coerce.number().min(1).max(2000).default(100),
  positiveMarks: z.coerce.number().min(0).max(50).default(4),
  negativeMarks: z.coerce.number().min(0).max(50).default(1),
});
