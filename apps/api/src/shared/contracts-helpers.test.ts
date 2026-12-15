import {
  calculateResumePrice,
  initialsOf,
  normalizePhone,
  resumeCompleteness,
  slugify,
} from '@repo/contracts';
import { describe, expect, it } from 'vitest';

describe('shared contract helpers', () => {
  it('prices resumes starting at the $1 base and rounds to $0.50', () => {
    const minimal = calculateResumePrice({ category: 'Unknown sector' });
    expect(minimal.parts[0]).toEqual({ label: 'Base price', amount: 1 });
    expect(minimal.total).toBe(2);
    expect(minimal.total * 2).toBe(Math.round(minimal.total * 2));
  });

  it('clamps resume prices to the $1–$25 range', () => {
    const maxed = calculateResumePrice({
      headline: 'Chief Executive Officer',
      category: 'Information Technology & Software',
      yearsExperience: 30,
      skills: Array.from({ length: 30 }, (_, index) => `Skill ${index + 1}`),
      languages: ['Khmer', 'English', 'Chinese', 'French', 'Thai'],
    });
    expect(maxed.total).toBe(25);
    expect(maxed.total).toBeLessThanOrEqual(25);

    const tiny = calculateResumePrice({
      headline: '',
      category: '',
      yearsExperience: 0,
      skills: [],
      languages: [],
    });
    expect(tiny.total).toBeGreaterThanOrEqual(1);
  });

  it('applies role and sector weights consistently', () => {
    const senior = calculateResumePrice({
      headline: 'Senior Engineer',
      category: 'Engineering & CAD',
      yearsExperience: 5,
      skills: ['AutoCAD', 'SolidWorks'],
      languages: ['Khmer', 'English'],
    });
    const entry = calculateResumePrice({
      headline: 'Cashier',
      category: 'Retail, FMCG & Supermarket',
      yearsExperience: 1,
      skills: ['POS'],
      languages: ['Khmer'],
    });
    expect(senior.total).toBeGreaterThan(entry.total);
  });

  it('computes resume completeness and missing fields', () => {
    const result = resumeCompleteness({
      name: 'Sokha Chan',
      headline: 'Frontend Engineer',
      skills: ['React'],
      email: 'sokha@example.com',
      attachmentKinds: ['CV'],
    });
    expect(result.total).toBe(22);
    expect(result.filled).toBe(5);
    expect(result.missing).toContain('Photo');
    expect(result.missing).not.toContain('CV file');
    expect(result.pct).toBe(Math.round((5 / 22) * 100));
  });

  it('normalizes phones and builds display initials and slugs', () => {
    expect(normalizePhone('+855 12 345 678')).toBe('12345678');
    expect(initialsOf('Sokha Chan')).toBe('SC');
    expect(slugify('Acme Co., Ltd.')).toBe('acme-co-ltd');
  });
});
