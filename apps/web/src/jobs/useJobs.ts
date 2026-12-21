/** React subscription hook for the root store's jobs slice. */
import { useStore } from 'zustand';

import { rootStore } from '../state/root';

/** Returns the latest jobs slice snapshot and re-renders when it changes. */
export function useJobs() {
  return useStore(rootStore, (state) => state.jobs);
}
