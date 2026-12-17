import type { AuthResponse } from '@repo/contracts';
import { describe, expect, it, vi } from 'vitest';

import { apiUser, authResponse } from '../test/fixtures';
import { createSessionStore, type SessionApi } from './session';

/** Creates a promise whose resolver can be called later in the test. */
function deferred<T>() {
  let resolve: ((value: T) => void) | undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {
    promise,
    resolve: (value: T) => resolve?.(value),
  };
}

/** Builds a fake SessionApi whose methods are Vitest spies. */
function createFakeClient() {
  const setAccessToken = vi.fn<(token: string | null) => void>();
  const setRefreshHandler = vi.fn<(handler: (() => Promise<string | null>) | null) => void>();
  const refresh = vi.fn<() => Promise<AuthResponse>>();
  const login = vi.fn<(identifier: string, password: string) => Promise<AuthResponse>>();
  const register = vi.fn<(payload: unknown) => Promise<AuthResponse>>();
  const logout = vi.fn<() => Promise<void>>();
  const updateMe = vi.fn<(payload: unknown) => Promise<{ user: ReturnType<typeof apiUser> }>>();

  const client: SessionApi = {
    setAccessToken,
    setRefreshHandler,
    auth: { login, register, refresh, logout },
    users: { updateMe },
  };
  return { client, setAccessToken, setRefreshHandler, refresh, login, register, logout, updateMe };
}

describe('session store', () => {
  it('restores the cookie session into memory on startup', async () => {
    const { client, refresh, setAccessToken } = createFakeClient();
    const user = apiUser();
    refresh.mockResolvedValueOnce(authResponse(user, 'fresh-token'));
    const store = createSessionStore(client);
    const listener = vi.fn();
    store.subscribe(listener);

    expect(store.getSnapshot()).toEqual({ status: 'loading', user: null });
    const snapshot = await store.restore();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(setAccessToken).toHaveBeenLastCalledWith('fresh-token');
    expect(snapshot).toEqual({ status: 'authenticated', user });
    expect(listener).toHaveBeenLastCalledWith(snapshot);
  });

  it('becomes anonymous when the refresh cookie is missing or expired', async () => {
    const { client, refresh, setAccessToken } = createFakeClient();
    refresh.mockRejectedValueOnce(new Error('401'));
    const store = createSessionStore(client);

    const snapshot = await store.restore();

    expect(snapshot).toEqual({ status: 'anonymous', user: null });
    expect(setAccessToken).toHaveBeenLastCalledWith(null);
  });

  it('shares one restore request when called twice while loading', async () => {
    const { client, refresh } = createFakeClient();
    const pending = deferred<AuthResponse>();
    refresh.mockReturnValueOnce(pending.promise);
    const store = createSessionStore(client);

    const first = store.restore();
    const second = store.restore();
    expect(refresh).toHaveBeenCalledTimes(1);

    pending.resolve(authResponse(apiUser()));
    const [a, b] = await Promise.all([first, second]);
    expect(a.status).toBe('authenticated');
    expect(b).toEqual(a);
  });

  it('logs in, stores the access token and notifies subscribers', async () => {
    const { client, login, setAccessToken } = createFakeClient();
    const user = apiUser();
    login.mockResolvedValueOnce(authResponse(user, 'login-token'));
    const store = createSessionStore(client);

    const returned = await store.login('sokha@example.com', 'demo123');

    expect(returned).toEqual(user);
    expect(login).toHaveBeenCalledWith('sokha@example.com', 'demo123');
    expect(setAccessToken).toHaveBeenLastCalledWith('login-token');
    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user });
  });

  it('keeps the session authenticated when a second login fails', async () => {
    const { client, login, setAccessToken } = createFakeClient();
    const user = apiUser();
    login.mockResolvedValueOnce(authResponse(user)).mockRejectedValueOnce(new Error('bad password'));
    const store = createSessionStore(client);
    await store.login('sokha@example.com', 'demo123');

    await expect(store.login('sokha@example.com', 'wrong')).rejects.toThrow('bad password');

    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user });
    expect(setAccessToken).toHaveBeenLastCalledWith('access-token');
  });

  it('clears the local session on logout even when the API call fails', async () => {
    const { client, login, logout, setAccessToken } = createFakeClient();
    login.mockResolvedValueOnce(authResponse(apiUser()));
    logout.mockRejectedValueOnce(new Error('offline'));
    const store = createSessionStore(client);
    await store.login('sokha@example.com', 'demo123');

    await store.logout();

    expect(setAccessToken).toHaveBeenLastCalledWith(null);
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null });
  });

  it('updates the user after completing the profile', async () => {
    const { client, login, updateMe } = createFakeClient();
    const user = apiUser();
    const updated = apiUser({ skills: ['AutoCAD'], preferredWorkType: 'FULL_TIME' });
    login.mockResolvedValueOnce(authResponse(user));
    updateMe.mockResolvedValueOnce({ user: updated });
    const store = createSessionStore(client);
    await store.login('sokha@example.com', 'demo123');

    const returned = await store.completeProfile({ skills: ['AutoCAD'], preferredWorkType: 'FULL_TIME' });

    expect(returned).toEqual(updated);
    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user: updated });
  });

  it('registers the refresh handler used by the API client on 401', async () => {
    const { client, setRefreshHandler, refresh, setAccessToken } = createFakeClient();
    const refreshedUser = apiUser({ name: 'Refreshed User' });
    refresh.mockResolvedValueOnce(authResponse(refreshedUser, 'refreshed-token'));
    createSessionStore(client);
    const handler = setRefreshHandler.mock.calls[0]?.[0];
    if (!handler) throw new Error('refresh handler was not registered');

    await expect(handler()).resolves.toBe('refreshed-token');
    expect(setAccessToken).toHaveBeenLastCalledWith('refreshed-token');
  });

  it('does not let a slow restore overwrite a newer login', async () => {
    const { client, refresh, login } = createFakeClient();
    const restorePending = deferred<AuthResponse>();
    refresh.mockReturnValueOnce(restorePending.promise);
    const loggedInUser = apiUser({ id: 'user-2', name: 'New Login' });
    login.mockResolvedValueOnce(authResponse(loggedInUser, 'login-token'));
    const store = createSessionStore(client);

    const restore = store.restore();
    await store.login('new@example.com', 'secret');
    restorePending.resolve(authResponse(apiUser({ id: 'old-user' }), 'old-token'));
    await restore;

    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user: loggedInUser });
  });
});
