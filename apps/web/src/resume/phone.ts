/** Cambodian phone validation for the resume contact field. */
export interface PhoneValidationResult {
  valid: boolean;
  error: string | null;
  /** Digits after +855 / leading 0, or '' for an empty optional field. */
  normalized: string;
}

const MAX_PHONE_LENGTH = 32;
const ALLOWED_CHARACTERS = /^[+\d\s().-]+$/;
const NATIONAL_DIGITS = /^[1-9]\d{7}$/;

function invalid(error: string, normalized = ''): PhoneValidationResult {
  return { valid: false, error, normalized };
}

/**
 * Validates an optional Cambodian phone number. An empty value is allowed
 * because the API resume field is optional; entered values must be a
 * Cambodian 8-digit subscriber number written locally (012 345 678) or with
 * the +855 country code (+855 12 345 678). Accepted values always satisfy the
 * API's PhoneSchema (7-32 characters and at least 7 digits).
 */
export function validateCambodianPhone(value: string | null | undefined): PhoneValidationResult {
  const raw = String(value ?? '').trim();
  if (!raw) return { valid: true, error: null, normalized: '' };
  if (raw.length > MAX_PHONE_LENGTH || !ALLOWED_CHARACTERS.test(raw)) {
    return invalid('Use a Cambodian phone number such as +855 12 345 678.');
  }
  const digits = raw.replace(/\D/g, '');
  let national = digits;
  if (national.startsWith('855')) national = national.slice(3);
  if (national.startsWith('0')) national = national.slice(1);
  if (!NATIONAL_DIGITS.test(national)) {
    return invalid('Enter a Cambodian phone number with 8 digits after +855 (for example +855 12 345 678).');
  }
  return { valid: true, error: null, normalized: national };
}

/** Convenience boolean wrapper used by validation helpers. */
export function isValidCambodianPhone(value: string | null | undefined): boolean {
  return validateCambodianPhone(value).valid;
}
