import { describe, expect, it } from 'vitest';

import { companyDto, jobDto } from '../test/fixtures';
import { companyCardModel, pickCompanyMatch, websiteHref } from './company';

describe('job modal company card helpers', () => {
  it('matches the company row by normalized name', () => {
    const match = companyDto();
    const other = companyDto({ id: 'employer-2', name: 'Other Co.' });
    expect(pickCompanyMatch([other, match], '  angkor   build co., ltd. ')).toEqual(match);
    expect(pickCompanyMatch([other], 'Angkor Build Co., Ltd.')).toBeNull();
    expect(pickCompanyMatch([], 'Angkor Build Co., Ltd.')).toBeNull();
    expect(pickCompanyMatch([match], '')).toBeNull();
  });

  it('turns stored website values into safe links', () => {
    expect(websiteHref('angkor-build.example')).toBe('https://angkor-build.example');
    expect(websiteHref('https://angkor-build.example/about')).toBe('https://angkor-build.example/about');
    expect(websiteHref('not a website')).toBeNull();
    expect(websiteHref('')).toBeNull();
  });

  it('builds the richer card from the companies API row', () => {
    const job = jobDto({ coverUrl: 'https://cdn.example/cover.jpg' });
    const model = companyCardModel(companyDto({ logoUrl: 'https://cdn.example/company-logo.png' }), job);
    expect(model.name).toBe('Angkor Build Co., Ltd.');
    expect(model.logoUrl).toBe('https://cdn.example/company-logo.png');
    expect(model.about).toContain('Angkor Build designs');
    expect(model.aboutIsFallback).toBe(false);
    expect(model.hasCompanyDetails).toBe(true);
    expect(model.tags).toContain('Engineering & CAD');
    expect(model.tags).toContain('50-100 employees');
    expect(model.tags).toContain('Phnom Penh');
    const keys = model.facts.map((fact) => fact.key);
    expect(keys).toEqual(
      expect.arrayContaining(['sector', 'size', 'website', 'address', 'location', 'posts', 'schedule']),
    );
    expect(model.facts.find((fact) => fact.key === 'website')?.href).toBe('https://angkor-build.example');
  });

  it('falls back to job fields when company data is missing or partial', () => {
    const job = jobDto({
      companyName: 'Fallback Co.',
      companyLogoUrl: 'https://cdn.example/fallback-logo.png',
      category: 'Marketing & Sales',
      location: 'Siem Reap',
      posts: 3,
      schedule: null,
    });
    const model = companyCardModel(null, job);
    expect(model.name).toBe('Fallback Co.');
    expect(model.logoUrl).toBe('https://cdn.example/fallback-logo.png');
    expect(model.about).toContain('Fallback Co. is hiring for Marketing & Sales roles in Siem Reap.');
    expect(model.aboutIsFallback).toBe(true);
    expect(model.hasCompanyDetails).toBe(false);
    expect(model.tags).toEqual(['Marketing & Sales', 'Siem Reap']);
    expect(model.facts.map((fact) => fact.key)).toEqual(['sector', 'address', 'location', 'posts']);
  });
});
