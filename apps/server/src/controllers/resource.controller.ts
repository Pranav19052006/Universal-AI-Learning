import type { NextFunction, Request, Response } from 'express';
import { extractedContentService } from '../services/learning/extractedContentService';
import { lectureTimerService } from '../services/learning/lectureTimerService';
import { getSttProviderAvailability } from '../services/learning/mediaTranscriptionService';
import { resourceService } from '../services/learning/resourceService';
import { AppError } from '../utils/AppError';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse';

function requireUserId(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
  }
  return req.auth.userId;
}

function getParamId(req: Request): string {
  const raw = req.params.id;
  return Array.isArray(raw) ? raw[0] : raw;
}

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.header('User-Agent'),
  };
}

export async function getTaxonomyController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    requireUserId(req);
    const taxonomy = await resourceService.getTaxonomy();
    sendSuccess(req, res, taxonomy, 200);
  } catch (error) {
    next(error);
  }
}

export async function uploadResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await resourceService.uploadFileResource(
      userId,
      req.file,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function createNoteOrBookController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await resourceService.createNoteOrBook(
      userId,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function detectPlatformController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    requireUserId(req);
    const detection = await resourceService.detectPlatform(req.body.url);
    sendSuccess(req, res, detection, 200);
  } catch (error) {
    next(error);
  }
}

export async function importLectureUrlController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await resourceService.importLectureUrl(
      userId,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function uploadTranscriptController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const updated = await resourceService.uploadTranscriptOrPdfSupplement(
      userId,
      getParamId(req),
      req.file,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function getSttConfigController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    requireUserId(req);
    const availability = await getSttProviderAvailability();
    sendSuccess(req, res, availability, 200);
  } catch (error) {
    next(error);
  }
}

export async function transcribeMediaSupplementController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const updated = await resourceService.transcribeAndAttachMedia(
      userId,
      getParamId(req),
      req.file,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function uploadLectureMediaController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await resourceService.uploadLectureMediaResource(
      userId,
      req.file,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function createExternalResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const created = await resourceService.createExternalLink(
      userId,
      req.body,
      extractMeta(req),
    );
    sendSuccess(req, res, created, 201);
  } catch (error) {
    next(error);
  }
}

export async function listResourcesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const query = req.query as unknown as {
      q?: string;
      type?: never;
      status?: never;
      folderId?: string;
      subjectId?: string;
      examId?: string;
      chapterId?: string;
      topicId?: string;
      tag?: string;
      bookmarked?: boolean;
      page: number;
      limit: number;
    };

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;

    const { items, total } = await resourceService.listResources(userId, {
      ...query,
      page,
      limit,
    });

    sendSuccess(
      req,
      res,
      items,
      200,
      buildPaginationMeta(page, limit, total),
    );
  } catch (error) {
    next(error);
  }
}

export async function getResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const resource = await resourceService.getResource(userId, getParamId(req));
    sendSuccess(req, res, resource, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const updated = await resourceService.updateResource(
      userId,
      getParamId(req),
      req.body,
    );
    sendSuccess(req, res, updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const result = await resourceService.deleteResource(
      userId,
      getParamId(req),
      extractMeta(req),
    );
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getResourceStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const status = await resourceService.getProcessingStatus(
      userId,
      getParamId(req),
    );
    sendSuccess(req, res, status, 200);
  } catch (error) {
    next(error);
  }
}

export async function retryResourceProcessingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const job = await resourceService.retryProcessing(userId, getParamId(req));
    sendSuccess(req, res, job, 202);
  } catch (error) {
    next(error);
  }
}

export async function getResourceContentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const pages = await extractedContentService.getResourceContent(
      userId,
      getParamId(req),
    );
    sendSuccess(req, res, pages, 200);
  } catch (error) {
    next(error);
  }
}

export async function downloadResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const target = await resourceService.getDownloadTarget(
      userId,
      getParamId(req),
    );
    const inline = req.query.inline === 'true';
    const safeName = target.originalFilename.replace(/["\r\n]/g, '_');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', target.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
    );
    res.sendFile(target.absolutePath);
  } catch (error) {
    next(error);
  }
}

export async function listFoldersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const folders = await resourceService.listFolders(userId);
    sendSuccess(req, res, folders, 200);
  } catch (error) {
    next(error);
  }
}

export async function createFolderController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const folder = await resourceService.createFolder(userId, req.body);
    sendSuccess(req, res, folder, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateFolderController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const folder = await resourceService.updateFolder(
      userId,
      getParamId(req),
      req.body,
    );
    sendSuccess(req, res, folder, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteFolderController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const result = await resourceService.deleteFolder(userId, getParamId(req));
    sendSuccess(req, res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getLectureTimerStateController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const state = await lectureTimerService.getTimerState(userId, getParamId(req));
    sendSuccess(req, res, state, 200);
  } catch (error) {
    next(error);
  }
}

export async function startLectureTimerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const state = await lectureTimerService.startSession(
      userId,
      getParamId(req),
      req.body,
    );
    sendSuccess(req, res, state, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateLectureTimerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const sessionId = Array.isArray(req.params.sessionId)
      ? req.params.sessionId[0]
      : req.params.sessionId;
    const state = await lectureTimerService.updateSession(
      userId,
      getParamId(req),
      sessionId,
      req.body,
    );
    sendSuccess(req, res, state, 200);
  } catch (error) {
    next(error);
  }
}
