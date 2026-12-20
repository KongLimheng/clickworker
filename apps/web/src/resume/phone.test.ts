import { describe, expect, it } from 'vitest';

import { isValidCambodianPhone, validateCambodianPhone } from './phone';

describe('Cambodian phone validation', () => {
  it('accepts empty optional values', () => {
    expect(validateCambodianPhone('')).toEqual({ valid: true, error: null, normalized: '' });
    expect(validateCambodianPhone(undefined)).toEqual({ valid: true, error: null, normalized: '' });
  });

  it('accepts Cambodian mobile and landline formats with or without +855', () => {
    expect(validateCambodianPhone('+855 12 345 678')).toEqual({
      valid: true,
      error: null,
      normalized: '12345678',
    });
    expect(validateCambodianPhone('012 345 678').normalized).toBe('12345678');
    expect(validateCambodianPhone('855-96-111-222').normalized).toBe('96111222');
    expect(validateCambodianPhone('023 456 789').normalized).toBe('23456789');
    expect(isValidCambodianPhone('+855 77 333 444')).toBe(true);
  });

  it('rejects malformed or wrong-length numbers with clear messages', () => {
    const short = validateCambodianPhone('12345');
    expect(short.valid).toBe(false);
    expect(short.error).toContain('Cambodian phone number');
    const letters = validateCambodianPhone('call me maybe');
    expect(letters.valid).toBe(false);
    const wrongLength = validateCambodianPhone('+855 12 345');
    expect(wrongLength.valid).toBe(false);
    expect(wrongLength.error).toContain('8 digits');
    expect(validateCambodianPhone('1'.repeat(33)).valid).toBe(false);
  });
});
