/**
 * React binding for the Zustand API session store. Components re-render on
 * login, refresh, profile updates or logout.
 */
import { useStore } from 'zustand';

import { session, type SessionSnapshot } from './session';

/** Subscribes a React component to the API-backed auth session store. */
export function useSession(): SessionSnapshot {
  return useStore(session.store);
}
