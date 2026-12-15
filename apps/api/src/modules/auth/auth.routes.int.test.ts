import { AuthResponseSchema, UserResponseSchema } from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { authHeader, createTestApp, registerSeeker, resetDatabase } from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

describe('auth routes (integration)', () => {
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

  it('registers a seeker, returns a session and exposes the profile through /me', async () => {
    const session = await registerSeeker(app, { email: 'new-seeker@test.local' });
    expect(session.user.email).toBe('new-seeker@test.local');
    expect(session.accessToken.length).toBeGreaterThan(20);

    const me = await app.inject({
      method: 'GET',
      url: '/v1/auth/me',
      headers: authHeader(session.accessToken),
    });
    expect(me.statusCode).toBe(200);
    const body = UserResponseSchema.parse(me.json());
    expect(body.user.id).toBe(session.userId);
    expect(JSON.stringify(me.json())).not.toContain('passwordHash');
  });

  it('rejects an invalid registration body with the standard error shape', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: {
        role: 'SEEKER',
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      },
    });

    expect(response.statusCode).toBe(400);
    const body: unknown = response.json();
    expect(body).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        message: expect.any(String),
        requestId: expect.any(String),
        details: { issues: expect.any(Array) },
      },
    });
  });

  it('rejects unknown fields on request bodies because schemas are strict', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: {
        role: 'SEEKER',
        name: 'Sokha Chan',
        email: 'strict@test.local',
        password: 'Passw0rd1',
        isAdmin: true,
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('rejects duplicate accounts with a conflict error', async () => {
    await registerSeeker(app, { email: 'dupe@test.local' });

    const response = await app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: {
        role: 'SEEKER',
        name: 'Another Seeker',
        email: 'dupe@test.local',
        password: 'Passw0rd1',
      },
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'ACCOUNT_EXISTS' } });
  });

  it('logs in with valid credentials and rejects a wrong password', async () => {
    await registerSeeker(app, { email: 'login@test.local' });

    const ok = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { identifier: 'login@test.local', password: 'Passw0rd1' },
    });
    expect(ok.statusCode).toBe(200);
    const session = AuthResponseSchema.parse(ok.json());
    expect(session.user.email).toBe('login@test.local');
    expect(ok.cookies.some((cookie) => cookie.name === 'cw_refresh')).toBe(true);

    const bad = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { identifier: 'login@test.local', password: 'WrongPass1' },
    });
    expect(bad.statusCode).toBe(401);
    expect(bad.json()).toMatchObject({ error: { code: 'INVALID_CREDENTIALS' } });
  });

  it('returns a 404 error envelope for unknown routes and 401 without a token', async () => {
    const missing = await app.inject({ method: 'GET', url: '/v1/does-not-exist' });
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toMatchObject({ error: { code: 'ROUTE_NOT_FOUND' } });

    const unauthorized = await app.inject({ method: 'GET', url: '/v1/auth/me' });
    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });
});
