/** Lightweight DOM event used to sync legacy inputs with React previews. */
export const RESUME_CHANGED_EVENT = 'cw-resume-changed';

/** Tells listeners (e.g. CV Studio preview) that resume data changed. */
export function notifyResumeChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(RESUME_CHANGED_EVENT));
}
