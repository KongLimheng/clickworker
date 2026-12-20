/** React subscription hook for the Zustand API-backed jobs slice store. */
import { useStore } from 'zustand';

import { jobsStore } from './store';

/** Returns the latest jobs slice snapshot and re-renders when it changes. */
export function useJobs() {
  return useStore(jobsStore);
}
