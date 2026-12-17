/**
 * React binding for the API session store. Components subscribe via
 * useSyncExternalStore and re-render on login, refresh, profile updates or logout.
 */
import { useSyncExternalStore } from 'react';

import { session, type SessionSnapshot } from './session';

/** Subscribes a React component to the API-backed auth session. */
export function useSession(): SessionSnapshot {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
}
