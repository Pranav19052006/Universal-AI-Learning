import type { NextFunction, Request, Response } from 'express';
import { healthService } from '../services/health.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getHealthController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const health = await healthService.getHealthStatus();
    sendSuccess(req, res, health, 200);
  } catch (error) {
    next(error);
  }
}
