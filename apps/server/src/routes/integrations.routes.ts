import { Router } from 'express';
import {
  addPwChapterController,
  addPwLectureLinkController,
  addPwSubjectController,
  attemptOfficialPwSyncController,
  createPwBatchController,
  deletePwBatchController,
  getPwBatchDetailController,
  getPwConnectorStatusController,
  importPwBatchMaterialController,
  listIntegrationsController,
  listPwBatchesController,
  openPwLectureWorkspaceController,
  updatePwBatchController,
  updatePwLectureLinkController,
  updatePwStudyProgressController,
  validatePwUrlController,
} from '../controllers/integrations.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { aiRateLimiter, uploadRateLimiter } from '../middleware/security';
import { resourceUploadMiddleware } from '../middleware/upload';
import { validateRequest } from '../middleware/validate';
import {
  createBatchSchema,
  createChapterSchema,
  createLectureLinkSchema,
  createSubjectSchema,
  importBatchMaterialBodySchema,
  updateBatchProgressSchema,
  updateBatchSchema,
  updateLectureLinkSchema,
  validatePwUrlSchema,
} from '../validators/integrations.validator';

export const integrationsRouter = Router();

integrationsRouter.use(resolveDeviceWorkspace);

integrationsRouter.get('/', listIntegrationsController);

// Official connector capability check & disabled sync endpoint
integrationsRouter.get('/pw/connector-status', getPwConnectorStatusController);
integrationsRouter.post(
  '/pw/validate-url',
  validateRequest({ body: validatePwUrlSchema }),
  validatePwUrlController,
);
integrationsRouter.post('/pw/sync', attemptOfficialPwSyncController);

// Connected PW Batches CRUD
integrationsRouter.get('/pw/batches', listPwBatchesController);
integrationsRouter.post(
  '/pw/batches',
  validateRequest({ body: createBatchSchema }),
  createPwBatchController,
);
integrationsRouter.get('/pw/batches/:batchId', getPwBatchDetailController);
integrationsRouter.patch(
  '/pw/batches/:batchId',
  validateRequest({ body: updateBatchSchema }),
  updatePwBatchController,
);
integrationsRouter.delete('/pw/batches/:batchId', deletePwBatchController);

// Batch Organization: Subjects -> Chapters -> Lecture/DPP/Test Links & Study Progress
integrationsRouter.post(
  '/pw/batches/:batchId/subjects',
  validateRequest({ body: createSubjectSchema }),
  addPwSubjectController,
);
integrationsRouter.post(
  '/pw/subjects/:subjectId/chapters',
  validateRequest({ body: createChapterSchema }),
  addPwChapterController,
);
integrationsRouter.post(
  '/pw/batches/:batchId/links',
  validateRequest({ body: createLectureLinkSchema }),
  addPwLectureLinkController,
);
integrationsRouter.patch(
  '/pw/links/:linkId',
  validateRequest({ body: updateLectureLinkSchema }),
  updatePwLectureLinkController,
);
integrationsRouter.post(
  '/pw/links/:linkId/open-workspace',
  openPwLectureWorkspaceController,
);
integrationsRouter.put(
  '/pw/batches/:batchId/progress',
  validateRequest({ body: updateBatchProgressSchema }),
  updatePwStudyProgressController,
);

// Authorised PW Study Material & File Import (PDF, DOCX, TXT, Transcript, Personal Note)
integrationsRouter.post(
  '/pw/batches/:batchId/materials',
  uploadRateLimiter,
  resourceUploadMiddleware.single('file'),
  validateRequest({ body: importBatchMaterialBodySchema }),
  importPwBatchMaterialController,
);
