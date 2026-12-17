/** Maps API/network failures to auth modal messages. */
import { describe, expect, it } from 'vitest';

import { ApiError, ApiNetworkError } from '../lib/api';
import { authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('uses the first validation issue when the API returns form details', () => {
    const error = new ApiError(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: {
          issues: [
            { path: 'email', message: 'Enter a valid email address', code: 'format' },
            { path: 'password', message: 'Password is too short', code: 'too_small' },
          ],
        },
      },
    });

    expect(authErrorMessage(error)).toBe('Enter a valid email address');
  });

  it('falls back to the server message for non-validation errors', () => {
    const error = new ApiError(401, {
      error: { code: 'INVALID_CREDENTIALS', message: 'Email/phone or password is incorrect' },
    });

    expect(authErrorMessage(error)).toBe('Email/phone or password is incorrect');
  });

  it('explains network failures and unknown errors safely', () => {
    expect(authErrorMessage(new ApiNetworkError(new Error('offline')))).toContain(
      'Cannot reach the Clickworker server',
    );
    expect(authErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });
});
