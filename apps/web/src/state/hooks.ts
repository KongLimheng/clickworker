/**
 * React selector hooks for the root store. Existing compatibility hooks
 * (useSession/useJobs/useChat) select a whole slice; these helpers allow
 * narrow selectors and shallow equality for object results.
 */
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import { rootStore, type RootState } from './root';

export function useRootSelector<T>(selector: (state: RootState) => T): T {
  return useStore(rootStore, selector);
}

/** Select a new object without re-rendering when all selected fields are equal. */
export function useRootShallowSelector<T extends object>(selector: (state: RootState) => T): T {
  return useStore(rootStore, useShallow(selector));
}

export function useSessionSelector<T>(selector: (session: RootState['session']) => T): T {
  return useStore(rootStore, (state) => selector(state.session));
}

export function useSessionShallowSelector<T extends object>(
  selector: (session: RootState['session']) => T,
): T {
  return useStore(
    rootStore,
    useShallow((state) => selector(state.session)),
  );
}

export function useJobsSelector<T>(selector: (jobs: RootState['jobs']) => T): T {
  return useStore(rootStore, (state) => selector(state.jobs));
}

export function useJobsShallowSelector<T extends object>(selector: (jobs: RootState['jobs']) => T): T {
  return useStore(
    rootStore,
    useShallow((state) => selector(state.jobs)),
  );
}

export function useChatSelector<T>(selector: (chat: RootState['chat']) => T): T {
  return useStore(rootStore, (state) => selector(state.chat));
}

export function useChatShallowSelector<T extends object>(selector: (chat: RootState['chat']) => T): T {
  return useStore(
    rootStore,
    useShallow((state) => selector(state.chat)),
  );
}

export function useResumeSelector<T>(selector: (resume: RootState['resume']) => T): T {
  return useStore(rootStore, (state) => selector(state.resume));
}

export function useErdSelector<T>(selector: (erd: RootState['erd']) => T): T {
  return useStore(rootStore, (state) => selector(state.erd));
}

export function useNotificationsSelector<T>(selector: (notifications: RootState['notifications']) => T): T {
  return useStore(rootStore, (state) => selector(state.notifications));
}
