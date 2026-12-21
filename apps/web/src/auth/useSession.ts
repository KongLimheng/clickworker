/**
 * React binding for the root store's auth session slice. Components re-render
 * when the session status/user changes.
 */
import { useStore } from 'zustand';

import { session, type SessionSnapshot } from './session';

/** Subscribes a React component to the API-backed auth session slice. */
export function useSession(): SessionSnapshot {
  return useStore(session.root, (state) => state.session);
}
