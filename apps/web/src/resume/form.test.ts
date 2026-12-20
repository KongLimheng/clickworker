import { describe, expect, it } from 'vitest';

import { resumeDto } from '../test/fixtures';
import {
  buildResumeApiPayload,
  mapResumeDtoToLegacy,
  normalizeLinkedIn,
  parseLegacySalary,
  parseYearsExperience,
  ResumeFormError,
  splitLanguages,
  splitList,
  workTypeToApi,
  workTypeToLegacy,
} from './form';
import type { LegacyResumeFormData } from './types';

function legacy(overrides: Partial<LegacyResumeFormData> = {}): LegacyResumeFormData {
  return {
    applicantName: 'Sokha Chan',
    headline: 'Senior Civil Engineer',
    category: 'Engineering & CAD',
    workType: 'Full-time',
    salary: '$450 – $600 / month',
    location: 'Phnom Penh',
    provinces: ['Phnom Penh', 'Phnom Penh', 'Kandal'],
    coverUrl: 'https://cdn.example/cover.jpg',
    years: '3',
    skills: 'AutoCAD, Civil 3D',
    languages: 'Khmer (Native) | English (Professional)',
    summary: 'Civil engineer with site experience.',
    background: 'B.Eng Civil Engineering',
    highlights: 'Reduced rework\n\nImproved site safety',
    tools: 'AutoCAD, Excel',
    phone: '+855 12 345 678',
    email: 'Sokha@Example.com',
    telegram: '@sokha',
    linkedin: 'linkedin.com/in/sokha',
    availability: 'Available immediately',
    experience: [
      {
        title: 'Site Engineer',
        company: 'Veta Construction',
        period: '2022 – 2024',
        location: 'Phnom Penh',
        duties: 'Review drawings\nCheck site work',
        wins: 'Cut rework by 20%',
      },
    ],
    education: [{ degree: 'B.Eng Civil Engineering', institution: 'ITC', year: '2020' }],
    certs: [{ program: 'AutoCAD Professional', issuer: 'CAD Center', year: '2021' }],
    references: [
      {
        name: 'Sophea Lim',
        position: 'HR Manager',
        phone: '+855 12 000 000',
        email: 'REF@Example.com',
      },
    ],
    cvTemplate: 'navy',
    ...overrides,
  };
}

describe('resume form mapping', () => {
  it('maps legacy form values into the API payload', () => {
    const payload = buildResumeApiPayload(legacy());
    expect(payload).toMatchObject({
      applicantName: 'Sokha Chan',
      headline: 'Senior Civil Engineer',
      category: 'Engineering & CAD',
      workType: 'FULL_TIME',
      salaryMin: 450,
      salaryMax: 600,
      salaryPeriod: 'MONTH',
      salaryNegotiable: false,
      location: 'Phnom Penh',
      provinces: ['Phnom Penh', 'Kandal'],
      coverUrl: 'https://cdn.example/cover.jpg',
      yearsExperience: 3,
      skills: ['AutoCAD', 'Civil 3D'],
      languages: ['Khmer (Native)', 'English (Professional)'],
      highlights: ['Reduced rework', 'Improved site safety'],
      phone: '+855 12 345 678',
      email: 'sokha@example.com',
      linkedin: 'https://linkedin.com/in/sokha',
      availability: 'Available immediately',
      references: [
        {
          name: 'Sophea Lim',
          position: 'HR Manager',
          phone: '+855 12 000 000',
          email: 'ref@example.com',
        },
      ],
    });
    expect(payload.experiences).toEqual([
      {
        title: 'Site Engineer',
        company: 'Veta Construction',
        period: '2022 – 2024',
        location: 'Phnom Penh',
        duties: ['Review drawings', 'Check site work'],
        wins: ['Cut rework by 20%'],
      },
    ]);
    expect(payload.education).toEqual([
      { degree: 'B.Eng Civil Engineering', institution: 'ITC', year: '2020' },
    ]);
    expect(payload.certifications).toEqual([
      { program: 'AutoCAD Professional', issuer: 'CAD Center', year: '2021' },
    ]);
  });

  it('parses free-text salary strings into API salary fields', () => {
    expect(parseLegacySalary('$8 – $12 / hour')).toEqual({
      salaryMin: 8,
      salaryMax: 12,
      salaryPeriod: 'HOUR',
      salaryNegotiable: false,
    });
    expect(parseLegacySalary('$400')).toEqual({
      salaryMin: 400,
      salaryMax: null,
      salaryPeriod: 'MONTH',
      salaryNegotiable: false,
    });
    expect(parseLegacySalary('Negotiable')).toEqual({
      salaryMin: null,
      salaryMax: null,
      salaryPeriod: 'MONTH',
      salaryNegotiable: true,
    });
    expect(parseLegacySalary('$1,200 - $1,800 per year')).toMatchObject({
      salaryMin: 1200,
      salaryMax: 1800,
      salaryPeriod: 'YEAR',
    });
  });

  it('converts work types, years and list inputs', () => {
    expect(workTypeToApi('Part-time')).toBe('PART_TIME');
    expect(workTypeToApi('Freelance')).toBe('FREELANCE');
    expect(workTypeToApi('')).toBe('FULL_TIME');
    expect(workTypeToLegacy('PART_TIME')).toBe('Part-time');
    expect(workTypeToLegacy('FULL_TIME')).toBe('Full-time');
    expect(parseYearsExperience('5+')).toBe(5);
    expect(parseYearsExperience(99)).toBe(60);
    expect(parseYearsExperience('')).toBe(0);
    expect(splitList('AutoCAD, Excel;Revit')).toEqual(['AutoCAD', 'Excel', 'Revit']);
    expect(splitLanguages('Khmer (Native) | English / Chinese')).toEqual([
      'Khmer (Native)',
      'English',
      'Chinese',
    ]);
    expect(normalizeLinkedIn('https://linkedin.com/in/sokha')).toBe('https://linkedin.com/in/sokha');
    expect(normalizeLinkedIn('')).toBeNull();
  });

  it('throws clear validation errors for invalid builder values', () => {
    expect(() => buildResumeApiPayload(legacy({ applicantName: 'A' }))).toThrow(ResumeFormError);
    expect(() => buildResumeApiPayload(legacy({ headline: 'Hi' }))).toThrow(/title/i);
    expect(() => buildResumeApiPayload(legacy({ phone: '+855 12' }))).toThrow(/Cambodian phone/);
    expect(() => buildResumeApiPayload(legacy({ email: 'bad' }))).toThrow(/email/i);
    expect(() => buildResumeApiPayload(legacy({ linkedin: 'not a url' }))).toThrow(/LinkedIn/);
    expect(() => buildResumeApiPayload(legacy({ experience: [{ title: 'Only title' }] }))).toThrow(
      /experience row/i,
    );
    expect(() => buildResumeApiPayload(legacy({ education: [{ degree: 'Only degree' }] }))).toThrow(
      /education row/i,
    );
    expect(() => buildResumeApiPayload(legacy({ certs: [{ program: 'Only program' }] }))).toThrow(
      /certification row/i,
    );
    expect(() => buildResumeApiPayload(legacy({ references: [{ name: '', position: 'Boss' }] }))).toThrow(
      /Reference 1/,
    );
  });

  it('maps an API ResumeDto back into legacy resume fields', () => {
    const dto = resumeDto({
      id: '11111111-1111-4111-8111-111111111111',
      provinces: ['Battambang', 'Siem Reap'],
      coverUrl: 'https://cdn.example/cover.jpg',
      contact: {
        phone: '+855 12 345 678',
        email: 'sokha@example.com',
        telegram: '@sokha',
        linkedin: 'https://linkedin.com/in/sokha',
      },
      references: [
        {
          id: 'ref-1',
          name: 'Sophea Lim',
          position: 'HR Manager',
          phone: '+855 12 000 000',
          email: 'ref@example.com',
        },
      ],
      attachments: [
        {
          id: 'file-1',
          name: 'Sokha_Chan_CV.pdf',
          mimeType: 'application/pdf',
          size: 1234,
          kind: 'CV',
          url: 'http://api.test/v1/files/file-1',
        },
      ],
      approval: 'PENDING',
      published: false,
    });
    const mapped = mapResumeDtoToLegacy(dto, {
      photo: 'data:image/jpeg;base64,local',
      cvTemplate: 'banner',
    });

    expect(mapped.id).toBe(dto.id);
    expect(mapped.provinces).toEqual(['Battambang', 'Siem Reap']);
    expect(mapped.coverUrl).toBe('https://cdn.example/cover.jpg');
    expect(mapped.references?.[0]).toMatchObject({
      name: 'Sophea Lim',
      position: 'HR Manager',
      email: 'ref@example.com',
    });
    expect(mapped.attachments).toEqual([
      {
        id: 'file-1',
        name: 'Sokha_Chan_CV.pdf',
        type: 'application/pdf',
        size: 1234,
        kind: 'CV',
        serverFile: true,
        url: 'http://api.test/v1/files/file-1',
      },
    ]);
    expect(mapped.approval).toBe('pending');
    expect(mapped.published).toBe(false);
    expect(mapped.photo).toBe('data:image/jpeg;base64,local');
    expect(mapped.cvTemplate).toBe('banner');
    expect(mapped.workType).toBe('Full-time');
    expect(mapped.salary).toBe('$800 – $1,200');
    expect(mapped.years).toBe('5');
    expect(mapped.skills).toBe('Brand strategy, SEO / SEM');
    expect(mapped.languages).toBe('Khmer | English');
  });
});
