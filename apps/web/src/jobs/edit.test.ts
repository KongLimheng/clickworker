import { describe, expect, it } from 'vitest';

import {
  isApiBackedJob,
  JobEditError,
  legacyJobToUpdatePayload,
  legacyJobTypeToApi,
  parseLegacyJobSalary,
  type JobStoreSnapshot,
} from './edit';

const JOB_ID = '11111111-1111-4111-8111-111111111111';

describe('legacy dashboard job edit helpers', () => {
  it('detects API-backed job IDs from the jobs store cache', () => {
    const state: JobStoreSnapshot = {
      jobs: [{ id: JOB_ID }],
      legacyJobs: [{ id: 'seed-job-draft' }],
      modal: { job: null, nav: [{ id: 'seed-modal-nav' }] },
      split: { base: { id: 'seed-split-base' }, jobs: [{ id: 'seed-split-job' }] },
      company: { jobs: [{ id: 'seed-company-job' }] },
    };
    expect(isApiBackedJob(JOB_ID, state)).toBe(true);
    expect(isApiBackedJob('seed-job-draft', state)).toBe(true);
    expect(isApiBackedJob('seed-modal-nav', state)).toBe(true);
    expect(isApiBackedJob('seed-split-base', state)).toBe(true);
    expect(isApiBackedJob('seed-split-job', state)).toBe(true);
    expect(isApiBackedJob('seed-company-job', state)).toBe(true);
    expect(isApiBackedJob('demo-job-1', state)).toBe(false);
    expect(isApiBackedJob('seed-job-draft', { jobs: [], legacyJobs: [] })).toBe(false);
    expect(isApiBackedJob('seed-job-draft', null)).toBe(false);
    expect(isApiBackedJob(null, state)).toBe(false);
  });

  it('detects jobs opened in the modal from the store cache', () => {
    expect(isApiBackedJob('seed-modal-job', { modal: { job: { id: 'seed-modal-job' }, nav: [] } })).toBe(
      true,
    );
  });

  it('maps legacy job type labels to API enums', () => {
    expect(legacyJobTypeToApi('Full-time')).toBe('FULL_TIME');
    expect(legacyJobTypeToApi('Part-time')).toBe('PART_TIME');
    expect(legacyJobTypeToApi('Freelance')).toBe('FREELANCE');
    expect(legacyJobTypeToApi('Freelance / Project')).toBe('FREELANCE');
    expect(legacyJobTypeToApi('Contract')).toBe('CONTRACT');
    expect(legacyJobTypeToApi('internship')).toBe('INTERNSHIP');
    expect(legacyJobTypeToApi('Unknown')).toBeUndefined();
    expect(legacyJobTypeToApi('')).toBeUndefined();
  });

  it('parses legacy salary text into API salary fields', () => {
    expect(parseLegacyJobSalary('$800 – $1,200')).toEqual({
      salaryMin: 800,
      salaryMax: 1200,
      salaryPeriod: 'MONTH',
      salaryNegotiable: false,
    });
    expect(parseLegacyJobSalary('$10 – $15 / hour')).toEqual({
      salaryMin: 10,
      salaryMax: 15,
      salaryPeriod: 'HOUR',
      salaryNegotiable: false,
    });
    expect(parseLegacyJobSalary('From $500')).toMatchObject({
      salaryMin: 500,
      salaryMax: null,
      salaryNegotiable: false,
    });
    expect(parseLegacyJobSalary('Negotiable')).toEqual({
      salaryMin: null,
      salaryMax: null,
      salaryPeriod: 'MONTH',
      salaryNegotiable: true,
    });
  });

  it('maps edit fields to the PATCH /jobs payload and ignores company', () => {
    const payload = legacyJobToUpdatePayload({
      title: ' Senior Civil Engineer ',
      company: 'Server-owned Co.',
      category: 'Engineering & CAD',
      type: 'Contract',
      salary: '$900 – $1,300 / month',
      location: 'Siem Reap',
      description: 'Lead structural design and site supervision across Cambodia.',
    });
    expect(payload).toEqual({
      title: 'Senior Civil Engineer',
      category: 'Engineering & CAD',
      type: 'CONTRACT',
      salaryMin: 900,
      salaryMax: 1300,
      salaryPeriod: 'MONTH',
      salaryNegotiable: false,
      location: 'Siem Reap',
      description: 'Lead structural design and site supervision across Cambodia.',
    });
    expect('company' in payload).toBe(false);
  });

  it('rejects invalid titles and unknown job types', () => {
    expect(() => legacyJobToUpdatePayload({ title: 'Hi' })).toThrow(JobEditError);
    expect(() => legacyJobToUpdatePayload({ title: 'Senior Civil Engineer', type: 'Nope' })).toThrow(
      'Choose a valid job type.',
    );
  });
});
