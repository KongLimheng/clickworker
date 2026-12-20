/**
 * Display and legacy-snapshot helpers for the jobs slice. Keeps API enum values,
 * salary objects and ISO dates out of the JSX components and maps them to the
 * labels the existing screens use.
 */
import type {
  ApplicationDto,
  ApplicationStage,
  CompanyDto,
  JobDto,
  JobType,
  SalaryDto,
} from '@repo/contracts';

/** Human label for each API job type enum value. */
export const JOB_TYPE_LABELS: Record<JobType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  FREELANCE: 'Freelance',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};

/** Job type choices shown in the filter and post-job forms. */
export const JOB_TYPE_OPTIONS: Array<{ value: JobType; label: string }> = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'FREELANCE', label: 'Freelance' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
];

/** Legacy labels accepted by Hero/Jobs filters and mapped to API enums. */
export const LEGACY_JOB_TYPE_MAP: Record<string, JobType> = {
  'Full-time': 'FULL_TIME',
  'Part-time': 'PART_TIME',
  Freelance: 'FREELANCE',
  'Freelance / Project': 'FREELANCE',
  Contract: 'CONTRACT',
  Internship: 'INTERNSHIP',
};

/** Converts an API job type into the short label shown in cards and modals. */
export function jobTypeLabel(type: JobType): string {
  return JOB_TYPE_LABELS[type];
}

/** Converts a legacy/UI job type label to the API enum, or undefined for ALL. */
export function jobTypeFromLabel(label: string): JobType | undefined {
  return LEGACY_JOB_TYPE_MAP[label];
}

/** Formats an API salary object for cards and detail views. */
export function salaryText(salary: SalaryDto): string {
  if (salary.text.trim()) return salary.text;
  if (salary.negotiable) return 'Negotiable';
  if (salary.min != null && salary.max != null) {
    return `$${salary.min.toLocaleString('en-US')} – $${salary.max.toLocaleString('en-US')}`;
  }
  if (salary.min != null) return `From $${salary.min.toLocaleString('en-US')}`;
  if (salary.max != null) return `Up to $${salary.max.toLocaleString('en-US')}`;
  return 'Negotiable';
}

/** Formats an ISO publication date as the relative label used on job cards. */
export function postedLabel(iso: string | null): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const days = Math.floor((Date.now() - time) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  return '1 month ago';
}

/** Builds up to two uppercase initials for a company without a logo image. */
export function companyInitials(name: string): string {
  return String(name)
    .replace(/\(.*?\)|Co\.,?|Ltd\.?|&/gi, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();
}

/** Maps API application stages to the labels the legacy portal renders. */
export const APPLICATION_STAGE_LABELS: Record<ApplicationStage, string> = {
  APPLIED: 'Applied',
  SKILL_SCREENED: 'Skill Screened',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  HIRED: 'Hired',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

/** Formats an application timestamp as a short relative date for the portal. */
export function appliedDateLabel(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const days = Math.floor((Date.now() - time) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day ago';
  return `${days} days ago`;
}

/** Legacy job shape consumed by not-yet-migrated dashboard/portal screens. */
export interface LegacyJobSnapshot {
  id: string;
  title: string;
  khmerTitle: string;
  company: string;
  companyLogoUrl: string;
  logo: string;
  coverUrl: string;
  category: string;
  type: string;
  salary: string;
  location: string;
  posts: string;
  schedule: string;
  description: string;
  benefits: string[];
  employerId: string;
  published: boolean;
  postedAt: number;
  expiresAt: number | null;
}

/** Legacy application shape consumed by the candidate portal/dashboard. */
export interface LegacyApplicationSnapshot {
  id: string;
  jobTitle: string;
  company: string;
  appliedDate: string;
  stage: string;
  matchScore: number;
}

/** Converts an API job DTO to the shape legacy dashboard/portal scripts read. */
export function mapJobToLegacy(job: JobDto): LegacyJobSnapshot {
  const postedAt = Date.parse(job.publishedAt ?? job.createdAt);
  const expiresAt = job.expiresAt ? Date.parse(job.expiresAt) : null;
  return {
    id: job.id,
    title: job.title,
    khmerTitle: job.khmerTitle ?? '',
    company: job.companyName,
    companyLogoUrl: job.companyLogoUrl ?? '',
    logo: job.companyLogoUrl ?? '',
    coverUrl: job.coverUrl ?? '',
    category: job.category,
    type: jobTypeLabel(job.type),
    salary: salaryText(job.salary),
    location: job.location,
    posts: `${job.posts} Post${job.posts === 1 ? '' : 's'}`,
    schedule: job.schedule ?? '',
    description: job.description,
    benefits: job.benefits,
    employerId: job.employerId,
    published: job.status === 'PUBLISHED',
    postedAt: Number.isNaN(postedAt) ? Date.now() : postedAt,
    expiresAt: expiresAt != null && !Number.isNaN(expiresAt) ? expiresAt : null,
  };
}

/** Converts an API application DTO to the shape the legacy portal reads. */
export function mapApplicationToLegacy(app: ApplicationDto): LegacyApplicationSnapshot {
  return {
    id: app.id,
    jobTitle: app.job.title,
    company: app.job.companyName,
    appliedDate: appliedDateLabel(app.appliedAt),
    stage: APPLICATION_STAGE_LABELS[app.stage],
    matchScore: app.matchScore ?? 0,
  };
}

const STOP_WORDS = new Set([
  'khmer',
  'english',
  'chinese',
  'and',
  'the',
  'with',
  'for',
  'senior',
  'junior',
  'assistant',
]);

/** Extracts meaningful lowercase title words for similar-job scoring. */
function titleWords(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(/[^a-z]+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

/** Scores how similar two jobs are using the legacy category/title rules. */
function similarityScore(a: JobDto, b: JobDto): number {
  let score = 0;
  if (a.category === b.category) score += 5;
  const words = new Set(titleWords(a.title));
  titleWords(b.title).forEach((word) => {
    if (words.has(word)) score += 3;
  });
  if (a.type === b.type) score += 1;
  if (a.location === b.location) score += 1;
  if (a.companyName === b.companyName) score += 1;
  return score;
}

/** Returns the opened job first followed by scored live jobs from the API list. */
export function rankSimilarJobs(base: JobDto, candidates: JobDto[]): JobDto[] {
  const similar = candidates
    .filter((candidate) => candidate.id !== base.id)
    .map((candidate) => ({ candidate, score: similarityScore(base, candidate) }))
    .filter((entry) => entry.score >= 3)
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.candidate);
  return [base, ...similar];
}

/** Builds a CompanyDto fallback from a job when the company directory is unavailable. */
export function companyFromJob(job: JobDto, openJobs: number): CompanyDto {
  return {
    id: job.employerId,
    name: job.companyName,
    slug: null,
    logoUrl: job.companyLogoUrl,
    sector: job.category,
    size: null,
    address: job.location,
    website: null,
    description: null,
    contactName: null,
    contactTitle: null,
    openJobs,
    createdAt: job.createdAt,
  };
}
