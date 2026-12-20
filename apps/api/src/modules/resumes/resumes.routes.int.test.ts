import {
  ResumeListSchema,
  ResumeResponseSchema,
  ResumeWithCompletenessSchema,
  type ResumeDto,
} from '@repo/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  authHeader,
  createAdmin,
  createTestApp,
  registerEmployer,
  registerSeeker,
  resetDatabase,
} from '../../test/helpers/int-app.js';
import type { AppInstance } from '../../types/app-instance.js';

const LONG_SUMMARY = `${'Experienced structural engineer with a strong record of delivering safe projects. '.repeat(4)}`;

function redactedSummary(summary: string): string {
  return summary.length > 160 ? `${summary.slice(0, 160)}…` : summary;
}

async function seedResume(app: AppInstance, ownerId: string): Promise<string> {
  const resume = await app.db.resume.create({
    data: {
      ownerId,
      applicantName: 'Sokha Chan',
      headline: 'Senior Engineer',
      category: 'Engineering & CAD',
      workType: 'FULL_TIME',
      location: 'Phnom Penh',
      provinces: ['Phnom Penh', 'Kandal'],
      coverUrl: 'https://cdn.example/cover.jpg',
      yearsExperience: 5,
      skills: ['AutoCAD', 'SolidWorks'],
      languages: ['Khmer', 'English'],
      summary: LONG_SUMMARY,
      background: 'Detailed private background.',
      highlights: ['Led a team of five', 'Cut costs by 20%'],
      tools: 'AutoCAD, Revit',
      availability: 'Immediately',
      phone: '012345678',
      email: 'sokha@test.local',
      telegram: '@sokha',
      linkedin: 'https://linkedin.com/in/sokha',
      status: 'AVAILABLE',
      published: true,
      approval: 'APPROVED',
      publishedAt: new Date(),
      experiences: {
        create: [
          {
            title: 'Senior Engineer',
            company: 'ACME',
            period: '2020-2024',
            location: 'Phnom Penh',
            duties: ['Designed structures'],
            wins: ['Won an industry award'],
            sortOrder: 0,
          },
        ],
      },
      education: {
        create: [{ degree: 'BSc Civil Engineering', institution: 'RUPP', year: '2018', sortOrder: 0 }],
      },
      certifications: {
        create: [{ program: 'PE License', issuer: 'Engineering Board', year: '2021', sortOrder: 0 }],
      },
      references: {
        create: [
          {
            name: 'Dara Sok',
            position: 'Site Manager',
            phone: '098765432',
            email: 'dara@test.local',
            sortOrder: 0,
          },
        ],
      },
    },
    select: { id: true },
  });

  const file = await app.db.fileAsset.create({
    data: {
      ownerId,
      storageKey: `resume-tests/${resume.id}/cv.pdf`,
      originalName: 'cv.pdf',
      mimeType: 'application/pdf',
      size: 4,
      kind: 'CV',
      visibility: 'PRIVATE',
    },
    select: { id: true },
  });
  await app.db.resumeFile.create({
    data: { resumeId: resume.id, fileId: file.id, kind: 'CV', sortOrder: 0 },
  });
  return resume.id;
}

function expectRedacted(resume: ResumeDto): void {
  expect(resume.summary).toBe(redactedSummary(LONG_SUMMARY));
  expect(resume.background).toBeNull();
  expect(resume.highlights).toEqual([]);
  expect(resume.tools).toBeNull();
  expect(resume.experience).toEqual([]);
  expect(resume.education).toEqual([]);
  expect(resume.certifications).toEqual([]);
  expect(resume.references).toEqual([]);
  expect(resume.provinces).toEqual(['Phnom Penh', 'Kandal']);
  expect(resume.coverUrl).toBe('https://cdn.example/cover.jpg');
  expect(resume.attachmentCount).toBe(1);
  expect(resume.attachments).toBeUndefined();
  expect(resume.contactLocked).toBe(true);
  expect(resume.contact).toBeUndefined();
}

function expectFull(resume: ResumeDto): void {
  expect(resume.summary).toBe(LONG_SUMMARY);
  expect(resume.background).toBe('Detailed private background.');
  expect(resume.highlights).toEqual(['Led a team of five', 'Cut costs by 20%']);
  expect(resume.tools).toBe('AutoCAD, Revit');
  expect(resume.experience).toHaveLength(1);
  expect(resume.experience[0]).toMatchObject({ title: 'Senior Engineer', company: 'ACME' });
  expect(resume.education).toHaveLength(1);
  expect(resume.certifications).toHaveLength(1);
  expect(resume.references).toHaveLength(1);
  expect(resume.references[0]).toMatchObject({
    name: 'Dara Sok',
    position: 'Site Manager',
    phone: '098765432',
    email: 'dara@test.local',
  });
  expect(resume.provinces).toEqual(['Phnom Penh', 'Kandal']);
  expect(resume.coverUrl).toBe('https://cdn.example/cover.jpg');
  expect(resume.attachments).toHaveLength(1);
  expect(resume.attachments?.[0]).toMatchObject({ name: 'cv.pdf', kind: 'CV' });
  expect(resume.contactLocked).toBe(false);
  expect(resume.contact).toEqual({
    phone: '012345678',
    email: 'sokha@test.local',
    telegram: '@sokha',
    linkedin: 'https://linkedin.com/in/sokha',
  });
}

describe('resumes paywall and auth (integration)', () => {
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

  it('redacts paid resume fields in the public list for anonymous viewers', async () => {
    const seeker = await registerSeeker(app, { email: 'resume-owner@test.local' });
    const resumeId = await seedResume(app, seeker.userId);

    const response = await app.inject({ method: 'GET', url: '/v1/resumes' });
    expect(response.statusCode).toBe(200);
    const body = ResumeListSchema.parse(response.json());
    const resume = body.data.find((entry) => entry.id === resumeId);
    if (!resume) throw new Error('expected the published resume in the list');
    expectRedacted(resume);
  });

  it('requires login to read resume details', async () => {
    const seeker = await registerSeeker(app, { email: 'resume-owner@test.local' });
    const resumeId = await seedResume(app, seeker.userId);

    const response = await app.inject({ method: 'GET', url: `/v1/resumes/${resumeId}` });
    expect(response.statusCode).toBe(401);
  });

  it('rejects a non-owner seeker reading resume details', async () => {
    const owner = await registerSeeker(app, { email: 'resume-owner@test.local' });
    const other = await registerSeeker(app, { email: 'other-seeker@test.local' });
    const resumeId = await seedResume(app, owner.userId);

    const response = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(other.accessToken),
    });
    expect(response.statusCode).toBe(403);
  });

  it('returns redacted details to a locked employer and the full profile after unlocking', async () => {
    const seeker = await registerSeeker(app, { email: 'resume-owner@test.local' });
    const employer = await registerEmployer(app, { email: 'employer@test.local' });
    const resumeId = await seedResume(app, seeker.userId);

    const locked = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(employer.accessToken),
    });
    expect(locked.statusCode).toBe(200);
    const lockedBody = ResumeResponseSchema.parse(locked.json());
    expectRedacted(lockedBody.resume);

    const unlock = await app.inject({
      method: 'POST',
      url: '/v1/purchases/free',
      headers: {
        ...authHeader(employer.accessToken),
        'idempotency-key': 'resume-test-unlock-1',
      },
      payload: { resumeId },
    });
    expect(unlock.statusCode).toBe(201);

    const unlocked = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(employer.accessToken),
    });
    expect(unlocked.statusCode).toBe(200);
    const unlockedBody = ResumeResponseSchema.parse(unlocked.json());
    expectFull(unlockedBody.resume);
  });

  it('returns the full profile to the owner seeker and to an admin', async () => {
    const seeker = await registerSeeker(app, { email: 'resume-owner@test.local' });
    const admin = await createAdmin(app, { email: 'admin@test.local' });
    const resumeId = await seedResume(app, seeker.userId);

    const asOwner = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(seeker.accessToken),
    });
    expect(asOwner.statusCode).toBe(200);
    expectFull(ResumeResponseSchema.parse(asOwner.json()).resume);

    const asAdmin = await app.inject({
      method: 'GET',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(admin.accessToken),
    });
    expect(asAdmin.statusCode).toBe(200);
    expectFull(ResumeResponseSchema.parse(asAdmin.json()).resume);
  });

  it('creates and updates resume builder fields and references', async () => {
    const seeker = await registerSeeker(app, { email: 'builder-seeker@test.local' });

    const created = await app.inject({
      method: 'POST',
      url: '/v1/resumes',
      headers: authHeader(seeker.accessToken),
      payload: {
        headline: 'Civil Site Engineer',
        category: 'Engineering & CAD',
        workType: 'FULL_TIME',
        location: 'Phnom Penh',
        provinces: ['Phnom Penh', 'Kandal'],
        coverUrl: 'https://cdn.example/cover-1.jpg',
        references: [
          {
            name: 'Dara Sok',
            position: 'Site Manager',
            phone: '098 765 432',
            email: 'Dara@Test.Local',
          },
        ],
      },
    });
    expect(created.statusCode).toBe(201);
    const createdBody = ResumeWithCompletenessSchema.parse(created.json());
    expect(createdBody.resume).toMatchObject({
      provinces: ['Phnom Penh', 'Kandal'],
      coverUrl: 'https://cdn.example/cover-1.jpg',
    });
    expect(createdBody.resume.references).toEqual([
      expect.objectContaining({
        name: 'Dara Sok',
        position: 'Site Manager',
        phone: '098 765 432',
        email: 'dara@test.local',
      }),
    ]);

    const resumeId = createdBody.resume.id;
    const updated = await app.inject({
      method: 'PATCH',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(seeker.accessToken),
      payload: {
        provinces: ['Siem Reap'],
        coverUrl: null,
        references: [{ name: 'Sophea Lim', position: null, phone: null, email: null }],
      },
    });
    expect(updated.statusCode).toBe(200);
    const updatedBody = ResumeResponseSchema.parse(updated.json());
    expect(updatedBody.resume.provinces).toEqual(['Siem Reap']);
    expect(updatedBody.resume.coverUrl).toBeNull();
    expect(updatedBody.resume.references).toEqual([
      expect.objectContaining({ name: 'Sophea Lim', position: null, phone: null, email: null }),
    ]);
    expect(await app.db.resumeReference.count({ where: { resumeId } })).toBe(1);

    const tooManyProvinces = await app.inject({
      method: 'PATCH',
      url: `/v1/resumes/${resumeId}`,
      headers: authHeader(seeker.accessToken),
      payload: { provinces: Array.from({ length: 26 }, (_, index) => `Province ${index}`) },
    });
    expect(tooManyProvinces.statusCode).toBe(400);
  });
});
