/** Shared test fixtures for web unit tests. */
import type { ApiUser, AuthResponse } from '@repo/contracts';

/** Builds a complete ApiUser with sensible defaults for tests. */
export function apiUser(overrides: Partial<ApiUser> = {}): ApiUser {
  return {
    id: 'user-1',
    role: 'SEEKER',
    status: 'ACTIVE',
    email: 'sokha@example.com',
    phone: null,
    name: 'Sokha Chan',
    photoUrl: null,
    telegram: null,
    linkedin: null,
    location: null,
    headline: null,
    preferredWorkType: null,
    skills: [],
    languages: [],
    yearsExperience: null,
    companyName: null,
    companySlug: null,
    companyLogoUrl: null,
    contactName: null,
    contactTitle: null,
    companySector: null,
    companySize: null,
    companyAddress: null,
    companyWebsite: null,
    companyDescription: null,
    freeResumeUnlocks: 0,
    lastLoginAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Builds a successful auth response fixture. */
export function authResponse(user: ApiUser, accessToken = 'access-token'): AuthResponse {
  return { user, accessToken, expiresIn: 900 };
}
