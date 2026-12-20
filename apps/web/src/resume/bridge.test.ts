import type { UploadDto } from '@repo/contracts';
import { describe, expect, it, vi } from 'vitest';

import { resumeDto } from '../test/fixtures';
import { createResumeBridge, type ResumeApiClient } from './bridge';
import type { LegacyResumeFormData } from './types';

const RESUME_ID = '11111111-1111-4111-8111-111111111111';
const LOCAL_ID = 'R-1712345678';

const uploadedFile: UploadDto = {
  id: 'file-1',
  name: 'Sokha_Chan_CV.pdf',
  mimeType: 'application/pdf',
  size: 2048,
  visibility: 'PRIVATE',
  kind: 'CV',
  url: 'http://api.test/v1/files/file-1',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function legacy(overrides: Partial<LegacyResumeFormData> = {}): LegacyResumeFormData {
  return {
    applicantName: 'Sokha Chan',
    headline: 'Senior Civil Engineer',
    category: 'Engineering & CAD',
    workType: 'Full-time',
    salary: '$450 – $600',
    location: 'Phnom Penh',
    provinces: ['Phnom Penh', 'Kandal'],
    coverUrl: 'https://cdn.example/cover.jpg',
    years: '3',
    skills: 'AutoCAD, Civil 3D',
    languages: 'Khmer, English',
    summary: 'Civil engineer with site experience.',
    phone: '+855 12 345 678',
    email: 'sokha@example.com',
    references: [{ name: 'Sophea Lim', position: 'HR Manager', phone: null, email: null }],
    ...overrides,
  };
}

function fakeClient() {
  const dto = resumeDto({
    id: RESUME_ID,
    provinces: ['Phnom Penh', 'Kandal'],
    coverUrl: 'https://cdn.example/cover.jpg',
    references: [
      {
        id: 'ref-1',
        name: 'Sophea Lim',
        position: 'HR Manager',
        phone: null,
        email: null,
      },
    ],
    contact: {
      phone: '+855 12 345 678',
      email: 'sokha@example.com',
      telegram: null,
      linkedin: null,
    },
    approval: 'APPROVED',
    published: true,
  });
  const create = vi.fn(async (_payload: unknown) => ({
    resume: dto,
    completeness: { pct: 45, filled: 10, total: 22, missing: [] },
  }));
  const update = vi.fn(async (_id: string, _payload: unknown) => ({ resume: dto }));
  const get = vi.fn(async (_id: string) => ({ resume: dto }));
  const submit = vi.fn(async (_id: string) => ({
    resume: { ...dto, approval: 'PENDING' as const, published: false },
    completeness: { pct: 50, filled: 11, total: 22, missing: [] },
  }));
  const linkFile = vi.fn(async (_id: string, _payload: unknown) => ({ file: uploadedFile }));
  const unlinkFile = vi.fn(async (_id: string, _fileId: string) => undefined);
  const upload = vi.fn<ResumeApiClient['upload']>(async () => uploadedFile);
  const client: ResumeApiClient = {
    resumes: { create, update, get, submit, linkFile, unlinkFile },
    upload,
  };
  return { client, create, update, get, submit, linkFile, unlinkFile, upload };
}

describe('resume API bridge', () => {
  it('creates a resume, links pending CV files and submits it for review', async () => {
    const { client, create, update, get, submit, linkFile, upload } = fakeClient();
    const bridge = createResumeBridge(client);
    const pdf = new File(['pdf-bytes'], 'Sokha_Chan_CV.pdf', { type: 'application/pdf' });

    const result = await bridge.saveResume({
      apiId: null,
      legacy: legacy(),
      submit: true,
      role: 'seeker',
      files: [{ id: 'F-1', name: pdf.name, type: pdf.type, size: pdf.size, kind: 'CV', file: pdf }],
    });

    expect(create).toHaveBeenCalledTimes(1);
    const createPayload = create.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(createPayload).toMatchObject({
      headline: 'Senior Civil Engineer',
      provinces: ['Phnom Penh', 'Kandal'],
      coverUrl: 'https://cdn.example/cover.jpg',
      submit: false,
    });
    expect(update).not.toHaveBeenCalled();
    expect(upload).toHaveBeenCalledWith(pdf, { kind: 'CV', visibility: 'PRIVATE' });
    expect(linkFile).toHaveBeenCalledWith(RESUME_ID, {
      fileId: 'file-1',
      kind: 'CV',
      sortOrder: 0,
    });
    expect(get).toHaveBeenCalledWith(RESUME_ID);
    expect(submit).toHaveBeenCalledWith(RESUME_ID);
    expect(result.resume.id).toBe(RESUME_ID);
    expect(result.legacy.id).toBe(RESUME_ID);
    expect(result.legacy.provinces).toEqual(['Phnom Penh', 'Kandal']);
    expect(result.submitError).toBeNull();
    expect(result.uploadErrors).toEqual([]);
  });

  it('updates an API resume, removes old server files and skips submit when publishing is off', async () => {
    const { client, create, update, submit, unlinkFile } = fakeClient();
    const bridge = createResumeBridge(client);

    const result = await bridge.saveResume({
      apiId: RESUME_ID,
      legacy: legacy({ coverUrl: null }),
      submit: false,
      role: 'seeker',
      removeFileIds: ['file-old'],
    });

    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      RESUME_ID,
      expect.objectContaining({ coverUrl: null, provinces: ['Phnom Penh', 'Kandal'] }),
    );
    expect(unlinkFile).toHaveBeenCalledWith(RESUME_ID, 'file-old');
    expect(submit).not.toHaveBeenCalled();
    expect(result.resume.id).toBe(RESUME_ID);
  });

  it('keeps the saved draft when submitting for review fails', async () => {
    const { client, submit } = fakeClient();
    submit.mockRejectedValueOnce(new Error('Complete at least 30% of the resume before submitting'));
    const bridge = createResumeBridge(client);

    const result = await bridge.saveResume({
      apiId: null,
      legacy: legacy(),
      submit: true,
      role: 'seeker',
    });

    expect(result.resume.id).toBe(RESUME_ID);
    expect(result.submitError).toContain('Complete at least 30%');
  });

  it('records upload failures without losing the resume save', async () => {
    const { client, upload } = fakeClient();
    upload.mockRejectedValueOnce(new Error('File too large'));
    const bridge = createResumeBridge(client);
    const pdf = new File(['pdf-bytes'], 'CV.pdf', { type: 'application/pdf' });

    const result = await bridge.saveResume({
      apiId: null,
      legacy: legacy(),
      submit: false,
      files: [{ id: 'F-1', name: 'CV.pdf', type: pdf.type, size: pdf.size, kind: 'CV', file: pdf }],
    });

    expect(result.resume.id).toBe(RESUME_ID);
    expect(result.uploadErrors).toEqual(['CV.pdf: File too large']);
  });

  it('uploads public cover images and attaches CVs only to API-backed resumes', async () => {
    const { client, upload, linkFile } = fakeClient();
    const bridge = createResumeBridge(client);
    const image = new File(['img'], 'cover.jpg', { type: 'image/jpeg' });
    const pdf = new File(['pdf'], 'CV.pdf', { type: 'application/pdf' });

    await bridge.uploadCover(image);
    expect(upload).toHaveBeenCalledWith(image, { kind: 'IMAGE', visibility: 'PUBLIC' });

    await bridge.attachResumeFile(RESUME_ID, pdf, 'CV');
    expect(upload).toHaveBeenLastCalledWith(pdf, { kind: 'CV', visibility: 'PRIVATE' });
    expect(linkFile).toHaveBeenCalledWith(RESUME_ID, {
      fileId: 'file-1',
      kind: 'CV',
      sortOrder: 0,
    });

    await expect(bridge.attachResumeFile(LOCAL_ID, pdf)).rejects.toThrow(/Save the resume/);
    expect(bridge.isApiResumeId(RESUME_ID)).toBe(true);
    expect(bridge.isApiResumeId(LOCAL_ID)).toBe(false);
  });

  it('returns friendly validation messages from errorMessage', () => {
    const { client } = fakeClient();
    const bridge = createResumeBridge(client);
    expect(bridge.errorMessage(new Error('Network down'))).toBe('Network down');
    expect(bridge.errorMessage(null)).toContain('Could not save the resume');
  });

  it('rejects invalid legacy values before calling the API', async () => {
    const { client, create } = fakeClient();
    const bridge = createResumeBridge(client);

    await expect(
      bridge.saveResume({
        apiId: null,
        legacy: legacy({ phone: '+855 12' }),
        submit: false,
      }),
    ).rejects.toThrow(/Cambodian phone/);
    expect(create).not.toHaveBeenCalled();
  });
});
