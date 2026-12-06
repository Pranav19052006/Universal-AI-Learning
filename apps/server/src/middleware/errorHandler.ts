import { Prisma } from '@prisma/client';
import { sanitizeUserFacingMessage } from '@universal-ai-learning/shared';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';

function sanitizeErrorSummary(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unknown error';
  return raw
    .replace(/mysql:\/\/[^\s"']+/gi, 'mysql://***@***')
    .replace(/(password|secret|token|key)=[^\s&;]+/gi, '$1=***');
}

export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(
    new AppError(
      404,
      'NOT_FOUND',
      `Route ${req.method} ${req.originalUrl} not found`,
    ),
  );
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (!err.isOperational || err.statusCode >= 500) {
      logger.error(
        { requestId: req.requestId, code: err.code, message: sanitizeErrorSummary(err) },
        err.message,
      );
    }
    sendError(
      req,
      res,
      err.statusCode,
      err.code,
      err.statusCode >= 500
        ? sanitizeUserFacingMessage(
            err.message,
            'Something went wrong while completing your request. Please try again shortly.',
          )
        : err.message,
      err.details,
    );
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendError(req, res, 409, 'CONFLICT', 'A matching record already exists.');
      return;
    }
    if (err.code === 'P2025') {
      sendError(req, res, 404, 'NOT_FOUND', 'Requested record was not found.');
      return;
    }
    logger.error(
      { requestId: req.requestId, prismaCode: err.code, summary: sanitizeErrorSummary(err) },
      'Prisma known request error',
    );
    sendError(
      req,
      res,
      500,
      'DATABASE_UNAVAILABLE',
      'Unable to save or load your study data right now. Please try again shortly.',
    );
    return;
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error(
      { requestId: req.requestId, summary: sanitizeErrorSummary(err) },
      'MySQL database connection/initialization failed',
    );
    sendError(
      req,
      res,
      503,
      'DATABASE_UNAVAILABLE',
      'The learning service is temporarily unavailable. Please try again in a moment.',
    );
    return;
  }

  if (err instanceof Error && err.message.includes('CORS policy')) {
    sendError(req, res, 403, 'FORBIDDEN', err.message);
    return;
  }

  logger.error(
    { requestId: req.requestId, summary: sanitizeErrorSummary(err) },
    'Unhandled server error',
  );
  sendError(
    req,
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'Something went wrong on our side. Please try again in a moment.',
  );
}
