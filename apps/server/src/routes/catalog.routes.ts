import { Router } from 'express';
import { listPublicExamsController } from '../controllers/catalog.controller';
import { validateRequest } from '../middleware/validate';
import { listExamsQuerySchema } from '../validators/catalog.validator';

export const catalogRouter = Router();

catalogRouter.get(
  '/exams',
  validateRequest({ query: listExamsQuerySchema }),
  listPublicExamsController,
);
