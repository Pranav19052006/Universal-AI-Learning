import { Router } from 'express';
import { getHealthController } from '../controllers/health.controller';
import { validateRequest } from '../middleware/validate';
import { healthQuerySchema } from '../validators/common.validator';

export const healthRouter = Router();

healthRouter.get(
  '/',
  validateRequest({ query: healthQuerySchema }),
  getHealthController,
);
