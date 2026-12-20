/** File validation and size formatting for job cover images and application CVs. */

/** Matches the API default MAX_UPLOAD_MB; the backend rejects anything larger. */
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

export const COVER_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const CV_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
] as const;

export const CV_ACCEPT =
  '.pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

export const COVER_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface UploadCandidate {
  name: string;
  type: string;
  size: number;
}

/** Validates a job cover image before uploading it to the uploads API. */
export function validateCoverImageFile(file: UploadCandidate): string | null {
  if (!COVER_IMAGE_TYPES.includes(file.type as (typeof COVER_IMAGE_TYPES)[number])) {
    return 'Choose a JPG, PNG or WebP cover image.';
  }
  if (file.size <= 0) return 'That image is empty. Choose another file.';
  if (file.size > MAX_UPLOAD_BYTES) return 'That image is over 30 MB. Choose a smaller cover image.';
  return null;
}

/** Validates an application CV (PDF, Word or plain text) before uploading. */
export function validateCvFile(file: UploadCandidate): string | null {
  const allowedMime = CV_MIME_TYPES.includes(file.type as (typeof CV_MIME_TYPES)[number]);
  const allowedExtension = /\.(pdf|doc|docx|txt)$/i.test(file.name);
  if (!allowedMime && !allowedExtension) return 'Choose a PDF, Word (.doc/.docx) or TXT CV file.';
  if (file.size <= 0) return 'That CV file is empty. Choose another file.';
  if (file.size > MAX_UPLOAD_BYTES) return 'That CV file is over 30 MB. Choose a smaller file.';
  return null;
}

/** Formats a byte count for attachment rows (for example 1.2 MB or 48 KB). */
export function formatFileSize(bytes: number): string {
  const value = Number.isFinite(bytes) ? Math.max(0, Math.round(bytes)) : 0;
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}
