/** Small React hooks shared by the jobs slice modals. */
import { useEffect } from 'react';

import { getJobsState } from './store';

/**
 * Locks page scrolling while at least one jobs overlay is open. Cleanup only
 * unlocks the body after every overlay has closed, so nested modals (company
 * opened from Easy Apply) do not re-enable background scroll early.
 */
export function useOverlayBodyLock(open: boolean): void {
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => {
      const state = getJobsState();
      if (!state.modal.open && !state.split.open && !state.company.open && !state.postOpen) {
        document.body.style.overflow = '';
      }
    };
  }, [open]);
}
