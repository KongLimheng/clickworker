/** Pure helpers for the home-page ad popup and Featured Talents carousel. */
import type { ResumeDto, WorkType } from '@repo/contracts';

import { salaryText } from '../jobs/format';

/** sessionStorage key remembering that the guest saw the Post-a-Job popup. */
export const POSTJOB_AD_SESSION_KEY = 'cw_postjob_ad_seen';

export interface PostJobAdContext {
  authenticated: boolean;
  authModalOpen: boolean;
  seen: boolean;
}

/** Decides whether the guest-only Post-a-Job popup may appear right now. */
export function shouldShowPostJobAd(context: PostJobAdContext): boolean {
  return !context.authenticated && !context.authModalOpen && !context.seen;
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  FREELANCE: 'Freelance',
  REMOTE: 'Remote',
  CONTRACT: 'Contract',
};

/** Human-readable label for an API resume work type. */
export function resumeWorkTypeLabel(workType: WorkType): string {
  return WORK_TYPE_LABELS[workType];
}

/** Uses the same salary formatting as the jobs slice for resume cards. */
export function resumeSalaryText(resume: Pick<ResumeDto, 'salary'>): string {
  return salaryText(resume.salary);
}

/** Picks up to nine published, non-hired resumes ordered by most recently updated. */
export function selectFeaturedResumes(resumes: readonly ResumeDto[], max = 9): ResumeDto[] {
  return resumes
    .filter((resume) => resume.published && resume.status !== 'HIRED')
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, max);
}

/** Wraps the next carousel index around the list length. */
export function nextCarouselIndex(current: number, length: number, delta: number): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

/** Shortest signed distance between two carousel positions for flexing cards. */
export function carouselDistance(index: number, active: number, length: number): number {
  if (length <= 0) return 0;
  let distance = index - active;
  if (distance > length / 2) distance -= length;
  if (distance < -length / 2) distance += length;
  return distance;
}

/** Deterministic gradient colors for a talent card, matching the legacy palette. */
export function categoryTone(category: string): [string, string] {
  const tones: ReadonlyArray<[string, string]> = [
    ['#1d4ed8', '#38bdf8'],
    ['#be123c', '#fb7185'],
    ['#047857', '#34d399'],
    ['#6d28d9', '#a78bfa'],
    ['#b45309', '#fbbf24'],
    ['#0e7490', '#22d3ee'],
  ];
  const code = [...category].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const fallback = tones[0];
  if (!fallback) throw new Error('category tones must not be empty');
  return tones[code % tones.length] ?? fallback;
}

/** Picks a Font Awesome icon name based on the resume category. */
export function categoryIcon(category: string): string {
  const lowered = category.toLowerCase();
  const match = [
    ['engineer', 'fa-compass-drafting'],
    ['market', 'fa-bullhorn'],
    ['admin', 'fa-concierge-bell'],
    ['hospital', 'fa-concierge-bell'],
    ['sport', 'fa-person-running'],
    ['tech', 'fa-laptop-code'],
    ['garment', 'fa-shirt'],
    ['manufact', 'fa-industry'],
    ['financ', 'fa-coins'],
    ['educat', 'fa-graduation-cap'],
    ['health', 'fa-heart-pulse'],
    ['construct', 'fa-helmet-safety'],
  ].find(([key]) => lowered.includes(key));
  return match?.[1] ?? 'fa-briefcase';
}

/** Initials shown when a public resume has no photo URL. */
export function resumeInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}
