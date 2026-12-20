/** Client-side validation for resume cover images (matches uploads API rules). */
export const MAX_COVER_BYTES = 30 * 1024 * 1024;

export const COVER_TYPES = ['image/jpeg', 'image/png'] as const;

export const COVER_ACCEPT = 'image/jpeg,image/png';

export interface CoverImageCandidate {
  name: string;
  type: string;
  size: number;
}

/** Returns an inline error for an invalid cover image, or null when accepted. */
export function validateCoverImage(file: CoverImageCandidate): string | null {
  if (!COVER_TYPES.includes(file.type as (typeof COVER_TYPES)[number])) {
    return 'Choose an image file (JPG or PNG).';
  }
  if (file.size > MAX_COVER_BYTES) {
    return 'That image is over 30 MB. Choose a smaller cover image.';
  }
  return null;
}
