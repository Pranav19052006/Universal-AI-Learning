import { prisma } from '../config/database';
import { env } from '../config/env';

export interface DatabaseConnectivityResult {
  connected: boolean;
  latencyMs?: number;
  message?: string;
}

export class HealthRepository {
  async checkDatabaseConnectivity(): Promise<DatabaseConnectivityResult> {
    if (!env.databaseUrl) {
      return {
        connected: false,
        message: 'DATABASE_URL is not configured in environment variables.',
      };
    }

    const startedAt = process.hrtime.bigint();
    try {
      await prisma.$queryRaw`SELECT 1`;
      const latencyMs = Number(
        (Number(process.hrtime.bigint() - startedAt) / 1_000_000).toFixed(2),
      );
      return {
        connected: true,
        latencyMs,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown database error';
      return {
        connected: false,
        message: errorMessage,
      };
    }
  }
}

export const healthRepository = new HealthRepository();
