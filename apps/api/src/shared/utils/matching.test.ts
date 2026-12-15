import { describe, expect, it } from 'vitest';

import { matchScore, type MatchJob, type MatchResume } from './matching.js';

const job: MatchJob = {
  category: 'Information Technology & Software',
  location: 'Phnom Penh',
  description: 'Build and maintain React applications with TypeScript',
  requirements: ['React', 'TypeScript', 'Node.js'],
  title: 'Frontend Engineer',
};

const resume: MatchResume = {
  category: 'Information Technology & Software',
  location: 'Phnom Penh',
  yearsExperience: 4,
  skills: ['React', 'TypeScript', 'Figma'],
  headline: 'Frontend Engineer',
};

describe('matchScore', () => {
  it('returns a deterministic score clamped between 35 and 99', () => {
    const first = matchScore(resume, job);
    const second = matchScore(resume, job);
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(35);
    expect(first).toBeLessThanOrEqual(99);
  });

  it('rewards a matching sector, location and overlapping skills', () => {
    const strong = matchScore(resume, job);
    const weak = matchScore(
      {
        ...resume,
        category: 'Agriculture & Agro-Industry',
        location: 'Siem Reap',
        yearsExperience: 0,
        skills: ['Farming'],
      },
      job,
    );
    expect(strong).toBeGreaterThan(weak);
  });

  it('matches multi-word skills when all words appear in the job text', () => {
    const plainSkill = matchScore({ ...resume, skills: ['React'] }, job);
    const multiWordSkill = matchScore({ ...resume, skills: ['React TypeScript'] }, job);
    expect(multiWordSkill).toBeGreaterThanOrEqual(plainSkill);
  });
});
