import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { healthRepository } from '../repositories/health.repository';

describe('GET /api/v1/health', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('reports database connected when database check succeeds', async () => {
    vi.spyOn(healthRepository, 'checkDatabaseConnectivity').mockResolvedValue({
      connected: true,
      latencyMs: 2.5,
    });

    const app = createApp();
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.apiVersion).toBe('v1');
    expect(response.body.data.database).toEqual({
      status: 'connected',
      connected: true,
      latencyMs: 2.5,
    });
    expect(response.body.data.timestamp).toBeTruthy();
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('reports database disconnected when database check fails', async () => {
    vi.spyOn(healthRepository, 'checkDatabaseConnectivity').mockResolvedValue({
      connected: false,
      message: 'Connection refused',
    });

    const app = createApp();
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('degraded');
    expect(response.body.data.database).toEqual({
      status: 'disconnected',
      connected: false,
      message: 'Connection refused',
    });
  });

  it('returns standardized 404 error envelope for unknown routes', async () => {
    const app = createApp();
    const response = await request(app).get('/api/v1/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.meta.requestId).toBeTruthy();
  });
});
