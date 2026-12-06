import { UserRole } from '@universal-ai-learning/shared';
import { Router } from 'express';
import {
  addRevisionItemController,
  addSyllabusTopicController,
  createMistakesController,
  getStudyTrackerController,
  recordLectureCompletedController,
  recordStudyActivityController,
  recordWeeklyTestResultController,
  toggleMistakeReviewedController,
  toggleRevisionItemController,
  toggleSyllabusTopicController,
} from '../controllers/studyTracker.controller';
import {
  getDashboardController,
  getMeController,
  getNotificationsController,
  getSettingsController,
  rbacScopeCheckController,
  updateMeController,
  updateSettingsController,
  uploadProfileImageController,
} from '../controllers/user.controller';
import { requireRoles, resolveDeviceWorkspace } from '../middleware/auth';
import { avatarUploadMiddleware } from '../middleware/upload';
import { validateRequest } from '../middleware/validate';
import {
  createMistakesBodySchema,
  createRevisionBodySchema,
  createSyllabusBodySchema,
  createWeeklyTestResultBodySchema,
  logActivityBodySchema,
  logLectureBodySchema,
  trackerItemParamsSchema,
} from '../validators/studyTracker.validator';
import {
  updateProfileSchema,
  updateSettingsSchema,
} from '../validators/user.validator';

export const userRouter = Router();

userRouter.use(resolveDeviceWorkspace);

userRouter.get('/me', getMeController);

userRouter.patch(
  '/me',
  validateRequest({ body: updateProfileSchema }),
  updateMeController,
);

userRouter.post(
  '/me/profile-image',
  avatarUploadMiddleware.single('image'),
  uploadProfileImageController,
);

userRouter.get('/me/settings', getSettingsController);

userRouter.patch(
  '/me/settings',
  validateRequest({ body: updateSettingsSchema }),
  updateSettingsController,
);

userRouter.get('/me/dashboard', getDashboardController);

userRouter.get('/me/notifications', getNotificationsController);

userRouter.get('/me/study-tracker', getStudyTrackerController);

userRouter.post(
  '/me/study-tracker/activity',
  validateRequest({ body: logActivityBodySchema }),
  recordStudyActivityController,
);

userRouter.post(
  '/me/study-tracker/lectures',
  validateRequest({ body: logLectureBodySchema }),
  recordLectureCompletedController,
);

userRouter.post(
  '/me/study-tracker/mistakes',
  validateRequest({ body: createMistakesBodySchema }),
  createMistakesController,
);

userRouter.patch(
  '/me/study-tracker/mistakes/:id',
  validateRequest({ params: trackerItemParamsSchema }),
  toggleMistakeReviewedController,
);

userRouter.post(
  '/me/study-tracker/syllabus',
  validateRequest({ body: createSyllabusBodySchema }),
  addSyllabusTopicController,
);

userRouter.patch(
  '/me/study-tracker/syllabus/:id',
  validateRequest({ params: trackerItemParamsSchema }),
  toggleSyllabusTopicController,
);

userRouter.post(
  '/me/study-tracker/weekly-tests',
  validateRequest({ body: createWeeklyTestResultBodySchema }),
  recordWeeklyTestResultController,
);

userRouter.post(
  '/me/study-tracker/revisions',
  validateRequest({ body: createRevisionBodySchema }),
  addRevisionItemController,
);

userRouter.patch(
  '/me/study-tracker/revisions/:id',
  validateRequest({ params: trackerItemParamsSchema }),
  toggleRevisionItemController,
);

userRouter.get(
  '/educator-scope',
  requireRoles(UserRole.EDUCATOR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  rbacScopeCheckController,
);

userRouter.get(
  '/admin-scope',
  requireRoles(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  rbacScopeCheckController,
);
