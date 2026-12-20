/**
 * In-memory auth session store backed by Zustand. Restores the HttpOnly refresh
 * cookie on startup, keeps the access token in the API client memory only, and
 * notifies React and legacy bridge subscribers.
 */
import type { ApiUser, AuthResponse } from '@repo/contracts';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { api, type ProfileUpdateInput, type RegisterInput } from '../lib/api';

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

/** What React (and the legacy bridge) can observe about the current session. */
export interface SessionSnapshot {
  status: SessionStatus;
  user: ApiUser | null;
}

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
  /** Underlying Zustand store used by React through `useStore`. */
  store: StoreApi<SessionSnapshot>;
  /** Compatibility read API for the legacy bridge and unit tests. */
  getSnapshot(): SessionSnapshot;
  subscribe(listener: SessionListener): () => void;
  restore(): Promise<SessionSnapshot>;
  login(identifier: string, password: string): Promise<ApiUser>;
  register(payload: RegisterInput): Promise<ApiUser>;
  logout(): Promise<void>;
  completeProfile(payload: ProfileUpdateInput): Promise<ApiUser>;
}

/**
 * Creates the session store: access token in memory, user in memory, and a
 * refresh call that restores the HttpOnly cookie session on page load.
 */
export function createSessionStore(client: SessionApi): SessionStore {
  const store = createStore<SessionSnapshot>()(() => ({ status: 'loading', user: null }));
  let restorePromise: Promise<SessionSnapshot> | null = null;
  // Incremented on every explicit auth action so a slow restore cannot
  // overwrite a login/logout that happened after it started.
  let version = 0;

  /** Publishes a snapshot to Zustand subscribers (React and legacy bridge). */
  function emit(next: SessionSnapshot): void {
    store.setState(next, true);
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
    const current = store.getState();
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
      return store.getState();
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
      if (store.getState().status !== 'authenticated') clear();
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
      if (store.getState().status !== 'authenticated') clear();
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
    store,
    getSnapshot: () => store.getState(),
    subscribe: (listener) => store.subscribe((state) => listener(state)),
    restore,
    login,
    register,
    logout,
    completeProfile,
  };
}

/** App-wide session store backed by the real API client. */
export const session = createSessionStore(api);
