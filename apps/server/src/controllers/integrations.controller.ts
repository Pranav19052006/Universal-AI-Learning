import type { NextFunction, Request, Response } from 'express';
import { pwIntegrationService } from '../services/integrations/pwIntegrationService';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
  }
  return req.auth.userId;
}

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? val[0] : val;
}

export async function listIntegrationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const items = await pwIntegrationService.listIntegrations(userId);
    sendSuccess(req, res, items, 200);
  } catch (error) {
    next(error);
  }
}

export async function getPwConnectorStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    requireUserId(req);
    const status = pwIntegrationService.getConnectorStatus();
    sendSuccess(req, res, status, 200);
  } catch (error) {
    next(error);
  }
}

export async function validatePwUrlController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    requireUserId(req);
    const result = pwIntegrationService.validatePwUrl(req.body.url);
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function attemptOfficialPwSyncController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    await pwIntegrationService.attemptOfficialSync(userId, req.body?.batchId);
  } catch (error) {
    next(error);
  }
}

export async function listPwBatchesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const batches = await pwIntegrationService.listBatches(userId);
    sendSuccess(req, res, batches, 200);
  } catch (error) {
    next(error);
  }
}

export async function getPwBatchDetailController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const batch = await pwIntegrationService.getBatchById(
      userId,
      getParam(req, 'batchId'),
    );
    sendSuccess(req, res, batch, 200);
  } catch (error) {
    next(error);
  }
}

export async function createPwBatchController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await pwIntegrationService.createBatch(userId, req.body);
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function updatePwBatchController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const updated = await pwIntegrationService.updateBatch(
      userId,
      getParam(req, 'batchId'),
      req.body,
    );
    sendSuccess(req, res, updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function deletePwBatchController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const deleted = await pwIntegrationService.deleteBatch(
      userId,
      getParam(req, 'batchId'),
    );
    sendSuccess(req, res, deleted, 200);
  } catch (error) {
    next(error);
  }
}

export async function addPwSubjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const subject = await pwIntegrationService.addSubject(
      userId,
      getParam(req, 'batchId'),
      req.body,
    );
    sendSuccess(req, res, subject, 201);
  } catch (error) {
    next(error);
  }
}

export async function addPwChapterController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const chapter = await pwIntegrationService.addChapter(
      userId,
      getParam(req, 'subjectId'),
      req.body,
    );
    sendSuccess(req, res, chapter, 201);
  } catch (error) {
    next(error);
  }
}

export async function addPwLectureLinkController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const link = await pwIntegrationService.addLectureOrResourceLink(
      userId,
      getParam(req, 'batchId'),
      req.body,
    );
    sendSuccess(req, res, link, 201);
  } catch (error) {
    next(error);
  }
}

export async function updatePwLectureLinkController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const updated = await pwIntegrationService.updateLectureOrResourceLink(
      userId,
      getParam(req, 'linkId'),
      req.body,
    );
    sendSuccess(req, res, updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function openPwLectureWorkspaceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const result = await pwIntegrationService.openLectureWorkspace(
      userId,
      getParam(req, 'linkId'),
      {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      },
    );
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function updatePwStudyProgressController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const progress = await pwIntegrationService.updateStudyProgress(
      userId,
      getParam(req, 'batchId'),
      req.body,
    );
    sendSuccess(req, res, progress, 200);
  } catch (error) {
    next(error);
  }
}

export async function importPwBatchMaterialController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const material = await pwIntegrationService.importMaterialToBatch(
      userId,
      getParam(req, 'batchId'),
      req.file,
      req.body,
      { ipAddress: req.ip, userAgent: req.header('User-Agent') },
    );
    sendSuccess(req, res, material, 201);
  } catch (error) {
    next(error);
  }
}
