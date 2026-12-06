import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incomingId = req.header('X-Request-Id');
  const requestId =
    incomingId && incomingId.trim().length > 0
      ? incomingId.trim().slice(0, 64)
      : `req_${crypto.randomUUID()}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
