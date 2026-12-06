import { UserRole } from '@universal-ai-learning/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import {
  bookmarkQuestionController,
  checkQuestionAnswerController,
  createCollectionController,
  createMockTestController,
  createQuestionController,
  deleteBookmarkController,
  generateDppController,
  generateQuestionSetController,
  getAttemptController,
  getDppController,
  getExamAnalyticsController,
  getExamConfigController,
  getGenerationBatchController,
  getMockTestInstructionsController,
  getQuestionByIdController,
  listAttemptsController,
  listBookmarksController,
  listCollectionsController,
  listDppsController,
  listExamConfigsController,
  listGenerationBatchesController,
  listIncorrectQuestionsController,
  listMockTestsController,
  listQuestionsController,
  reportQuestionController,
  saveAttemptResponseController,
  startAttemptController,
  submitAttemptController,
  submitDppController,
  updateIncorrectQuestionController,
  upsertExamConfigController,
} from '../controllers/exam.controller';
import { requireRoles, resolveDeviceWorkspace } from '../middleware/auth';
import { aiRateLimiter } from '../middleware/security';
import { validateRequest } from '../middleware/validate';
import {
  bookmarkQuestionBodySchema,
  checkQuestionAnswerBodySchema,
  createCollectionBodySchema,
  createMockTestBodySchema,
  createQuestionBodySchema,
  examIdParamSchema,
  generateDppBodySchema,
  generateQuestionSetBodySchema,
  listQuestionsQuerySchema,
  reportQuestionBodySchema,
  saveAttemptResponseBodySchema,
  startAttemptBodySchema,
  submitAttemptBodySchema,
  submitDppBodySchema,
  updateIncorrectQuestionBodySchema,
  upsertExamConfigBodySchema,
} from '../validators/exam.validator';

export const examRouter = Router();

function asyncRoute(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

const questionIdParamSchema = z.object({
  questionId: z.string().trim().min(1).max(64),
});

examRouter.use(resolveDeviceWorkspace);

// Configurable Examination Settings
examRouter.get('/configs', asyncRoute(listExamConfigsController));
examRouter.get(
  '/configs/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getExamConfigController),
);
examRouter.post(
  '/configs',
  requireRoles(UserRole.EDUCATOR, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest({ body: upsertExamConfigBodySchema }),
  asyncRoute(upsertExamConfigController),
);

// Universal Question Bank & PYQ Repository
examRouter.get(
  '/questions',
  validateRequest({ query: listQuestionsQuerySchema }),
  asyncRoute(listQuestionsController),
);
examRouter.get(
  '/questions/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getQuestionByIdController),
);
examRouter.post(
  '/questions',
  validateRequest({ body: createQuestionBodySchema }),
  asyncRoute(createQuestionController),
);
examRouter.post(
  '/questions/:id/check',
  validateRequest({ params: examIdParamSchema, body: checkQuestionAnswerBodySchema }),
  asyncRoute(checkQuestionAnswerController),
);
examRouter.post(
  '/questions/:id/report',
  validateRequest({ params: examIdParamSchema, body: reportQuestionBodySchema }),
  asyncRoute(reportQuestionController),
);

// AI Question Generator Batches
examRouter.post(
  '/generator/generate',
  aiRateLimiter,
  validateRequest({ body: generateQuestionSetBodySchema }),
  asyncRoute(generateQuestionSetController),
);
examRouter.get('/generator/batches', asyncRoute(listGenerationBatchesController));
examRouter.get(
  '/generator/batches/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getGenerationBatchController),
);

// Daily Practice Papers (DPP)
examRouter.post(
  '/dpp/generate',
  validateRequest({ body: generateDppBodySchema }),
  asyncRoute(generateDppController),
);
examRouter.get('/dpp', asyncRoute(listDppsController));
examRouter.get(
  '/dpp/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getDppController),
);
examRouter.post(
  '/dpp/:id/submit',
  validateRequest({ params: examIdParamSchema, body: submitDppBodySchema }),
  asyncRoute(submitDppController),
);

// Mock Tests & Timed CBT Attempts
examRouter.get('/mock-tests', asyncRoute(listMockTestsController));
examRouter.post(
  '/mock-tests',
  validateRequest({ body: createMockTestBodySchema }),
  asyncRoute(createMockTestController),
);
examRouter.get(
  '/mock-tests/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getMockTestInstructionsController),
);

examRouter.post(
  '/sessions/start',
  validateRequest({ body: startAttemptBodySchema }),
  asyncRoute(startAttemptController),
);
examRouter.post(
  '/attempts/start',
  validateRequest({ body: startAttemptBodySchema }),
  asyncRoute(startAttemptController),
);
examRouter.get('/attempts', asyncRoute(listAttemptsController));
examRouter.get(
  '/attempts/:id',
  validateRequest({ params: examIdParamSchema }),
  asyncRoute(getAttemptController),
);
examRouter.patch(
  '/attempts/:id/responses',
  validateRequest({ params: examIdParamSchema, body: saveAttemptResponseBodySchema }),
  asyncRoute(saveAttemptResponseController),
);
examRouter.post(
  '/attempts/:id/submit',
  validateRequest({ params: examIdParamSchema, body: submitAttemptBodySchema }),
  asyncRoute(submitAttemptController),
);

// Bookmarks, Personal Question Collections, Incorrect Questions & Analytics
examRouter.get('/collections', asyncRoute(listCollectionsController));
examRouter.post(
  '/collections',
  validateRequest({ body: createCollectionBodySchema }),
  asyncRoute(createCollectionController),
);
examRouter.get('/bookmarks', asyncRoute(listBookmarksController));
examRouter.post(
  '/bookmarks',
  validateRequest({ body: bookmarkQuestionBodySchema }),
  asyncRoute(bookmarkQuestionController),
);
examRouter.delete(
  '/bookmarks/:questionId',
  validateRequest({ params: questionIdParamSchema }),
  asyncRoute(deleteBookmarkController),
);
examRouter.get('/incorrect', asyncRoute(listIncorrectQuestionsController));
examRouter.patch(
  '/incorrect/:id',
  validateRequest({ params: examIdParamSchema, body: updateIncorrectQuestionBodySchema }),
  asyncRoute(updateIncorrectQuestionController),
);
examRouter.get('/analytics', asyncRoute(getExamAnalyticsController));
