import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Router } from 'express';
import {
  adaptPlanController,
  askStudyAssistantController,
  createMilestoneController,
  deletePlanController,
  generatePlanController,
  getAvailabilityController,
  getComprehensiveAnalyticsController,
  getCountdownController,
  getRevisionCenterController,
  getWeakTopicsController,
  listGoalsController,
  listPlansController,
  listRemindersController,
  listSessionsController,
  listSyllabusController,
  logSessionController,
  rateRevisionController,
  saveAvailabilityController,
  saveGoalController,
  scheduleRevisionController,
  updateSyllabusController,
  updateTaskController,
} from '../controllers/planner.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  adaptiveRescheduleBodySchema,
  createMilestoneBodySchema,
  createOrUpdateGoalBodySchema,
  generateStudyPlanBodySchema,
  logStudySessionBodySchema,
  plannerIdParamSchema,
  rateRevisionBodySchema,
  scheduleRevisionBodySchema,
  studyAssistantAskBodySchema,
  updatePlanTaskBodySchema,
  updateSyllabusProgressBodySchema,
  upsertAvailabilityBodySchema,
} from '../validators/planner.validator';

export const plannerRouter = Router();

function asyncRoute(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

plannerRouter.use(resolveDeviceWorkspace);

// Study Goals & Availability
plannerRouter.post(
  '/goals',
  validateRequest({ body: createOrUpdateGoalBodySchema }),
  asyncRoute(saveGoalController),
);
plannerRouter.get('/goals', asyncRoute(listGoalsController));

plannerRouter.put(
  '/availability',
  validateRequest({ body: upsertAvailabilityBodySchema }),
  asyncRoute(saveAvailabilityController),
);
plannerRouter.get('/availability', asyncRoute(getAvailabilityController));

// Study Plans, Tasks & Adaptive Rescheduler
plannerRouter.post(
  '/plans/generate',
  validateRequest({ body: generateStudyPlanBodySchema }),
  asyncRoute(generatePlanController),
);
plannerRouter.get('/plans', asyncRoute(listPlansController));
plannerRouter.post(
  '/plans/adapt',
  validateRequest({ body: adaptiveRescheduleBodySchema }),
  asyncRoute(adaptPlanController),
);
plannerRouter.delete(
  '/plans/:id',
  validateRequest({ params: plannerIdParamSchema }),
  asyncRoute(deletePlanController),
);
plannerRouter.patch(
  '/tasks/:id',
  validateRequest({ params: plannerIdParamSchema, body: updatePlanTaskBodySchema }),
  asyncRoute(updateTaskController),
);

// Study Sessions
plannerRouter.post(
  '/sessions',
  validateRequest({ body: logStudySessionBodySchema }),
  asyncRoute(logSessionController),
);
plannerRouter.get('/sessions', asyncRoute(listSessionsController));

// Syllabus Tracker, Milestones & Exam Countdown
plannerRouter.put(
  '/syllabus',
  validateRequest({ body: updateSyllabusProgressBodySchema }),
  asyncRoute(updateSyllabusController),
);
plannerRouter.get('/syllabus', asyncRoute(listSyllabusController));
plannerRouter.post(
  '/milestones',
  validateRequest({ body: createMilestoneBodySchema }),
  asyncRoute(createMilestoneController),
);
plannerRouter.get('/countdown', asyncRoute(getCountdownController));

// Spaced Revision Engine
plannerRouter.get('/revisions', asyncRoute(getRevisionCenterController));
plannerRouter.post(
  '/revisions',
  validateRequest({ body: scheduleRevisionBodySchema }),
  asyncRoute(scheduleRevisionController),
);
plannerRouter.post(
  '/revisions/:id/rate',
  validateRequest({ params: plannerIdParamSchema, body: rateRevisionBodySchema }),
  asyncRoute(rateRevisionController),
);

// Weak Topics, Comprehensive Analytics, AI Study Assistant & Reminders
plannerRouter.get('/weak-topics', asyncRoute(getWeakTopicsController));
plannerRouter.get('/analytics', asyncRoute(getComprehensiveAnalyticsController));
plannerRouter.post(
  '/assistant/ask',
  validateRequest({ body: studyAssistantAskBodySchema }),
  asyncRoute(askStudyAssistantController),
);
plannerRouter.get('/reminders', asyncRoute(listRemindersController));
