import { describe, expect, it } from 'vitest';

import { resumeDto } from '../test/fixtures';
import {
  carouselDistance,
  categoryTone,
  nextCarouselIndex,
  resumeInitials,
  resumeWorkTypeLabel,
  selectFeaturedResumes,
  shouldShowPostJobAd,
} from './logic';

describe('home feature logic', () => {
  it('shows the Post-a-Job ad only to guests without the auth modal and once per session', () => {
    expect(shouldShowPostJobAd({ authenticated: false, authModalOpen: false, seen: false })).toBe(true);
    expect(shouldShowPostJobAd({ authenticated: true, authModalOpen: false, seen: false })).toBe(false);
    expect(shouldShowPostJobAd({ authenticated: false, authModalOpen: true, seen: false })).toBe(false);
    expect(shouldShowPostJobAd({ authenticated: false, authModalOpen: false, seen: true })).toBe(false);
  });

  it('selects up to nine published non-hired resumes ordered by latest update', () => {
    const resumes = Array.from({ length: 12 }, (_, index) =>
      resumeDto({
        id: `resume-${index + 1}`,
        status: index === 0 ? 'HIRED' : 'OPEN_TO_WORK',
        published: index !== 1,
        updatedAt: `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
      }),
    );
    const selected = selectFeaturedResumes(resumes);
    expect(selected).toHaveLength(9);
    expect(selected.some((resume) => resume.id === 'resume-1')).toBe(false);
    expect(selected.some((resume) => resume.id === 'resume-2')).toBe(false);
    expect(selected[0]?.id).toBe('resume-12');
    expect(selected[8]?.id).toBe('resume-4');
  });

  it('wraps carousel navigation and computes shortest card offsets', () => {
    expect(nextCarouselIndex(0, 3, -1)).toBe(2);
    expect(nextCarouselIndex(2, 3, 1)).toBe(0);
    expect(nextCarouselIndex(0, 0, 1)).toBe(0);
    expect(carouselDistance(0, 8, 9)).toBe(1);
    expect(carouselDistance(8, 0, 9)).toBe(-1);
    expect(carouselDistance(4, 1, 9)).toBe(3);
  });

  it('formats resume labels and deterministic card tone/initials', () => {
    expect(resumeWorkTypeLabel('REMOTE')).toBe('Remote');
    expect(resumeWorkTypeLabel('FULL_TIME')).toBe('Full-time');
    expect(categoryTone('Marketing & Sales')).toEqual(categoryTone('Marketing & Sales'));
    expect(resumeInitials('Sokha Chan')).toBe('SC');
    expect(resumeInitials('  ')).toBe('');
  });
});
