import { RESUME_MIN_COMPLETE, SECTOR_PRICE_WEIGHT, type SalaryPeriod } from './domain.js';

export function normalizePhone(value: string | null | undefined): string {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('855')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isEmail(value: string | null | undefined): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());
}

export function initialsOf(name: string | null | undefined): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (first && last) {
    return (first.slice(0, 1) + last.slice(0, 1)).toUpperCase();
  }
  return String(name ?? 'CW')
    .slice(0, 2)
    .toUpperCase();
}

export function slugify(value: string): string {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface SalaryInput {
  min?: number | null;
  max?: number | null;
  currency?: string | null;
  period?: SalaryPeriod | null;
  negotiable?: boolean | null;
}

const PERIOD_SUFFIX: Record<SalaryPeriod, string> = {
  MONTH: '',
  HOUR: ' / hour',
  YEAR: ' / year',
};

export function formatSalary(input: SalaryInput | null | undefined): string {
  if (!input) return 'Negotiable';
  const currency = input.currency || 'USD';
  const symbol = currency === 'USD' ? '$' : `${currency} `;
  const period = PERIOD_SUFFIX[input.period || 'MONTH'];
  const fmt = (n: number) => n.toLocaleString('en-US');
  if (input.min != null && input.max != null && input.min > 0) {
    return `${symbol}${fmt(input.min)} – ${symbol}${fmt(input.max)}${period}`;
  }
  if (input.min != null && input.min > 0) {
    return `${input.negotiable ? 'From ' : ''}${symbol}${fmt(input.min)}${period}`;
  }
  return input.negotiable === false ? 'Salary not disclosed' : 'Negotiable';
}

export interface ResumePricePart {
  label: string;
  amount: number;
}

export interface ResumePriceResult {
  total: number;
  parts: ResumePricePart[];
}

export interface ResumePriceInput {
  headline?: string | null;
  category?: string | null;
  yearsExperience?: number | string | null;
  skills?: readonly string[] | string | null;
  languages?: readonly string[] | string | null;
}

function toList(value: readonly string[] | string | null | undefined): string[] {
  if (Array.isArray(value)) return value.map((x) => String(x).trim()).filter(Boolean);
  return String(value ?? '')
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/**
 * Resume unlock price. Mirrors the current frontend:
 * $1 base + role (max $8) + sector weight + experience (max $8) + skills (max $3) + languages (max $3),
 * rounded to $0.50 and clamped to $1–$25.
 */
export function calculateResumePrice(input: ResumePriceInput): ResumePriceResult {
  const headline = String(input.headline ?? '').toLowerCase();
  let role = 0;
  let roleLabel = 'Entry / support role';
  if (/\b(head|director|chief|vp|president|ceo|cfo|cto|general manager)\b/.test(headline)) {
    role = 8;
    roleLabel = 'Executive / head';
  } else if (/\b(manager|lead|senior|principal|architect|supervisor)\b/.test(headline)) {
    role = 5;
    roleLabel = 'Manager / senior';
  } else if (
    /\b(engineer|specialist|analyst|accountant|designer|developer|officer|consultant|executive|coordinator)\b/.test(
      headline,
    )
  ) {
    role = 3;
    roleLabel = 'Professional / specialist';
  }

  const category = String(input.category ?? '');
  const categoryWeight = SECTOR_PRICE_WEIGHT[category] || 1;
  const years = Number.parseFloat(String(input.yearsExperience ?? '').match(/\d+(\.\d+)?/)?.[0] ?? '0') || 0;
  const skills = toList(input.skills);
  const languages = toList(input.languages);

  const parts: ResumePricePart[] = [
    { label: 'Base price', amount: 1 },
    { label: `Role (${roleLabel}, ${category || 'General'})`, amount: role + categoryWeight },
    { label: `Experience (${years} yr${years === 1 ? '' : 's'})`, amount: Math.min(8, years * 0.55) },
    { label: `Skills (${skills.length})`, amount: Math.min(3, skills.length * 0.25) },
    { label: `Languages (${languages.length})`, amount: Math.min(3, Math.max(0, languages.length - 1)) },
  ];

  const raw = parts.reduce((sum, part) => sum + part.amount, 0);
  const total = Math.min(25, Math.max(1, Math.round(raw * 2) / 2));
  return {
    total,
    parts: parts.map((part) => ({ ...part, amount: Math.round(part.amount * 100) / 100 })),
  };
}

export interface CompletenessInput {
  photoUrl?: string | null;
  name?: string | null;
  headline?: string | null;
  category?: string | null;
  workType?: string | null;
  location?: string | null;
  salaryMin?: number | null;
  yearsExperience?: number | null;
  skills?: readonly string[] | null;
  languages?: readonly string[] | null;
  summary?: string | null;
  highlights?: readonly string[] | null;
  experience?: readonly unknown[] | null;
  education?: readonly unknown[] | null;
  certifications?: readonly unknown[] | null;
  tools?: string | null;
  phone?: string | null;
  email?: string | null;
  telegram?: string | null;
  linkedin?: string | null;
  availability?: string | null;
  attachmentKinds?: readonly string[] | null;
}

export interface CompletenessResult {
  pct: number;
  filled: number;
  total: number;
  missing: string[];
}

/** Percentage of the resume form filled, using the same checks as the web app. */
export function resumeCompleteness(input: CompletenessInput): CompletenessResult {
  const has = (value: unknown): boolean => {
    if (Array.isArray(value))
      return value.some((entry) => {
        if (entry == null) return false;
        if (typeof entry === 'object') return Object.values(entry).some((v) => String(v ?? '').trim());
        return String(entry).trim().length > 0;
      });
    return String(value ?? '').trim().length > 0;
  };

  const checks: Array<[string, boolean]> = [
    ['Photo', has(input.photoUrl)],
    ['Name', has(input.name)],
    ['Headline', has(input.headline)],
    ['Sector', has(input.category)],
    ['Work type', has(input.workType)],
    ['Location', has(input.location)],
    ['Expected salary', input.salaryMin != null && input.salaryMin > 0],
    ['Years of experience', input.yearsExperience != null && input.yearsExperience >= 0],
    ['Skills', has(input.skills)],
    ['Languages', has(input.languages)],
    ['Summary', has(input.summary)],
    ['Career highlights', has(input.highlights)],
    ['Experience', has(input.experience)],
    ['Education', has(input.education)],
    ['Certifications', has(input.certifications)],
    ['Systems & tools', has(input.tools)],
    ['Phone', has(input.phone)],
    ['Email', has(input.email)],
    ['Telegram', has(input.telegram)],
    ['LinkedIn', has(input.linkedin)],
    ['Availability', has(input.availability)],
    ['CV file', (input.attachmentKinds ?? []).includes('CV')],
  ];

  const filled = checks.filter(([, ok]) => ok).length;
  return {
    pct: Math.round((filled / checks.length) * 100),
    filled,
    total: checks.length,
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
  };
}

export function canSubmitResume(completeness: CompletenessResult): boolean {
  return completeness.pct >= RESUME_MIN_COMPLETE;
}
