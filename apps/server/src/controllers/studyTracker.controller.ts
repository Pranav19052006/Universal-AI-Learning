import type { NextFunction, Request, Response } from 'express';
import { studyTrackerRepository } from '../repositories/studyTracker.repository';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireWorkspaceUserId(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Workspace identity missing');
  }
  return req.auth.userId;
}

export async function getStudyTrackerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.getSnapshot(userId);
    sendSuccess(req, res, snapshot, 200);
  } catch (error) {
    next(error);
  }
}

export async function recordStudyActivityController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.recordActivity(userId, req.body);
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function recordLectureCompletedController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.recordLectureCompleted(
      userId,
      req.body,
    );
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function createMistakesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.addMistakes(userId, req.body.items);
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function toggleMistakeReviewedController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.toggleMistakeReviewed(
      userId,
      String(req.params.id),
    );
    if (!snapshot) {
      throw new AppError(404, 'NOT_FOUND', 'Mistake note not found');
    }
    sendSuccess(req, res, snapshot, 200);
  } catch (error) {
    next(error);
  }
}

export async function addSyllabusTopicController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.addSyllabusTopic(userId, req.body);
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function toggleSyllabusTopicController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.toggleSyllabusTopic(
      userId,
      String(req.params.id),
    );
    if (!snapshot) {
      throw new AppError(404, 'NOT_FOUND', 'Syllabus topic not found');
    }
    sendSuccess(req, res, snapshot, 200);
  } catch (error) {
    next(error);
  }
}

export async function recordWeeklyTestResultController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.recordWeeklyTestResult(
      userId,
      req.body,
    );
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function addRevisionItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.addRevisionItem(userId, req.body);
    sendSuccess(req, res, snapshot, 201);
  } catch (error) {
    next(error);
  }
}

export async function toggleRevisionItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireWorkspaceUserId(req);
    const snapshot = await studyTrackerRepository.toggleRevisionItem(
      userId,
      String(req.params.id),
    );
    if (!snapshot) {
      throw new AppError(404, 'NOT_FOUND', 'Revision schedule item not found');
    }
    sendSuccess(req, res, snapshot, 200);
  } catch (error) {
    next(error);
  }
}
