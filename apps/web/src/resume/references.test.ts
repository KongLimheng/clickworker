import { describe, expect, it } from 'vitest';

import {
  canAddReference,
  emptyReference,
  isBlankReference,
  isValidReferencePhone,
  MAX_RESUME_REFERENCES,
  normalizeReferenceRows,
  referencesToFormRows,
  validateReferenceRow,
  validateReferences,
} from './references';
import type { ResumeReferenceForm } from './types';

function row(overrides: Partial<ResumeReferenceForm> = {}): ResumeReferenceForm {
  return { ...emptyReference('ref-1'), ...overrides };
}

describe('resume references helpers', () => {
  it('treats a row with every field blank as optional', () => {
    const blank = emptyReference('row-1');
    expect(isBlankReference(blank)).toBe(true);
    expect(validateReferenceRow(blank)).toBeNull();
    expect(normalizeReferenceRows([blank])).toEqual([]);
  });

  it('requires a name and validates optional phone and email', () => {
    expect(validateReferenceRow(row({ position: 'HR Manager' }))).toContain('Name is required');
    expect(validateReferenceRow(row({ name: 'Sophea Lim' }))).toBeNull();
    expect(validateReferenceRow(row({ name: 'Sophea Lim', phone: '123' }))).toContain('phone');
    expect(validateReferenceRow(row({ name: 'Sophea Lim', email: 'not-an-email' }))).toContain('email');
    expect(
      validateReferenceRow(
        row({ name: 'Sophea Lim', position: 'HR', phone: '+855 12 345 678', email: 'ref@example.com' }),
      ),
    ).toBeNull();
    expect(isValidReferencePhone('+855 12 345 678')).toBe(true);
    expect(isValidReferencePhone('123')).toBe(false);
  });

  it('reports the first invalid row with its index', () => {
    const rows = [row({ key: 'a', name: 'Sophea Lim' }), row({ key: 'b', email: 'bad' })];
    expect(validateReferences(rows)).toEqual({
      index: 1,
      message: 'Name is required for each reference.',
    });
  });

  it('normalizes rows for the API and caps at ten references', () => {
    const rows = referencesToFormRows(
      [
        { name: ' Sophea Lim ', position: ' HR ', phone: ' +855 12 345 678 ', email: 'REF@Example.com' },
        { name: '', position: null, phone: null, email: null },
      ],
      'load',
    );
    expect(rows).toHaveLength(2);
    expect(normalizeReferenceRows(rows)).toEqual([
      {
        name: 'Sophea Lim',
        position: 'HR',
        phone: '+855 12 345 678',
        email: 'ref@example.com',
      },
    ]);
    expect(canAddReference(rows)).toBe(true);
    const full = Array.from({ length: MAX_RESUME_REFERENCES }, (_, index) =>
      row({ key: `row-${index}`, name: `Reference ${index}` }),
    );
    expect(canAddReference(full)).toBe(false);
    expect(normalizeReferenceRows([...full, row({ key: 'extra', name: 'Extra' })])).toHaveLength(10);
  });
});
