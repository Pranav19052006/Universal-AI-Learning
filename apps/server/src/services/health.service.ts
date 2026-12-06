import type { HealthCheckData } from '@universal-ai-learning/shared';
import { env } from '../config/env';
import { healthRepository } from '../repositories/health.repository';

export class HealthService {
  async getHealthStatus(): Promise<HealthCheckData> {
    const dbCheck = await healthRepository.checkDatabaseConnectivity();
    const apiVersion = env.apiPrefix.split('/').filter(Boolean).pop() ?? 'v1';

    return {
      status: dbCheck.connected ? 'ok' : 'degraded',
      service: 'universal-ai-learning-server',
      apiVersion,
      environment: env.nodeEnv,
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbCheck.connected ? 'connected' : 'disconnected',
        connected: dbCheck.connected,
        ...(dbCheck.latencyMs !== undefined
          ? { latencyMs: dbCheck.latencyMs }
          : {}),
        ...(dbCheck.message ? { message: dbCheck.message } : {}),
      },
      timestamp: new Date().toISOString(),
    };
  }
}

export const healthService = new HealthService();
