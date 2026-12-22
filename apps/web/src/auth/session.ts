/**
 * In-memory auth session controller backed by the root Zustand store's session
 * slice. Restores the HttpOnly refresh cookie on startup, keeps the access
 * token in the API client memory only, and notifies React and legacy bridges.
 */
import type { ApiUser, AuthResponse } from '@repo/contracts';
import type { StoreApi } from 'zustand/vanilla';

import { api, type ProfileUpdateInput, type RegisterInput } from '../lib/api';
import { createRootStore, rootStore, type RootStore } from '../state/root';
import { initialSessionSnapshot, type SessionSnapshot } from '../state/slices/sessionSlice';

export type { SessionSnapshot, SessionStatus } from '../state/slices/sessionSlice';

export type SessionListener = (snapshot: SessionSnapshot) => void;

/**
 * Minimal API surface the session store needs. Keeping it explicit lets the
 * store be unit-tested with a fake client instead of mocking fetch again.
 */
export interface SessionApi {
  setAccessToken(token: string | null): void;
  setRefreshHandler(handler: (() => Promise<string | null>) | null): void;
  auth: {
    login(identifier: string, password: string): Promise<AuthResponse>;
    register(payload: RegisterInput): Promise<AuthResponse>;
    refresh(): Promise<AuthResponse>;
    logout(): Promise<void>;
  };
  users: {
    updateMe(payload: ProfileUpdateInput): Promise<{ user: ApiUser }>;
  };
}

export interface SessionStore {
  /** Root store that owns the canonical session slice. */
  root: RootStore;
  /** Read-only session-slice adapter kept for compatibility with older callers. */
  store: StoreApi<SessionSnapshot>;
  getSnapshot(): SessionSnapshot;
  subscribe(listener: SessionListener): () => void;
  restore(): Promise<SessionSnapshot>;
  login(identifier: string, password: string): Promise<ApiUser>;
  register(payload: RegisterInput): Promise<ApiUser>;
  logout(): Promise<void>;
  completeProfile(payload: ProfileUpdateInput): Promise<ApiUser>;
}

/** Builds a StoreApi-compatible adapter over the root store's session slice. */
function createSessionSliceAdapter(root: RootStore): StoreApi<SessionSnapshot> {
  const getState = () => root.getState().session;
  const subscribe: StoreApi<SessionSnapshot>['subscribe'] = (listener) => {
    let previous = root.getState().session;
    return root.subscribe((state) => {
      if (state.session === previous) return;
      const old = previous;
      previous = state.session;
      listener(state.session, old);
    });
  };
  const adapter = {
    getState,
    getInitialState: () => initialSessionSnapshot,
    setState: (
      partial:
        | SessionSnapshot
        | Partial<SessionSnapshot>
        | ((state: SessionSnapshot) => SessionSnapshot | Partial<SessionSnapshot>),
    ) => {
      const current = root.getState().session;
      const next = typeof partial === 'function' ? partial(current) : partial;
      root.getState().setSession({ ...current, ...next });
    },
    subscribe,
  };
  return adapter as unknown as StoreApi<SessionSnapshot>;
}

/**
 * Creates the session controller: access token in memory, user in the root
 * session slice, and a refresh call that restores the HttpOnly cookie session.
 */
export function createSessionStore(
  client: SessionApi,
  root: RootStore = createRootStore({ persist: false, devtools: false }),
): SessionStore {
  let restorePromise: Promise<SessionSnapshot> | null = null;
  // Incremented on every explicit auth action so a slow restore cannot
  // overwrite a login/logout that happened after it started.
  let version = 0;
  const store = createSessionSliceAdapter(root);

  /** Publishes a snapshot into the root session slice. */
  function emit(next: SessionSnapshot): void {
    root.getState().setSession(next);
  }

  /** Drops the in-memory token and marks the session anonymous. */
  function clear(): void {
    client.setAccessToken(null);
    emit({ status: 'anonymous', user: null });
  }

  /** Stores a fresh token/user pair after login, register or refresh. */
  function apply(result: AuthResponse): void {
    client.setAccessToken(result.accessToken);
    emit({ status: 'authenticated', user: result.user });
  }

  /**
   * Refresh handler used by the API client on 401. Rotates the cookie through
   * /auth/refresh when needed; failures drop the in-memory session.
   */
  async function refreshAccessToken(): Promise<string | null> {
    const refreshVersion = version;
    try {
      const result = await client.auth.refresh();
      if (refreshVersion === version) apply(result);
      return result.accessToken;
    } catch {
      if (refreshVersion === version) clear();
      return null;
    }
  }

  client.setRefreshHandler(refreshAccessToken);

  /** Restores a cookie session once, sharing concurrent restore calls. */
  async function restore(): Promise<SessionSnapshot> {
    const current = root.getState().session;
    if (current.status === 'authenticated') return current;
    if (restorePromise) return restorePromise;
    const restoreVersion = version;
    restorePromise = (async () => {
      try {
        const result = await client.auth.refresh();
        if (restoreVersion === version) apply(result);
      } catch {
        if (restoreVersion === version) clear();
      } finally {
        restorePromise = null;
      }
      return root.getState().session;
    })();
    return restorePromise;
  }

  /** Signs in with email/phone + password and returns the authenticated user. */
  async function login(identifier: string, password: string): Promise<ApiUser> {
    version += 1;
    try {
      const result = await client.auth.login(identifier, password);
      apply(result);
      return result.user;
    } catch (error) {
      if (root.getState().session.status !== 'authenticated') clear();
      throw error;
    }
  }

  /** Creates an account, stores its session and returns the new user. */
  async function register(payload: RegisterInput): Promise<ApiUser> {
    version += 1;
    try {
      const result = await client.auth.register(payload);
      apply(result);
      return result.user;
    } catch (error) {
      if (root.getState().session.status !== 'authenticated') clear();
      throw error;
    }
  }

  /** Revokes the server refresh session and always clears local state. */
  async function logout(): Promise<void> {
    version += 1;
    try {
      await client.auth.logout();
    } catch {
      // Local sign-out must succeed even if the server call fails.
    } finally {
      clear();
    }
  }

  /** Saves profile fields (skills, logo URL, ...) and updates the session user. */
  async function completeProfile(payload: ProfileUpdateInput): Promise<ApiUser> {
    const result = await client.users.updateMe(payload);
    emit({ status: 'authenticated', user: result.user });
    return result.user;
  }

  return {
    root,
    store,
    getSnapshot: () => root.getState().session,
    subscribe: (listener) => store.subscribe((snapshot) => listener(snapshot)),
    restore,
    login,
    register,
    logout,
    completeProfile,
  };
}

/** App-wide session controller backed by the root store and real API client. */
export const session = createSessionStore(api, rootStore);
