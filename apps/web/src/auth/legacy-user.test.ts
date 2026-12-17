/** Ensures API users map to the legacy currentUser fields screens rely on. */
import { describe, expect, it } from 'vitest';

import { apiUser } from '../test/fixtures';
import { toLegacyUser } from './legacy-user';

describe('toLegacyUser', () => {
  it('maps a seeker profile to the legacy currentUser shape', () => {
    const legacy = toLegacyUser(
      apiUser({
        skills: ['AutoCAD', 'Civil 3D'],
        preferredWorkType: 'FULL_TIME',
        headline: 'Civil Engineer',
        photoUrl: 'http://files.test/photo.png',
      }),
    );

    expect(legacy).toMatchObject({
      id: 'user-1',
      role: 'seeker',
      name: 'Sokha Chan',
      email: 'sokha@example.com',
      photo: 'http://files.test/photo.png',
      skill: 'AutoCAD, Civil 3D',
      preference: 'Full-time',
      about: 'Civil Engineer',
      suspended: false,
    });
  });

  it('maps an employer profile and its free unlocks', () => {
    const legacy = toLegacyUser(
      apiUser({
        role: 'EMPLOYER',
        name: 'VET Por',
        companyName: 'Clickworker Co., Ltd.',
        companySlug: 'clickworker',
        companyLogoUrl: 'http://files.test/logo.png',
        companySector: 'HR Tech',
        companySize: '21–100 Employees',
        companyWebsite: 'https://clickworker.example',
        companyAddress: 'Phnom Penh',
        companyDescription: 'Recruitment platform',
        contactName: 'VET Por',
        contactTitle: 'HR Director',
        freeResumeUnlocks: 5,
      }),
    );

    expect(legacy).toMatchObject({
      role: 'employer',
      company: 'Clickworker Co., Ltd.',
      contactName: 'VET Por',
      contactTitle: 'HR Director',
      sector: 'HR Tech',
      companySize: '21–100 Employees',
      logo: 'http://files.test/logo.png',
      website: 'https://clickworker.example',
      address: 'Phnom Penh',
      about: 'Recruitment platform',
      freeResumes: 5,
    });
  });

  it('maps admin and suspended accounts', () => {
    const legacy = toLegacyUser(
      apiUser({
        role: 'ADMIN',
        status: 'SUSPENDED',
        name: null,
        email: 'admin@example.com',
      }),
    );

    expect(legacy.role).toBe('admin');
    expect(legacy.suspended).toBe(true);
    expect(legacy.name).toBe('admin@example.com');
  });
});
