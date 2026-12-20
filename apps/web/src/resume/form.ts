/** Pure mapping/validation helpers between the legacy resume form and the API payload. */
import type { ResumeDto, WorkType } from '@repo/contracts';
import type { z } from 'zod';
import type { CreateResumeRequestSchema } from '@repo/contracts';

import { normalizeProvinces } from './provinces';
import { normalizeReferenceRows, referencesToFormRows, validateReferences } from './references';
import { validateCambodianPhone } from './phone';
import type {
  LegacyResumeCertification,
  LegacyResumeEducation,
  LegacyResumeExperience,
  LegacyResumeFormData,
  LegacyResumeReference,
} from './types';

/** Input accepted by api.resumes.create/update. */
export type ResumeApiPayload = Omit<z.input<typeof CreateResumeRequestSchema>, 'submit'>;

/** A user-facing validation problem in the resume builder. */
export class ResumeFormError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResumeFormError';
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_SALARY = 1_000_000;

function text(value: unknown): string {
  return String(value ?? '').trim();
}

export function splitLines(value: string | readonly string[] | null | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  return String(value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Splits a comma/semicolon list (skills, provinces, etc.) into trimmed values. */
export function splitList(value: string | readonly string[] | null | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  return String(value ?? '')
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Splits the languages textarea (comma, semicolon, pipe or slash separated). */
export function splitLanguages(value: string | readonly string[] | null | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  return String(value ?? '')
    .split(/[,;|/\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Converts the legacy description labels to API WorkType values. */
export function workTypeToApi(value: string | null | undefined): WorkType {
  const normalized = text(value)
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (normalized === 'parttime') return 'PART_TIME';
  if (normalized === 'freelance') return 'FREELANCE';
  if (normalized === 'remote') return 'REMOTE';
  if (normalized === 'contract') return 'CONTRACT';
  return 'FULL_TIME';
}

/** Converts API WorkType values back to the legacy form labels. */
export function workTypeToLegacy(value: WorkType | null | undefined): string {
  switch (value) {
    case 'PART_TIME':
      return 'Part-time';
    case 'FREELANCE':
      return 'Freelance';
    case 'REMOTE':
      return 'Remote';
    case 'CONTRACT':
      return 'Contract';
    default:
      return 'Full-time';
  }
}

export interface ParsedSalary {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: 'MONTH' | 'HOUR' | 'YEAR';
  salaryNegotiable: boolean;
}

/** Parses the legacy free-text salary into the API's structured salary fields. */
export function parseLegacySalary(value: string | null | undefined): ParsedSalary {
  const raw = text(value);
  const period: ParsedSalary['salaryPeriod'] = /(?:per\s*hour|\/\s*hour|\bhourly\b|\bhr\b)/i.test(raw)
    ? 'HOUR'
    : /(?:per\s*year|\/\s*year|\bannual(?:ly)?\b|\byearly\b|\byr\b)/i.test(raw)
      ? 'YEAR'
      : 'MONTH';
  const numbers = [...raw.replace(/,/g, '').matchAll(/\d+(?:\.\d+)?/g)]
    .map((match) => Math.min(MAX_SALARY, Math.max(0, Math.round(Number(match[0])))))
    .filter((amount) => Number.isFinite(amount));
  if (numbers.length === 0) {
    return { salaryMin: null, salaryMax: null, salaryPeriod: period, salaryNegotiable: true };
  }
  if (numbers.length === 1) {
    return { salaryMin: numbers[0] ?? null, salaryMax: null, salaryPeriod: period, salaryNegotiable: false };
  }
  const [min, max] = [numbers[0] ?? 0, numbers[1] ?? numbers[0] ?? 0];
  return {
    salaryMin: Math.min(min, max),
    salaryMax: Math.max(min, max),
    salaryPeriod: period,
    salaryNegotiable: false,
  };
}

/** Adds https:// to a bare LinkedIn URL and returns null when blank. */
export function normalizeLinkedIn(value: string | null | undefined): string | null {
  const raw = text(value);
  if (!raw) return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname.includes('.')) throw new Error('invalid host');
    return parsed.toString();
  } catch {
    throw new ResumeFormError('Enter a valid LinkedIn URL (for example linkedin.com/in/name).');
  }
}

/** Parses years of experience from the legacy text/number field. */
export function parseYearsExperience(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.min(60, Math.max(0, Math.round(value)));
  }
  const match = String(value ?? '').match(/\d+/);
  if (!match) return 0;
  return Math.min(60, Math.max(0, Number(match[0]) || 0));
}

function mapExperience(
  rows: readonly LegacyResumeExperience[] | null | undefined,
): ResumeApiPayload['experiences'] {
  const mapped: NonNullable<ResumeApiPayload['experiences']> = [];
  for (const row of rows ?? []) {
    const title = text(row.title);
    const company = text(row.company);
    const period = text(row.period);
    const location = text(row.location);
    const duties = splitLines(row.duties);
    const wins = splitLines(row.wins);
    if (!title && !company && !period && !location && duties.length === 0 && wins.length === 0) continue;
    if (!title || !company) {
      throw new ResumeFormError('Each experience row needs both a job title and a company.');
    }
    mapped.push({
      title,
      company,
      period: period || null,
      location: location || null,
      duties,
      wins,
    });
  }
  return mapped;
}

function mapEducation(
  rows: readonly LegacyResumeEducation[] | null | undefined,
): ResumeApiPayload['education'] {
  const mapped: NonNullable<ResumeApiPayload['education']> = [];
  for (const row of rows ?? []) {
    const degree = text(row.degree);
    const institution = text(row.institution);
    const year = text(row.year);
    if (!degree && !institution && !year) continue;
    if (!degree || !institution) {
      throw new ResumeFormError('Each education row needs both a degree and an institution.');
    }
    mapped.push({ degree, institution, year: year || null });
  }
  return mapped;
}

function mapCertifications(
  rows: readonly LegacyResumeCertification[] | null | undefined,
): ResumeApiPayload['certifications'] {
  const mapped: NonNullable<ResumeApiPayload['certifications']> = [];
  for (const row of rows ?? []) {
    const program = text(row.program);
    const issuer = text(row.issuer);
    const year = text(row.year);
    if (!program && !issuer && !year) continue;
    if (!program || !issuer) {
      throw new ResumeFormError('Each certification row needs both a program and an issuer.');
    }
    mapped.push({ program, issuer, year: year || null });
  }
  return mapped;
}

function mapReferences(
  rows: readonly LegacyResumeReference[] | null | undefined,
): ResumeApiPayload['references'] {
  const formRows = referencesToFormRows(rows);
  const validation = validateReferences(formRows);
  if (validation) {
    throw new ResumeFormError(`Reference ${validation.index + 1}: ${validation.message}`);
  }
  return normalizeReferenceRows(formRows);
}

/**
 * Converts the legacy resume form values into a payload accepted by both
 * api.resumes.create and api.resumes.update. Throws ResumeFormError with a
 * plain-language message when a required field is missing or invalid.
 */
export function buildResumeApiPayload(data: LegacyResumeFormData): ResumeApiPayload {
  const applicantName = text(data.applicantName);
  const headline = text(data.headline);
  const category = text(data.category);
  const location = text(data.location);
  const summary = text(data.summary);
  if (!applicantName || applicantName.length < 2) {
    throw new ResumeFormError('Enter the applicant name (at least 2 characters).');
  }
  if (headline.length < 3) throw new ResumeFormError('Enter a resume title of at least 3 characters.');
  if (category.length < 2) throw new ResumeFormError('Choose a sector for the resume.');
  if (location.length < 2) throw new ResumeFormError('Enter a location for the resume.');

  const phoneRaw = text(data.phone);
  if (phoneRaw) {
    const phone = validateCambodianPhone(phoneRaw);
    if (!phone.valid) throw new ResumeFormError(phone.error ?? 'Enter a valid phone number.');
  }
  const emailRaw = text(data.email).toLowerCase();
  if (emailRaw && !EMAIL_RE.test(emailRaw)) throw new ResumeFormError('Enter a valid email address.');

  const salary = parseLegacySalary(data.salary);
  return {
    applicantName,
    headline,
    category,
    workType: workTypeToApi(data.workType),
    ...salary,
    location,
    provinces: normalizeProvinces(data.provinces ?? []),
    coverUrl: text(data.coverUrl) || null,
    yearsExperience: parseYearsExperience(data.years),
    skills: splitList(data.skills),
    languages: splitLanguages(data.languages),
    summary,
    background: text(data.background) || null,
    highlights: splitLines(data.highlights),
    tools: text(data.tools) || null,
    availability: text(data.availability) || null,
    phone: phoneRaw || null,
    email: emailRaw || null,
    telegram: text(data.telegram) || null,
    linkedin: normalizeLinkedIn(data.linkedin),
    experiences: mapExperience(data.experience),
    education: mapEducation(data.education),
    certifications: mapCertifications(data.certs),
    references: mapReferences(data.references),
  };
}

function approvalToLegacy(dto: ResumeDto): string {
  if (dto.approval === 'PENDING') return 'pending';
  if (dto.approval === 'APPROVED') return 'approved';
  if (dto.approval === 'REJECTED') return 'rejected';
  return dto.published ? 'approved' : 'none';
}

/**
 * Maps an API ResumeDto back into the fields the remaining legacy screens
 * read, preserving local-only extras such as the photo preview and template.
 */
export function mapResumeDtoToLegacy(
  dto: ResumeDto,
  previous: LegacyResumeFormData = {},
): LegacyResumeFormData & { id: string } {
  const contact = dto.contact;
  const attachments =
    dto.attachments?.map((file) => ({
      id: file.id,
      name: file.name,
      type: file.mimeType,
      size: file.size,
      kind: file.kind === 'CV' ? 'CV' : 'Other',
      serverFile: true,
      url: file.url,
    })) ?? (previous.attachments ? [...previous.attachments] : []);
  const references = dto.references.map((reference) => ({
    id: reference.id,
    name: reference.name,
    position: reference.position,
    phone: reference.phone,
    email: reference.email,
  }));
  return {
    id: dto.id,
    applicantName: dto.applicantName,
    headline: dto.headline,
    category: dto.category,
    workType: workTypeToLegacy(dto.workType),
    salary: dto.salary.text,
    location: dto.location,
    provinces: dto.provinces,
    coverUrl: dto.coverUrl,
    years: String(dto.yearsExperience),
    skills: dto.skills.join(', '),
    languages: dto.languages.join(' | '),
    summary: dto.summary,
    background: dto.background ?? '',
    photo: previous.photo || dto.photoUrl || '',
    highlights: dto.highlights.join('\n'),
    tools: dto.tools ?? '',
    availability: dto.availability ?? '',
    phone: contact?.phone ?? previous.phone ?? '',
    email: contact?.email ?? previous.email ?? '',
    telegram: contact?.telegram ?? previous.telegram ?? '',
    linkedin: contact?.linkedin ?? previous.linkedin ?? '',
    experience: dto.experience.map((entry) => ({
      title: entry.title,
      company: entry.company,
      period: entry.period ?? '',
      location: entry.location ?? '',
      duties: entry.duties.join('\n'),
      wins: entry.wins.join('\n'),
    })),
    education: dto.education.map((entry) => ({
      degree: entry.degree,
      institution: entry.institution,
      year: entry.year ?? '',
    })),
    certs: dto.certifications.map((entry) => ({
      program: entry.program,
      issuer: entry.issuer,
      year: entry.year ?? '',
    })),
    references,
    attachments,
    approval: approvalToLegacy(dto),
    published: dto.published,
    status: dto.status === 'HIRED' ? 'Hired' : 'Available',
    cvTemplate: previous.cvTemplate,
    createdAt: Date.parse(dto.createdAt) || previous.createdAt || Date.now(),
    updatedAt: Date.parse(dto.updatedAt) || Date.now(),
  };
}
