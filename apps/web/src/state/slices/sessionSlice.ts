/** Auth/session view slice for the root store. */
import type { ApiUser } from '@repo/contracts';
import type { RootSliceSet } from './sliceTypes';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

/** What React and the legacy bridge can observe about the current session. */
export interface SessionSnapshot {
  status: SessionStatus;
  user: ApiUser | null;
}

export const initialSessionSnapshot: SessionSnapshot = { status: 'loading', user: null };

export interface SessionSlice {
  session: SessionSnapshot;
  setSession: (snapshot: SessionSnapshot) => void;
}

export function createSessionSlice(set: RootSliceSet): SessionSlice {
  return {
    session: initialSessionSnapshot,
    setSession: (snapshot) => set({ session: snapshot }),
  };
}
