import {
  AnnouncementAudience,
  AnnouncementPriority,
  DevicePlatform,
  LearnerCategory,
  NotificationCategory,
  QuestionVerificationStatus,
  ReminderFrequency,
  ReminderSourceType,
  ReviewStatus,
  RoleCode,
  SupportCategory,
  SupportTicketStatus,
} from '@prisma/client';
import { UserRole } from '@universal-ai-learning/shared';
import type { Request, Response } from 'express';
import { adminService } from '../services/admin/adminService';
import { adminAiSettingsService } from '../services/ai/adminAiSettingsService';
import { motivationService } from '../services/motivation/motivationService';
import { notificationAndReminderService } from '../services/notifications/notificationAndReminderService';
import { supportService } from '../services/support/supportService';
import { AppError } from '../utils/AppError';

function getAuth(req: Request) {
  if (!req.auth) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.auth;
}

// ----------------------------------------------------------------------------
// NOTIFICATIONS & PREFERENCES & PUSH DEVICES
// ----------------------------------------------------------------------------

export async function listNotificationsController(req: Request, res: Response) {
  const auth = getAuth(req);
  const category = req.query.category as NotificationCategory | undefined;
  const unreadOnly = req.query.unreadOnly === 'true';
  const limit = req.query.limit ? Number(req.query.limit) : undefined;

  const data = await notificationAndReminderService.listNotifications({
    userId: auth.userId,
    category,
    unreadOnly,
    limit,
  });
  res.json({ success: true, data });
}

export async function getNotificationDetailController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.getNotificationById(
    String(req.params.id),
    auth.userId,
  );
  res.json({ success: true, data });
}

export async function markNotificationReadController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.markAsRead(
    String(req.params.id),
    auth.userId,
  );
  res.json({ success: true, data });
}

export async function markAllNotificationsReadController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.markAllAsRead(auth.userId);
  res.json({ success: true, data });
}

export async function deleteNotificationController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.deleteNotification(
    String(req.params.id),
    auth.userId,
  );
  res.json({ success: true, data });
}

export async function getPreferencesController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.getPreferences(auth.userId);
  res.json({ success: true, data });
}

export async function updatePreferencesController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.updatePreferences(
    auth.userId,
    req.body,
  );
  res.json({ success: true, data });
}

export async function getPushStatusController(_req: Request, res: Response) {
  const data = await notificationAndReminderService.getPushStatus();
  res.json({ success: true, data });
}

export async function listDevicesController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.listDevices(auth.userId);
  res.json({ success: true, data });
}

export async function registerDeviceController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.registerDevice(auth.userId, {
    platform: (req.body.platform ?? 'ANDROID') as DevicePlatform,
    deviceToken: req.body.deviceToken,
    deviceName: req.body.deviceName,
    appVersion: req.body.appVersion,
  });
  res.status(201).json({ success: true, data });
}

export async function removeDeviceController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.removeDevice(
    auth.userId,
    String(req.params.id),
  );
  res.json({ success: true, data });
}

export async function listPublishedAnnouncementsController(_req: Request, res: Response) {
  const data = await adminService.listAnnouncements(true);
  res.json({ success: true, data });
}

// ----------------------------------------------------------------------------
// SMART REMINDERS
// ----------------------------------------------------------------------------

export async function listRemindersController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.listReminders(auth.userId);
  res.json({ success: true, data });
}

export async function createReminderController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.createReminder(auth.userId, {
    reminderType: req.body.reminderType as ReminderSourceType,
    title: req.body.title,
    message: req.body.message,
    scheduledTime: req.body.scheduledTime,
    nextTriggerAt: req.body.nextTriggerAt,
    timezone: req.body.timezone,
    frequency: req.body.frequency as ReminderFrequency,
    isEnabled: req.body.isEnabled,
    respectQuietHours: req.body.respectQuietHours,
  });
  res.status(201).json({ success: true, data });
}

export async function updateReminderController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.updateReminder(
    String(req.params.id),
    auth.userId,
    req.body,
  );
  res.json({ success: true, data });
}

export async function deleteReminderController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.deleteReminder(
    String(req.params.id),
    auth.userId,
  );
  res.json({ success: true, data });
}

export async function processUserRemindersController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await notificationAndReminderService.processDueReminders({
    userId: auth.userId,
    referenceDate: req.body?.referenceIso ? new Date(req.body.referenceIso) : undefined,
    sendPush: req.body?.sendPush ?? true,
    sendEmail: req.body?.sendEmail ?? false,
  });
  res.json({ success: true, data });
}

// ----------------------------------------------------------------------------
// ACHIEVEMENTS, STREAKS & MOTIVATION
// ----------------------------------------------------------------------------

export async function listAchievementsController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await motivationService.evaluateAndListAchievements(auth.userId);
  res.json({
    success: true,
    data: {
      achievements: data.achievements,
      newlyUnlockedCodes: data.newlyUnlockedCodes,
      points: data.points,
      streak: data.streak,
    },
  });
}

export async function listEarnedAchievementsController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await motivationService.evaluateAndListAchievements(auth.userId);
  res.json({
    success: true,
    data: data.achievements.filter((a) => a.earned),
  });
}

export async function getStreaksController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await motivationService.getStreakSummary(auth.userId);
  res.json({ success: true, data });
}

export async function streakCheckinController(req: Request, res: Response) {
  const auth = getAuth(req);
  const streak = await motivationService.recordLearningActivityCheckin(
    auth.userId,
    req.body?.timezone,
    req.body?.activityDateIso ? new Date(req.body.activityDateIso) : undefined,
  );
  const evalResult = await motivationService.evaluateAndListAchievements(auth.userId);
  res.json({
    success: true,
    data: {
      streak,
      points: evalResult.points,
      newlyUnlockedCodes: evalResult.newlyUnlockedCodes,
    },
  });
}

export async function getMotivationDashboardController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await motivationService.getMotivationDashboard(auth.userId);
  res.json({ success: true, data });
}

export async function getDailyQuoteController(req: Request, res: Response) {
  const auth = getAuth(req);
  const quote = await motivationService.getDailyQuote(auth.userId);
  res.json({ success: true, data: quote });
}

export async function refreshDailyQuoteController(req: Request, res: Response) {
  const auth = getAuth(req);
  const quote = await motivationService.refreshDailyQuote(auth.userId);
  res.json({ success: true, data: quote });
}

export async function toggleSaveDailyQuoteController(req: Request, res: Response) {
  const auth = getAuth(req);
  const quoteId = String(req.params.id ?? '');
  const isSaved =
    typeof req.body?.isSaved === 'boolean' ? req.body.isSaved : undefined;
  const quote = await motivationService.toggleSaveQuote(auth.userId, quoteId, isSaved);
  res.json({ success: true, data: quote });
}

export async function listSavedQuotesController(req: Request, res: Response) {
  const auth = getAuth(req);
  const quotes = await motivationService.listSavedQuotes(auth.userId);
  res.json({ success: true, data: quotes });
}

// ----------------------------------------------------------------------------
// STUDENT SUPPORT SYSTEM
// ----------------------------------------------------------------------------

export async function createSupportTicketController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.createTicket(auth.userId, {
    category: req.body.category as SupportCategory,
    subject: req.body.subject,
    description: req.body.description,
    attachmentUrl: req.body.attachmentUrl,
    relatedQuestionId: req.body.relatedQuestionId,
  });
  res.status(201).json({ success: true, data });
}

export async function listStudentTicketsController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.listStudentTickets(auth.userId);
  res.json({ success: true, data });
}

export async function getStudentTicketDetailController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.getStudentTicketDetail(
    String(req.params.id),
    auth.userId,
  );
  res.json({ success: true, data });
}

export async function addStudentTicketResponseController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.addStudentReply(
    String(req.params.id),
    auth.userId,
    auth.role,
    req.body.message,
  );
  res.status(201).json({ success: true, data });
}

// ----------------------------------------------------------------------------
// PROTECTED ADMINISTRATION & MODERATION
// ----------------------------------------------------------------------------

export async function adminOverviewController(_req: Request, res: Response) {
  const data = await adminService.getOverview();
  res.json({ success: true, data });
}

export async function adminListStudentsController(req: Request, res: Response) {
  const data = await adminService.listStudents({
    search: req.query.search ? String(req.query.search) : undefined,
    status: req.query.status as 'PENDING' | 'ACTIVE' | 'SUSPENDED' | undefined,
    role: req.query.role as RoleCode | undefined,
    limit: req.query.limit ? Number(req.query.limit) : undefined,
  });
  res.json({ success: true, data });
}

export async function adminUpdateStudentStatusController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.updateStudentStatus({
    adminId: auth.userId,
    targetUserId: String(req.params.id),
    status: req.body.status,
    reason: req.body.reason,
    ipAddress: req.ip,
  });
  res.json({ success: true, data });
}

export async function adminListQuestionsController(_req: Request, res: Response) {
  const data = await adminService.listQuestionsForVerification();
  res.json({ success: true, data });
}

export async function adminReviewQuestionController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.reviewQuestion({
    questionId: String(req.params.id),
    reviewerId: auth.userId,
    verificationStatus: req.body.verificationStatus as QuestionVerificationStatus,
    reviewStatus: req.body.reviewStatus as ReviewStatus,
    sourceName: req.body.sourceName,
    examinationName: req.body.examinationName,
    pyqYear: req.body.pyqYear,
    verificationNotes: req.body.verificationNotes,
    correctedOptionKey: req.body.correctedOptionKey,
    correctedExplanationMarkdown: req.body.correctedExplanationMarkdown,
    ipAddress: req.ip,
  });
  res.json({ success: true, data });
}

export async function adminListContentController(_req: Request, res: Response) {
  const data = await adminService.getContentAndMonitoring();
  res.json({ success: true, data });
}

export async function adminCreateSubjectController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.createSubject({
    adminId: auth.userId,
    code: req.body.code,
    name: req.body.name,
    examId: req.body.examId,
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data });
}

export async function adminCreateExamController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.createExam({
    adminId: auth.userId,
    code: req.body.code,
    name: req.body.name,
    category: req.body.category as LearnerCategory,
    conductingBody: req.body.conductingBody,
    durationMinutes: Number(req.body.durationMinutes),
    totalMarks: Number(req.body.totalMarks),
    positiveMarks: Number(req.body.positiveMarks),
    negativeMarks: Number(req.body.negativeMarks),
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data });
}

export async function adminListAnnouncementsController(_req: Request, res: Response) {
  const data = await adminService.listAnnouncements(false);
  res.json({ success: true, data });
}

export async function adminCreateAnnouncementController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.createAndMaybePublishAnnouncement({
    adminId: auth.userId,
    title: req.body.title,
    body: req.body.body,
    targetAudience: req.body.targetAudience as AnnouncementAudience,
    targetCategory: req.body.targetCategory as LearnerCategory | null | undefined,
    priority: req.body.priority as AnnouncementPriority,
    deepLink: req.body.deepLink,
    publishNow: Boolean(req.body.publishNow),
    sendPush: Boolean(req.body.sendPush),
    sendEmail: Boolean(req.body.sendEmail),
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data });
}

export async function adminBroadcastNotificationController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminService.broadcastNotification({
    adminId: auth.userId,
    category: req.body.category,
    title: req.body.title,
    body: req.body.body,
    deepLink: req.body.deepLink,
    targetUserIds: req.body.targetUserIds,
    targetRole: req.body.targetRole as RoleCode | undefined,
    sendPush: Boolean(req.body.sendPush),
    sendEmail: Boolean(req.body.sendEmail),
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data });
}

export async function adminProcessRemindersController(req: Request, res: Response) {
  const data = await notificationAndReminderService.processDueReminders({
    referenceDate: req.body?.referenceIso ? new Date(req.body.referenceIso) : undefined,
    sendPush: req.body?.sendPush ?? true,
    sendEmail: req.body?.sendEmail ?? false,
  });
  res.json({ success: true, data });
}

export async function adminListSupportTicketsController(req: Request, res: Response) {
  const status = req.query.status as SupportTicketStatus | undefined;
  const data = await supportService.listAdminTickets(status);
  res.json({ success: true, data });
}

export async function adminGetSupportTicketDetailController(req: Request, res: Response) {
  const data = await supportService.getAdminTicketDetail(String(req.params.id));
  res.json({ success: true, data });
}

export async function adminAddSupportResponseController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.addAdminReply({
    ticketId: String(req.params.id),
    adminId: auth.userId,
    adminRole: auth.role as UserRole,
    message: req.body.message,
    isInternalNote: Boolean(req.body.isInternalNote),
    ipAddress: req.ip,
  });
  res.status(201).json({ success: true, data });
}

export async function adminUpdateSupportTicketStatusController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await supportService.updateAdminTicketStatus({
    ticketId: String(req.params.id),
    adminId: auth.userId,
    status: req.body.status as SupportTicketStatus,
    assignedAdminId: req.body.assignedAdminId,
    ipAddress: req.ip,
  });
  res.json({ success: true, data });
}

export async function adminListAuditLogsController(req: Request, res: Response) {
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  const data = await adminService.listAuditLogs(limit);
  res.json({ success: true, data });
}

export async function adminGetAiSettingsController(_req: Request, res: Response) {
  const data = await adminAiSettingsService.getOverview();
  res.json({ success: true, data });
}

export async function adminUpdateAiSettingsController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminAiSettingsService.updateSettings({
    adminId: auth.userId,
    payload: req.body,
    ipAddress: req.ip,
  });
  res.json({ success: true, data });
}

export async function adminTestAiProviderController(req: Request, res: Response) {
  const auth = getAuth(req);
  const data = await adminAiSettingsService.testProvider({
    adminId: auth.userId,
    provider: req.body?.provider,
    model: req.body?.model,
    ipAddress: req.ip,
  });
  res.json({ success: true, data });
}
