/** Helpers for the optional ResumeReference editor. */
import type { ResumeReferenceForm } from './types';

export const MAX_RESUME_REFERENCES = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PHONE_LENGTH = 32;

/** Creates a blank row with a caller-provided stable key. */
export function emptyReference(key: string): ResumeReferenceForm {
  return { key, name: '', position: '', phone: '', email: '' };
}

/** True when every field in a reference row is blank. */
export function isBlankReference(
  row: Pick<ResumeReferenceForm, 'name' | 'position' | 'phone' | 'email'>,
): boolean {
  return [row.name, row.position, row.phone, row.email].every((value) => !String(value ?? '').trim());
}

/** Backend-compatible optional phone validation for a reference. */
export function isValidReferencePhone(value: string): boolean {
  const raw = value.trim();
  if (!raw) return true;
  if (raw.length < 7 || raw.length > MAX_PHONE_LENGTH) return false;
  return raw.replace(/\D/g, '').length >= 7;
}

/** Returns an inline error for one row, or null when valid/blank. */
export function validateReferenceRow(row: ResumeReferenceForm): string | null {
  if (isBlankReference(row)) return null;
  if (!row.name.trim()) return 'Name is required for each reference.';
  const phone = row.phone.trim();
  if (phone && !isValidReferencePhone(phone)) return 'Enter a valid phone number for this reference.';
  const email = row.email.trim();
  if (email && !EMAIL_RE.test(email)) return 'Enter a valid email address for this reference.';
  return null;
}

/** Returns the first validation error with its row index, or null when all rows are valid. */
export function validateReferences(
  rows: readonly ResumeReferenceForm[],
): { index: number; message: string } | null {
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!row) continue;
    const message = validateReferenceRow(row);
    if (message) return { index, message };
  }
  return null;
}

/** Whether another row can be added (ignoring fully blank rows). */
export function canAddReference(rows: readonly ResumeReferenceForm[]): boolean {
  return rows.filter((row) => !isBlankReference(row)).length < MAX_RESUME_REFERENCES;
}

/** Trims rows and filters out blank ones, ready for the API payload. */
export function normalizeReferenceRows(rows: readonly ResumeReferenceForm[]): Array<{
  name: string;
  position: string | null;
  phone: string | null;
  email: string | null;
}> {
  return rows
    .filter((row) => !isBlankReference(row))
    .slice(0, MAX_RESUME_REFERENCES)
    .map((row) => ({
      name: row.name.trim(),
      position: row.position.trim() || null,
      phone: row.phone.trim() || null,
      email: row.email.trim().toLowerCase() || null,
    }));
}

/** Loads API/legacy reference rows into editable form rows. */
export function referencesToFormRows(
  rows:
    | readonly { name?: string; position?: string | null; phone?: string | null; email?: string | null }[]
    | null
    | undefined,
  keyPrefix = 'ref',
): ResumeReferenceForm[] {
  return (rows ?? []).slice(0, MAX_RESUME_REFERENCES).map((row, index) => ({
    key: `${keyPrefix}-${index}-${row.name ?? ''}`,
    name: String(row.name ?? ''),
    position: String(row.position ?? ''),
    phone: String(row.phone ?? ''),
    email: String(row.email ?? ''),
  }));
}
