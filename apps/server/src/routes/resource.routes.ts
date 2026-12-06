import { Router } from 'express';
import {
  createExternalResourceController,
  createNoteOrBookController,
  deleteResourceController,
  detectPlatformController,
  downloadResourceController,
  getLectureTimerStateController,
  getResourceContentController,
  getResourceController,
  getResourceStatusController,
  getSttConfigController,
  getTaxonomyController,
  importLectureUrlController,
  listResourcesController,
  retryResourceProcessingController,
  startLectureTimerController,
  transcribeMediaSupplementController,
  updateLectureTimerController,
  updateResourceController,
  uploadLectureMediaController,
  uploadResourceController,
  uploadTranscriptController,
} from '../controllers/resource.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { uploadRateLimiter } from '../middleware/security';
import {
  lectureMediaUploadMiddleware,
  resourceUploadMiddleware,
} from '../middleware/upload';
import { validateRequest } from '../middleware/validate';
import {
  createExternalResourceSchema,
  createNoteOrBookSchema,
  detectPlatformSchema,
  importLectureUrlSchema,
  lectureTimerSessionParamsSchema,
  listResourcesQuerySchema,
  startLectureTimerBodySchema,
  transcribeMediaBodySchema,
  updateLectureTimerBodySchema,
  updateResourceSchema,
  uploadLectureMediaBodySchema,
  uploadResourceBodySchema,
  uploadTranscriptBodySchema,
} from '../validators/resource.validator';

export const resourceRouter = Router();

resourceRouter.use(resolveDeviceWorkspace);

resourceRouter.get('/taxonomy', getTaxonomyController);
resourceRouter.get('/stt-config', getSttConfigController);

resourceRouter.post(
  '/lecture-media',
  uploadRateLimiter,
  lectureMediaUploadMiddleware.single('file'),
  validateRequest({ body: uploadLectureMediaBodySchema }),
  uploadLectureMediaController,
);

resourceRouter.get(
  '/',
  validateRequest({ query: listResourcesQuerySchema }),
  listResourcesController,
);

resourceRouter.post(
  '/upload',
  uploadRateLimiter,
  resourceUploadMiddleware.single('file'),
  validateRequest({ body: uploadResourceBodySchema }),
  uploadResourceController,
);

resourceRouter.post(
  '/note',
  validateRequest({ body: createNoteOrBookSchema }),
  createNoteOrBookController,
);

resourceRouter.post(
  '/external',
  validateRequest({ body: createExternalResourceSchema }),
  createExternalResourceController,
);

resourceRouter.post(
  '/detect-platform',
  validateRequest({ body: detectPlatformSchema }),
  detectPlatformController,
);

resourceRouter.post(
  '/import-url',
  validateRequest({ body: importLectureUrlSchema }),
  importLectureUrlController,
);

resourceRouter.post(
  '/:id/transcript',
  uploadRateLimiter,
  resourceUploadMiddleware.single('file'),
  validateRequest({ body: uploadTranscriptBodySchema }),
  uploadTranscriptController,
);

resourceRouter.post(
  '/:id/media-transcribe',
  uploadRateLimiter,
  lectureMediaUploadMiddleware.single('file'),
  validateRequest({ body: transcribeMediaBodySchema }),
  transcribeMediaSupplementController,
);

resourceRouter.get('/:id', getResourceController);

resourceRouter.patch(
  '/:id',
  validateRequest({ body: updateResourceSchema }),
  updateResourceController,
);

resourceRouter.delete('/:id', deleteResourceController);

resourceRouter.get('/:id/status', getResourceStatusController);

resourceRouter.post('/:id/retry', retryResourceProcessingController);

resourceRouter.get('/:id/content', getResourceContentController);

resourceRouter.get('/:id/download', downloadResourceController);

resourceRouter.get('/:id/study-timer', getLectureTimerStateController);

resourceRouter.post(
  '/:id/study-timer',
  validateRequest({ body: startLectureTimerBodySchema }),
  startLectureTimerController,
);

resourceRouter.patch(
  '/:id/study-timer/:sessionId',
  validateRequest({
    params: lectureTimerSessionParamsSchema,
    body: updateLectureTimerBodySchema,
  }),
  updateLectureTimerController,
);
