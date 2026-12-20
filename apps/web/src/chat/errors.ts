/** User-facing error messages for the messaging dock API calls. */
import { ApiError, ApiNetworkError } from '../lib/api';

/** Turns an API/network failure into one short message for chat screens. */
export function chatErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return 'Cannot reach the Clickworker server. Check your connection and try again.';
  }
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}
