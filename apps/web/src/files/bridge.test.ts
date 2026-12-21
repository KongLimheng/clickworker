import { describe, expect, it, vi } from 'vitest';

import { ApiError, ApiNetworkError } from '../lib/api';
import { createFilesBridge, filesErrorMessage } from './bridge';

describe('legacy files bridge', () => {
  it('downloads a file blob through the authenticated API client', async () => {
    const blob = new Blob(['cv-bytes'], { type: 'application/pdf' });
    const content = vi.fn(async () => blob);
    const bridge = createFilesBridge({ files: { content } });

    const result = await bridge.download('file-1');

    expect(result).toBe(blob);
    expect(content).toHaveBeenCalledWith('file-1');
  });

  it('maps lock, sign-in and network errors to plain messages', () => {
    const locked = new ApiError(403, {
      error: { code: 'FILE_LOCKED', message: 'Unlock this resume to download its files' },
    });
    const expired = new ApiError(401, {
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });

    expect(filesErrorMessage(locked)).toBe('Unlock this resume to download its files.');
    expect(filesErrorMessage(expired)).toBe('Please sign in again to download this file.');
    expect(filesErrorMessage(new ApiNetworkError(new Error('offline')))).toBe(
      'Cannot reach the Clickworker server. Check your connection and try again.',
    );
    expect(filesErrorMessage(new Error('boom'))).toBe('Could not download this file.');
  });
});
