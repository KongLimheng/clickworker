/** Pure helpers for the extended Easy Apply form (Quick Profile, skills, CV). */
import type { ApplyRequestSchema } from '@repo/contracts';
import type { z } from 'zod';

export type ApplyPayload = z.input<typeof ApplyRequestSchema>;

export const MAX_EXPECTED_SALARY = 1_000_000;
export const MAX_APPLICATION_SKILLS = 60;
export const MAX_SKILL_LENGTH = 80;

/** Joins profile/application skills for the editable text input. */
export function formatSkills(skills: readonly string[] | null | undefined): string {
  return (skills ?? [])
    .map((skill) => String(skill ?? '').trim())
    .filter(Boolean)
    .join(', ');
}

export interface ParsedSkills {
  skills: string[];
  error: string | null;
}

/** Splits comma/semicolon/newline skills, de-duplicates them and enforces contract limits. */
export function parseSkillsInput(value: string | null | undefined): ParsedSkills {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const raw of String(value ?? '').split(/[,;\n]/)) {
    const skill = raw.trim();
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
  }
  if (skills.some((skill) => skill.length > MAX_SKILL_LENGTH)) {
    return { skills, error: `Each skill must be ${MAX_SKILL_LENGTH} characters or fewer.` };
  }
  if (skills.length > MAX_APPLICATION_SKILLS) {
    return { skills, error: `Add at most ${MAX_APPLICATION_SKILLS} skills.` };
  }
  return { skills, error: null };
}

export interface ApplyFormValues {
  resumeId: string;
  cvFileId: string | null;
  skillsInput: string;
  coverLetter: string;
  expectedSalary: string;
}

export interface BuiltApplyPayload {
  payload: ApplyPayload | null;
  error: string | null;
}

/** Validates and builds the POST /jobs/:id/apply body from the modal fields. */
export function buildApplyPayload(values: ApplyFormValues): BuiltApplyPayload {
  const resumeId = values.resumeId.trim();
  if (!resumeId) return { payload: null, error: 'Select a resume to apply with.' };

  const parsedSkills = parseSkillsInput(values.skillsInput);
  if (parsedSkills.error) return { payload: null, error: parsedSkills.error };

  let expectedSalary: number | null = null;
  if (values.expectedSalary.trim()) {
    const parsed = Number(values.expectedSalary);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_EXPECTED_SALARY) {
      return {
        payload: null,
        error: 'Expected salary must be a whole number between 0 and 1,000,000.',
      };
    }
    expectedSalary = parsed;
  }

  return {
    payload: {
      resumeId,
      cvFileId: values.cvFileId,
      skills: parsedSkills.skills,
      coverLetter: values.coverLetter.trim() || null,
      expectedSalary,
    },
    error: null,
  };
}

/** Quick Profile values prefilled from the signed-in seeker's account. */
export interface QuickProfile {
  name: string;
  email: string;
  phone: string;
}

export function quickProfileFromUser(
  user: { name?: string | null; email?: string | null; phone?: string | null } | null | undefined,
): QuickProfile {
  return {
    name: user?.name?.trim() || '',
    email: user?.email?.trim() || '',
    phone: user?.phone?.trim() || '',
  };
}
