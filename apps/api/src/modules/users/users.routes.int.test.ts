import { CompanyListSchema, CompanyResponseSchema } from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
  createTestApp,
  registerEmployer,
  registerSeeker,
  resetDatabase,
} from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

describe('companies and public profile routes (integration)', () => {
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

  it('hides company contact details from anonymous callers and shows them to signed-in users', async () => {
    await registerEmployer(app, {
      email: 'co-employer@test.local',
      name: 'Vet Por',
      companyName: 'Vet Por Construction',
    });
    const seeker = await registerSeeker(app, { email: 'co-seeker@test.local' });

    const anonymousList = await app.inject({ method: 'GET', url: '/v1/companies' });
    expect(anonymousList.statusCode).toBe(200);
    const anonymousCompanies = CompanyListSchema.parse(anonymousList.json()).data;
    expect(anonymousCompanies).toHaveLength(1);
    expect(anonymousCompanies[0]).toMatchObject({
      name: 'Vet Por Construction',
      contactName: null,
      contactTitle: null,
    });

    const slug = anonymousCompanies[0]?.slug;
    expect(slug).toBeTruthy();

    const anonymousDetail = await app.inject({ method: 'GET', url: `/v1/companies/${slug}` });
    expect(anonymousDetail.statusCode).toBe(200);
    const anonymousCompany = CompanyResponseSchema.parse(anonymousDetail.json()).company;
    expect(anonymousCompany.contactName).toBeNull();
    expect(anonymousCompany.contactTitle).toBeNull();

    const signedInList = await app.inject({
      method: 'GET',
      url: '/v1/companies',
      headers: authHeader(seeker.accessToken),
    });
    expect(signedInList.statusCode).toBe(200);
    expect(CompanyListSchema.parse(signedInList.json()).data[0]?.contactName).toBe('Vet Por');

    const signedInDetail = await app.inject({
      method: 'GET',
      url: `/v1/companies/${slug}`,
      headers: authHeader(seeker.accessToken),
    });
    expect(signedInDetail.statusCode).toBe(200);
    expect(CompanyResponseSchema.parse(signedInDetail.json()).company.contactName).toBe('Vet Por');

    const invalidTokenDetail = await app.inject({
      method: 'GET',
      url: `/v1/companies/${slug}`,
      headers: { authorization: 'Bearer not-a-real-token' },
    });
    expect(invalidTokenDetail.statusCode).toBe(200);
    expect(CompanyResponseSchema.parse(invalidTokenDetail.json()).company.contactName).toBeNull();
  });

  it('returns the same 404 for non-employer and unknown public profile ids', async () => {
    const employer = await registerEmployer(app, { email: 'profile-employer@test.local' });
    const seeker = await registerSeeker(app, { email: 'profile-seeker@test.local' });

    const publicEmployer = await app.inject({
      method: 'GET',
      url: `/v1/users/${employer.userId}/public`,
    });
    expect(publicEmployer.statusCode).toBe(200);
    expect(publicEmployer.json()).toEqual({
      user: {
        id: employer.userId,
        role: 'EMPLOYER',
        companyName: employer.user.companyName,
        companySlug: employer.user.companySlug,
      },
    });

    const seekerProfile = await app.inject({
      method: 'GET',
      url: `/v1/users/${seeker.userId}/public`,
    });
    const unknownProfile = await app.inject({
      method: 'GET',
      url: '/v1/users/00000000-0000-4000-8000-000000000000/public',
    });
    expect(seekerProfile.statusCode).toBe(404);
    expect(unknownProfile.statusCode).toBe(404);
    expect(seekerProfile.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(unknownProfile.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});
