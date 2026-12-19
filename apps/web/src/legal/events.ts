/** Tiny event bus used by footer links and the Legal Center overlay. */
import type { LegalDocumentKey } from './legalData';
import { isLegalDocumentKey } from './legalContent';

export const LEGAL_OPEN_EVENT = 'cw:open-legal';

/** Asks the mounted Legal Center to open on one of its tabs. */
export function openLegalCenter(key: LegalDocumentKey = 'privacy'): void {
  window.dispatchEvent(new CustomEvent<LegalDocumentKey>(LEGAL_OPEN_EVENT, { detail: key }));
}

/** Subscribes to Legal Center open requests; returns an unsubscribe function. */
export function subscribeLegalCenter(listener: (key: LegalDocumentKey) => void): () => void {
  const handler = (event: Event) => {
    const detail = event instanceof CustomEvent ? (event.detail as unknown) : undefined;
    listener(isLegalDocumentKey(detail) ? detail : 'privacy');
  };
  window.addEventListener(LEGAL_OPEN_EVENT, handler);
  return () => window.removeEventListener(LEGAL_OPEN_EVENT, handler);
}
