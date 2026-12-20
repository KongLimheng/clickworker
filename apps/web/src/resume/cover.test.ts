import { describe, expect, it } from 'vitest';

import { COVER_ACCEPT, COVER_TYPES, MAX_COVER_BYTES, validateCoverImage } from './cover';

describe('resume cover image validation', () => {
  it('accepts only JPG and PNG because the uploads API rejects WebP', () => {
    expect(COVER_TYPES).toEqual(['image/jpeg', 'image/png']);
    expect(COVER_ACCEPT).toBe('image/jpeg,image/png');
    expect(COVER_ACCEPT).not.toContain('webp');
    expect(validateCoverImage({ name: 'cover.jpg', type: 'image/jpeg', size: 1200 })).toBeNull();
    expect(validateCoverImage({ name: 'cover.png', type: 'image/png', size: 1200 })).toBeNull();
  });

  it('rejects WebP and other unsupported cover types client-side', () => {
    expect(validateCoverImage({ name: 'cover.webp', type: 'image/webp', size: 1200 })).toBe(
      'Choose an image file (JPG or PNG).',
    );
    expect(validateCoverImage({ name: 'cover.svg', type: 'image/svg+xml', size: 1200 })).toBe(
      'Choose an image file (JPG or PNG).',
    );
  });

  it('rejects cover images over the 30 MB upload limit', () => {
    expect(validateCoverImage({ name: 'cover.png', type: 'image/png', size: MAX_COVER_BYTES + 1 })).toBe(
      'That image is over 30 MB. Choose a smaller cover image.',
    );
  });
});
