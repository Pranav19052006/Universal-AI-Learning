import { Router } from 'express';
import {
  createFolderController,
  deleteFolderController,
  listFoldersController,
  updateFolderController,
} from '../controllers/resource.controller';
import { resolveDeviceWorkspace } from '../middleware/auth';
import { validateRequest } from '../middleware/validate';
import {
  createFolderSchema,
  updateFolderSchema,
} from '../validators/resource.validator';

export const folderRouter = Router();

folderRouter.use(resolveDeviceWorkspace);

folderRouter.get('/', listFoldersController);

folderRouter.post(
  '/',
  validateRequest({ body: createFolderSchema }),
  createFolderController,
);

folderRouter.patch(
  '/:id',
  validateRequest({ body: updateFolderSchema }),
  updateFolderController,
);

folderRouter.delete('/:id', deleteFolderController);
