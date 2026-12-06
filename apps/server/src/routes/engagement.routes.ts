import { UserRole } from '@universal-ai-learning/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Router } from 'express';
import {
  addStudentTicketResponseController,
  adminAddSupportResponseController,
  adminBroadcastNotificationController,
  adminCreateAnnouncementController,
  adminCreateExamController,
  adminCreateSubjectController,
  adminGetAiSettingsController,
  adminGetSupportTicketDetailController,
  adminListAnnouncementsController,
  adminListAuditLogsController,
  adminListContentController,
  adminListQuestionsController,
  adminListStudentsController,
  adminListSupportTicketsController,
  adminOverviewController,
  adminProcessRemindersController,
  adminReviewQuestionController,
  adminTestAiProviderController,
  adminUpdateAiSettingsController,
  adminUpdateStudentStatusController,
  adminUpdateSupportTicketStatusController,
  createReminderController,
  createSupportTicketController,
  deleteNotificationController,
  deleteReminderController,
  getMotivationDashboardController,
  getDailyQuoteController,
  refreshDailyQuoteController,
  toggleSaveDailyQuoteController,
  listSavedQuotesController,
  getNotificationDetailController,
  getPreferencesController,
  getPushStatusController,
  getStreaksController,
  getStudentTicketDetailController,
  listAchievementsController,
  listDevicesController,
  listEarnedAchievementsController,
  listNotificationsController,
  listPublishedAnnouncementsController,
  listRemindersController,
  listStudentTicketsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  processUserRemindersController,
  registerDeviceController,
  removeDeviceController,
  streakCheckinController,
  updatePreferencesController,
  updateReminderController,
} from '../controllers/engagement.controller';
import {
  requireAuth,
  requireRoles,
  resolveDeviceWorkspace,
} from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  adminUpdateAISettingsBodySchema,
  testAiProviderBodySchema,
} from '../validators/ai.validator';
import {
  adminBroadcastNotificationSchema,
  adminCreateAnnouncementSchema,
  adminCreateExamSchema,
  adminCreateSubjectSchema,
  adminReviewQuestionSchema,
  adminStudentsQuerySchema,
  adminUpdateStudentStatusSchema,
  createReminderSchema,
  createSupportResponseSchema,
  createSupportTicketSchema,
  engagementIdParamSchema,
  listNotificationsQuerySchema,
  processRemindersBodySchema,
  registerDeviceSchema,
  streakCheckinSchema,
  updateNotificationPreferencesSchema,
  updateReminderSchema,
  updateTicketStatusSchema,
} from '../validators/engagement.validator';

function asyncRoute(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// ----------------------------------------------------------------------------
// 1. /api/v1/notifications
// ----------------------------------------------------------------------------
export const notificationsRouter = Router();
notificationsRouter.use(resolveDeviceWorkspace);

notificationsRouter.get(
  '/',
  validateRequest({ query: listNotificationsQuerySchema }),
  asyncRoute(listNotificationsController),
);
notificationsRouter.get('/preferences', asyncRoute(getPreferencesController));
notificationsRouter.put(
  '/preferences',
  validateRequest({ body: updateNotificationPreferencesSchema }),
  asyncRoute(updatePreferencesController),
);
notificationsRouter.get('/push-status', asyncRoute(getPushStatusController));
notificationsRouter.get('/devices', asyncRoute(listDevicesController));
notificationsRouter.post(
  '/devices',
  validateRequest({ body: registerDeviceSchema }),
  asyncRoute(registerDeviceController),
);
notificationsRouter.delete(
  '/devices/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(removeDeviceController),
);
notificationsRouter.get('/announcements', asyncRoute(listPublishedAnnouncementsController));
notificationsRouter.post('/read-all', asyncRoute(markAllNotificationsReadController));
notificationsRouter.get(
  '/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(getNotificationDetailController),
);
notificationsRouter.patch(
  '/:id/read',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(markNotificationReadController),
);
notificationsRouter.delete(
  '/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(deleteNotificationController),
);

// ----------------------------------------------------------------------------
// 2. /api/v1/reminders
// ----------------------------------------------------------------------------
export const remindersRouter = Router();
remindersRouter.use(resolveDeviceWorkspace);

remindersRouter.get('/', asyncRoute(listRemindersController));
remindersRouter.post(
  '/',
  validateRequest({ body: createReminderSchema }),
  asyncRoute(createReminderController),
);
remindersRouter.post(
  '/process',
  validateRequest({ body: processRemindersBodySchema }),
  asyncRoute(processUserRemindersController),
);
remindersRouter.patch(
  '/:id',
  validateRequest({ params: engagementIdParamSchema, body: updateReminderSchema }),
  asyncRoute(updateReminderController),
);
remindersRouter.delete(
  '/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(deleteReminderController),
);

// ----------------------------------------------------------------------------
// 3. /api/v1/achievements & /api/v1/motivation
// ----------------------------------------------------------------------------
export const achievementsRouter = Router();
achievementsRouter.use(resolveDeviceWorkspace);

achievementsRouter.get('/', asyncRoute(listAchievementsController));
achievementsRouter.get('/earned', asyncRoute(listEarnedAchievementsController));
achievementsRouter.get('/streaks', asyncRoute(getStreaksController));
achievementsRouter.post(
  '/streaks/checkin',
  validateRequest({ body: streakCheckinSchema }),
  asyncRoute(streakCheckinController),
);
achievementsRouter.get('/motivation', asyncRoute(getMotivationDashboardController));
achievementsRouter.get('/motivation/quote', asyncRoute(getDailyQuoteController));
achievementsRouter.post('/motivation/quote/refresh', asyncRoute(refreshDailyQuoteController));
achievementsRouter.patch(
  '/motivation/quote/:id/save',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(toggleSaveDailyQuoteController),
);
achievementsRouter.get('/motivation/quotes/saved', asyncRoute(listSavedQuotesController));

// ----------------------------------------------------------------------------
// 4. /api/v1/support
// ----------------------------------------------------------------------------
export const supportRouter = Router();
supportRouter.use(resolveDeviceWorkspace);

supportRouter.post(
  '/tickets',
  validateRequest({ body: createSupportTicketSchema }),
  asyncRoute(createSupportTicketController),
);
supportRouter.get('/tickets', asyncRoute(listStudentTicketsController));
supportRouter.get(
  '/tickets/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(getStudentTicketDetailController),
);
supportRouter.post(
  '/tickets/:id/responses',
  validateRequest({ params: engagementIdParamSchema, body: createSupportResponseSchema }),
  asyncRoute(addStudentTicketResponseController),
);

// ----------------------------------------------------------------------------
// 5. /api/v1/admin
// ----------------------------------------------------------------------------
export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(requireRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN));

adminRouter.get('/overview', asyncRoute(adminOverviewController));
adminRouter.get(
  '/students',
  validateRequest({ query: adminStudentsQuerySchema }),
  asyncRoute(adminListStudentsController),
);
adminRouter.patch(
  '/students/:id/status',
  validateRequest({ params: engagementIdParamSchema, body: adminUpdateStudentStatusSchema }),
  asyncRoute(adminUpdateStudentStatusController),
);
adminRouter.get('/questions', asyncRoute(adminListQuestionsController));
adminRouter.patch(
  '/questions/:id/review',
  validateRequest({ params: engagementIdParamSchema, body: adminReviewQuestionSchema }),
  asyncRoute(adminReviewQuestionController),
);
adminRouter.get('/content', asyncRoute(adminListContentController));
adminRouter.post(
  '/subjects',
  validateRequest({ body: adminCreateSubjectSchema }),
  asyncRoute(adminCreateSubjectController),
);
adminRouter.post(
  '/exams',
  validateRequest({ body: adminCreateExamSchema }),
  asyncRoute(adminCreateExamController),
);
adminRouter.get('/announcements', asyncRoute(adminListAnnouncementsController));
adminRouter.post(
  '/announcements',
  validateRequest({ body: adminCreateAnnouncementSchema }),
  asyncRoute(adminCreateAnnouncementController),
);
adminRouter.post(
  '/notifications/broadcast',
  validateRequest({ body: adminBroadcastNotificationSchema }),
  asyncRoute(adminBroadcastNotificationController),
);
adminRouter.post(
  '/notifications/process-reminders',
  validateRequest({ body: processRemindersBodySchema }),
  asyncRoute(adminProcessRemindersController),
);
adminRouter.get('/support/tickets', asyncRoute(adminListSupportTicketsController));
adminRouter.get(
  '/support/tickets/:id',
  validateRequest({ params: engagementIdParamSchema }),
  asyncRoute(adminGetSupportTicketDetailController),
);
adminRouter.post(
  '/support/tickets/:id/responses',
  validateRequest({ params: engagementIdParamSchema, body: createSupportResponseSchema }),
  asyncRoute(adminAddSupportResponseController),
);
adminRouter.patch(
  '/support/tickets/:id/status',
  validateRequest({ params: engagementIdParamSchema, body: updateTicketStatusSchema }),
  asyncRoute(adminUpdateSupportTicketStatusController),
);
adminRouter.get('/audit-logs', asyncRoute(adminListAuditLogsController));
adminRouter.get('/ai-settings', asyncRoute(adminGetAiSettingsController));
adminRouter.patch(
  '/ai-settings',
  validateRequest({ body: adminUpdateAISettingsBodySchema }),
  asyncRoute(adminUpdateAiSettingsController),
);
adminRouter.post(
  '/ai-settings/test-provider',
  validateRequest({ body: testAiProviderBodySchema }),
  asyncRoute(adminTestAiProviderController),
);
