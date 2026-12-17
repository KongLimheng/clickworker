/** React subscription hook for the API-backed jobs slice store. */
import { useSyncExternalStore } from 'react';

import { getJobsState, subscribeJobs } from './store';

/** Returns the latest jobs slice snapshot and re-renders when it changes. */
export function useJobs() {
  return useSyncExternalStore(subscribeJobs, getJobsState, getJobsState);
}
