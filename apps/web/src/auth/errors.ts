/**
 * Human-readable auth error messages. Maps ApiError/ApiNetworkError failures to
 * one line the login/register modal can display.
 */
import { ApiError, ApiNetworkError } from '../lib/api';

interface ValidationDetails {
  issues: Array<{ message?: string }>;
}

/** Checks the standard 400 details envelope without trusting its shape. */
function isValidationDetails(value: unknown): value is ValidationDetails {
  if (typeof value !== 'object' || value === null || !('issues' in value)) return false;
  return Array.isArray(value.issues);
}

/**
 * Turns an API/network failure into one short message for the auth modal.
 * Validation failures use the first form issue; everything else uses the
 * server's own message or a safe fallback.
 */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return 'Cannot reach the Clickworker server. Check your connection and try again.';
  }
  if (error instanceof ApiError) {
    if (isValidationDetails(error.details)) {
      const first = error.details.issues[0];
      if (first?.message) return first.message;
    }
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
