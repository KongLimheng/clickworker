/** Pure helpers for saving the legacy dashboard job edit form through PATCH /jobs/:id. */
import type { JobType, UpdateJobRequestSchema } from '@repo/contracts';
import type { z } from 'zod';

import { LEGACY_JOB_TYPE_MAP } from './format';

export type JobUpdatePayload = z.input<typeof UpdateJobRequestSchema>;

export interface LegacyJobEditFields {
  title: string;
  company?: string;
  category?: string;
  type?: string;
  salary?: string;
  location?: string;
  description?: string;
}

/** A user-facing problem while mapping legacy edit fields. */
export class JobEditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JobEditError';
  }
}

export interface ParsedJobSalary {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: 'MONTH' | 'HOUR' | 'YEAR';
  salaryNegotiable: boolean;
}

const MAX_SALARY = 1_000_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** API-backed jobs use UUIDs; legacy/demo rows keep short local IDs. */
export function isApiBackedJobId(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/** Maps a legacy dashboard job type label to the API enum. */
export function legacyJobTypeToApi(label: string | null | undefined): JobType | undefined {
  const text = String(label ?? '').trim();
  if (!text) return undefined;
  const exact = LEGACY_JOB_TYPE_MAP[text];
  if (exact) return exact;
  const key = Object.keys(LEGACY_JOB_TYPE_MAP).find(
    (labelKey) => labelKey.toLowerCase() === text.toLowerCase(),
  );
  return key ? LEGACY_JOB_TYPE_MAP[key] : undefined;
}

/** Parses the legacy free-text salary into the API's structured salary fields. */
export function parseLegacyJobSalary(value: string | null | undefined): ParsedJobSalary {
  const raw = String(value ?? '').trim();
  const salaryPeriod: ParsedJobSalary['salaryPeriod'] = /(?:per\s*hour|\/\s*hour|\bhourly\b|\bhr\b)/i.test(
    raw,
  )
    ? 'HOUR'
    : /(?:per\s*year|\/\s*year|\bannual(?:ly)?\b|\byearly\b|\byr\b)/i.test(raw)
      ? 'YEAR'
      : 'MONTH';
  const numbers = [...raw.replace(/,/g, '').matchAll(/\d+(?:\.\d+)?/g)]
    .map((match) => Math.min(MAX_SALARY, Math.max(0, Math.round(Number(match[0])))))
    .filter((amount) => Number.isFinite(amount));
  if (numbers.length === 0) {
    return { salaryMin: null, salaryMax: null, salaryPeriod, salaryNegotiable: true };
  }
  if (numbers.length === 1) {
    return { salaryMin: numbers[0] ?? null, salaryMax: null, salaryPeriod, salaryNegotiable: false };
  }
  const first = numbers[0] ?? 0;
  const second = numbers[1] ?? first;
  return {
    salaryMin: Math.min(first, second),
    salaryMax: Math.max(first, second),
    salaryPeriod,
    salaryNegotiable: false,
  };
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

/**
 * Converts the legacy Dashboard -> My jobs edit fields into PATCH /jobs/:id
 * input. Company name is server-owned and intentionally omitted.
 */
export function legacyJobToUpdatePayload(fields: LegacyJobEditFields): JobUpdatePayload {
  const title = text(fields.title);
  if (title.length < 3) throw new JobEditError('Enter a job title of at least 3 characters.');
  const payload: JobUpdatePayload = {
    title,
    ...parseLegacyJobSalary(fields.salary),
  };
  const category = text(fields.category);
  if (category) payload.category = category;
  const typeLabel = text(fields.type);
  if (typeLabel) {
    const type = legacyJobTypeToApi(typeLabel);
    if (!type) throw new JobEditError('Choose a valid job type.');
    payload.type = type;
  }
  const location = text(fields.location);
  if (location) payload.location = location;
  if (fields.description !== undefined) payload.description = text(fields.description);
  return payload;
}
