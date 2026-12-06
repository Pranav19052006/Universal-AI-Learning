import { createApp } from './app';
import { disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { notificationAndReminderService } from './services/notifications/notificationAndReminderService';
import { setReminderSchedulerActive } from './services/notifications/pushProvider';

const app = createApp();

let reminderTimer: NodeJS.Timeout | null = null;

const server = app.listen(env.port, () => {
  logger.info(
    { port: env.port, apiPrefix: env.apiPrefix, env: env.nodeEnv },
    `UNIVERSAL AI LEARNING backend listening on http://localhost:${env.port}${env.apiPrefix}`,
  );

  if (!env.isTest && env.databaseUrl) {
    setReminderSchedulerActive(true);
    reminderTimer = setInterval(() => {
      void notificationAndReminderService.processDueReminders().catch((err) => {
        logger.warn({ err }, 'Scheduled reminder cycle failed');
      });
    }, 5 * 60 * 1000);
    reminderTimer.unref();
  }
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Graceful shutdown initiated');
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
    setReminderSchedulerActive(false);
  }
  server.close(async () => {
    await disconnectDatabase();
    logger.info('HTTP server and database connections closed');
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
