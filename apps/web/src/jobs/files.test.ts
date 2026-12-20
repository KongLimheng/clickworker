import { describe, expect, it } from 'vitest';

import {
  COVER_ACCEPT,
  COVER_IMAGE_TYPES,
  formatFileSize,
  MAX_UPLOAD_BYTES,
  validateCoverImageFile,
  validateCvFile,
} from './files';

describe('job upload file helpers', () => {
  it('accepts JPG and PNG cover images within the size limit', () => {
    expect(COVER_IMAGE_TYPES).toEqual(['image/jpeg', 'image/png']);
    expect(COVER_ACCEPT).toBe('image/jpeg,image/png');
    expect(validateCoverImageFile({ name: 'cover.png', type: 'image/png', size: 1200 })).toBeNull();
    expect(validateCoverImageFile({ name: 'cover.jpg', type: 'image/jpeg', size: 1200 })).toBeNull();
  });

  it('rejects WebP and other unsupported, empty or oversized cover images', () => {
    expect(validateCoverImageFile({ name: 'cover.webp', type: 'image/webp', size: 1200 })).toBe(
      'Choose a JPG or PNG cover image.',
    );
    expect(validateCoverImageFile({ name: 'cover.svg', type: 'image/svg+xml', size: 10 })).toBe(
      'Choose a JPG or PNG cover image.',
    );
    expect(validateCoverImageFile({ name: 'cover.png', type: 'image/png', size: 0 })).toContain('empty');
    expect(
      validateCoverImageFile({ name: 'cover.png', type: 'image/png', size: MAX_UPLOAD_BYTES + 1 }),
    ).toContain('over 30 MB');
  });

  it('accepts PDF, Word and TXT application CVs and rejects other files', () => {
    expect(validateCvFile({ name: 'cv.pdf', type: 'application/pdf', size: 2048 })).toBeNull();
    expect(validateCvFile({ name: 'cv.doc', type: 'application/msword', size: 2048 })).toBeNull();
    expect(
      validateCvFile({
        name: 'cv.docx',
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 2048,
      }),
    ).toBeNull();
    expect(validateCvFile({ name: 'cv.txt', type: 'text/plain', size: 2048 })).toBeNull();
    expect(validateCvFile({ name: 'cv.png', type: 'image/png', size: 2048 })).toContain('PDF, Word');
    expect(validateCvFile({ name: 'cv.pdf', type: 'application/pdf', size: 0 })).toContain('empty');
    expect(validateCvFile({ name: 'cv.pdf', type: 'application/pdf', size: MAX_UPLOAD_BYTES + 1 })).toContain(
      'over 30 MB',
    );
  });

  it('formats file sizes for CV and cover rows', () => {
    expect(formatFileSize(512)).toBe('1 KB');
    expect(formatFileSize(48 * 1024)).toBe('48 KB');
    expect(formatFileSize(1.2 * 1024 * 1024)).toBe('1.2 MB');
    expect(formatFileSize(Number.NaN)).toBe('1 KB');
  });
});
