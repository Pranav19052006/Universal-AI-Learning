import { Router } from 'express';
import {
  generateExportController,
  listExportHistoryController,
  previewExportController,
  redownloadExportController,
} from '../controllers/export.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { aiRateLimiter } from '../middleware/security';
import { validateRequest } from '../middleware/validate';
import {
  exportIdParamsSchema,
  exportRequestBodySchema,
} from '../validators/export.validator';

export const exportRouter = Router();

exportRouter.use(resolveDeviceWorkspace);

exportRouter.post(
  '/preview',
  validateRequest({ body: exportRequestBodySchema }),
  previewExportController,
);

exportRouter.post(
  '/generate',
  aiRateLimiter,
  validateRequest({ body: exportRequestBodySchema }),
  generateExportController,
);

exportRouter.get('/history', listExportHistoryController);

exportRouter.get(
  '/:id/download',
  validateRequest({ params: exportIdParamsSchema }),
  redownloadExportController,
);
