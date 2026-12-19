/**
 * Helpers for the static Legal Center documents: keys, lookup, metadata and
 * plain-text conversion shared by the UI and PDF export.
 */
import { LEGAL_DOCUMENTS, type LegalDocument, type LegalDocumentKey } from './legalData';

/** Metadata rows shown above every legal document. */
export const LEGAL_META_ROWS: ReadonlyArray<{ label: string; value: string }> = [
  {
    label: 'Applies to',
    value: 'Job Seekers (including freelancers) and Employer / HR users',
  },
  { label: 'Version', value: '1.0' },
  { label: 'Effective date', value: '17 December 2026' },
  { label: 'Contact', value: 'hr@clickworker.com.kh' },
];

const LEGAL_KEYS: readonly LegalDocumentKey[] = ['privacy', 'conduct', 'service'];

/** Type guard for the three supported legal document keys. */
export function isLegalDocumentKey(value: unknown): value is LegalDocumentKey {
  return typeof value === 'string' && LEGAL_KEYS.some((key) => key === value);
}

/** Returns the requested legal document, falling back to the Privacy Policy. */
export function getLegalDocument(key: LegalDocumentKey): LegalDocument {
  const found = LEGAL_DOCUMENTS.find((doc) => doc.key === key) ?? LEGAL_DOCUMENTS[0];
  if (!found) throw new Error('legal documents are missing');
  return found;
}

/** Parses #legal-privacy / #legal-conduct / #legal-service URL hashes. */
export function legalKeyFromHash(hash: string): LegalDocumentKey | null {
  const match = /^#legal-(privacy|conduct|service)$/.exec(hash);
  return match && isLegalDocumentKey(match[1]) ? match[1] : null;
}

/** Removes the lightweight **bold** markers used in legal copy for plain text output. */
export function plainLegalText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1');
}
