import type { Request, Response } from 'express';
import { mapReminderDTO, plannerRepository } from '../repositories/planner.repository';
import { analyticsAndAssistantService } from '../services/planner/analyticsAndAssistantService';
import { revisionEngineService } from '../services/planner/revisionEngineService';
import { studyPlannerService } from '../services/planner/studyPlannerService';
import { weakTopicService } from '../services/planner/weakTopicService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return userId;
}

function getParamId(req: Request): string {
  const raw = req.params.id;
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

export async function saveGoalController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const goal = await studyPlannerService.saveGoal(userId, req.body);
  sendSuccess(req, res, { goal }, 201);
}

export async function listGoalsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const goals = await studyPlannerService.listGoals(userId);
  sendSuccess(req, res, { goals });
}

export async function saveAvailabilityController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const availability = await studyPlannerService.saveAvailability(userId, req.body);
  sendSuccess(req, res, { availability });
}

export async function getAvailabilityController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const availability = await studyPlannerService.getAvailability(userId);
  sendSuccess(req, res, { availability });
}

export async function generatePlanController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const plan = await studyPlannerService.generatePlan({ userId, ...req.body });
  sendSuccess(req, res, { plan }, 201);
}

export async function listPlansController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const plans = await studyPlannerService.listPlans(userId);
  sendSuccess(req, res, { plans });
}

export async function updateTaskController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const task = await studyPlannerService.updateTask(userId, getParamId(req), req.body);
  sendSuccess(req, res, { task });
}

export async function adaptPlanController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const result = await studyPlannerService.adaptPlan({
    userId,
    planId: req.body.planId,
    confirmApply: req.body.confirmApply,
    reasonOverride: req.body.reasonOverride,
  });
  sendSuccess(req, res, result);
}

export async function deletePlanController(req: Request, res: Response) {
  const userId = requireUserId(req);
  await studyPlannerService.deletePlan(userId, getParamId(req));
  sendSuccess(req, res, { deleted: true });
}

export async function logSessionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const session = await studyPlannerService.logSession(userId, req.body);
  sendSuccess(req, res, { session }, 201);
}

export async function listSessionsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const sessions = await studyPlannerService.listSessions(userId);
  sendSuccess(req, res, { sessions });
}

export async function updateSyllabusController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const item = await studyPlannerService.updateSyllabusProgress(userId, req.body);
  sendSuccess(req, res, { item });
}

export async function listSyllabusController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const items = await studyPlannerService.listSyllabusProgress(userId);
  sendSuccess(req, res, { items });
}

export async function createMilestoneController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const milestone = await studyPlannerService.createMilestone(userId, req.body);
  sendSuccess(req, res, { milestone }, 201);
}

export async function getCountdownController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const countdown = await studyPlannerService.getExamCountdown(userId);
  sendSuccess(req, res, { countdown });
}

export async function getRevisionCenterController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const summary = await revisionEngineService.getRevisionCenter(userId);
  sendSuccess(req, res, { summary });
}

export async function scheduleRevisionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const schedule = await revisionEngineService.scheduleManualRevision({
    userId,
    ...req.body,
  });
  sendSuccess(req, res, { schedule }, 201);
}

export async function rateRevisionController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const schedule = await revisionEngineService.rateRevision(
    userId,
    getParamId(req),
    req.body.rating,
    req.body.notes,
  );
  sendSuccess(req, res, { schedule });
}

export async function getWeakTopicsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const weakTopics = await weakTopicService.detectWeakTopics(userId);
  sendSuccess(req, res, { weakTopics });
}

export async function getComprehensiveAnalyticsController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const analytics = await analyticsAndAssistantService.getComprehensiveAnalytics(userId);
  sendSuccess(req, res, { analytics });
}

export async function askStudyAssistantController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const reply = await analyticsAndAssistantService.askStudyAssistant(
    userId,
    req.body.question,
    req.body.useAi,
  );
  sendSuccess(req, res, { reply });
}

export async function listRemindersController(req: Request, res: Response) {
  const userId = requireUserId(req);
  const rows = await plannerRepository.listRemindersForUser(userId);
  sendSuccess(req, res, { reminders: rows.map(mapReminderDTO) });
}
