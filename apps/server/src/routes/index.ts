import { Router } from 'express';
import { aiRouter } from './ai.routes';
import { authRouter } from './auth.routes';
import { catalogRouter } from './catalog.routes';
import { exportRouter } from './export.routes';
import {
  achievementsRouter,
  adminRouter,
  notificationsRouter,
  remindersRouter,
  supportRouter,
} from './engagement.routes';
import { examRouter } from './exam.routes';
import { folderRouter } from './folder.routes';
import { healthRouter } from './health.routes';
import { integrationsRouter } from './integrations.routes';
import { plannerRouter } from './planner.routes';
import { resourceRouter } from './resource.routes';
import { userRouter } from './user.routes';

export const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/users', userRouter);
v1Router.use('/catalog', catalogRouter);
v1Router.use('/resources', resourceRouter);
v1Router.use('/folders', folderRouter);
v1Router.use('/integrations', integrationsRouter);
v1Router.use('/ai', aiRouter);
v1Router.use('/exports', exportRouter);
v1Router.use('/exams', examRouter);
v1Router.use('/planner', plannerRouter);
v1Router.use('/notifications', notificationsRouter);
v1Router.use('/reminders', remindersRouter);
v1Router.use('/achievements', achievementsRouter);
v1Router.use('/support', supportRouter);
v1Router.use('/admin', adminRouter);
