import type { AppInstance } from '../../types/app-instance.js';
import { createTestApp, resetDatabase } from '../../test/helpers/int-app.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

describe('health routes', () => {
  let app: AppInstance;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns liveness without touching dependencies', async () => {
    const response = await app.inject({ method: 'GET', url: '/healthz' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', service: 'clickworker-api' });
  });

  it('reports readiness with database and redis up', async () => {
    const response = await app.inject({ method: 'GET', url: '/readyz' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: 'ok',
      database: 'up',
      redis: 'up',
    });
  });

  it('strips unknown internal fields from responses', async () => {
    const response = await app.inject({ method: 'GET', url: '/__test/extra-field' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ visible: 'ok' });
  });
});
