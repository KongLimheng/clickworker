import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { authHeader, createTestApp, registerEmployer, resetDatabase } from './test/helpers/int-app.js';
import type { AppInstance } from './types/app-instance.js';

describe('runtime API gates (integration)', () => {
  let app: AppInstance;
  let productionApp: AppInstance;

  beforeAll(async () => {
    app = await createTestApp();
    productionApp = await createTestApp({
      NODE_ENV: 'production',
      COOKIE_SECURE: 'true',
    });
  });

  beforeEach(async () => {
    await resetDatabase(app.db);
  });

  afterAll(async () => {
    await Promise.all([app.close(), productionApp.close()]);
  });

  it('serves Swagger docs in non-production and hides them in production', async () => {
    const devRoot = await app.inject({ method: 'GET', url: '/' });
    expect(devRoot.statusCode).toBe(200);
    expect(devRoot.json()).toMatchObject({ docs: '/docs' });
    const devDocs = await app.inject({ method: 'GET', url: '/docs' });
    expect(devDocs.statusCode).not.toBe(404);

    const prodRoot = await productionApp.inject({ method: 'GET', url: '/' });
    expect(prodRoot.statusCode).toBe(200);
    expect(prodRoot.json()).not.toHaveProperty('docs');
    const prodDocs = await productionApp.inject({ method: 'GET', url: '/docs' });
    expect(prodDocs.statusCode).toBe(404);
  });

  it('rejects anonymous and non-seeker job applications', async () => {
    const anonymous = await app.inject({
      method: 'POST',
      url: '/v1/jobs/job-1/apply',
      payload: {},
    });
    expect(anonymous.statusCode).toBe(401);

    const employer = await registerEmployer(app, { email: 'apply-employer@test.local' });
    const asEmployer = await app.inject({
      method: 'POST',
      url: '/v1/jobs/job-1/apply',
      headers: authHeader(employer.accessToken),
      payload: {},
    });
    expect(asEmployer.statusCode).toBe(403);
  });

  it('rejects anonymous ATS candidate requests', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/ats/candidates' });
    expect(response.statusCode).toBe(401);
  });
});
