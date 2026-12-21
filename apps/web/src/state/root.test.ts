import { describe, expect, it, vi } from 'vitest';

import { session } from '../auth/session';
import { subscribeChat } from '../chat/store';
import { subscribeJobs } from '../jobs/store';
import { apiUser } from '../test/fixtures';
import { createRootStore, mergeUiPrefs, persistUiPrefs, rootStore, type PersistedUiPrefs } from './root';
import {
  selectChatHasUnread,
  selectChatTab,
  selectChatUnread,
  selectCurrentUser,
  selectErdPurchaseCount,
  selectErdSelectedResumeIds,
  selectIsAuthenticated,
  selectJobsHasMore,
  selectJobsView,
  selectNotificationCount,
  selectResumeSaving,
  selectSessionStatus,
} from './selectors';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (name: string) => data.get(name) ?? null,
    setItem: (name: string, value: string) => {
      data.set(name, value);
    },
    removeItem: (name: string) => {
      data.delete(name);
    },
    dump: () => data,
  };
}

describe('root Zustand store slices and actions', () => {
  it('starts with all slices at their initial state', () => {
    const store = createRootStore({ persist: false });
    const state = store.getState();
    expect(state.session).toEqual({ status: 'loading', user: null });
    expect(state.jobs.status).toBe('loading');
    expect(state.jobs.view).toBeDefined();
    expect(state.chat.tab).toBe('focused');
    expect(state.chat.unread).toBe(0);
    expect(state.resume.saving).toBe(false);
    expect(state.erd.selections).toEqual([]);
    expect(state.notifications.items).toEqual([]);
  });

  it('updates session, jobs, chat, resume and ERD slices independently', () => {
    const store = createRootStore({ persist: false });
    const user = apiUser();
    const actions = store.getState();

    actions.setSession({ status: 'authenticated', user });
    expect(selectIsAuthenticated(store.getState())).toBe(true);
    expect(selectSessionStatus(store.getState())).toBe('authenticated');
    expect(selectCurrentUser(store.getState())).toEqual(user);

    actions.setJobs({ total: 3, jobs: [] });
    actions.setJobs((current) => ({ ...current, total: current.total + 2 }));
    expect(store.getState().jobs.total).toBe(5);
    expect(selectJobsHasMore(store.getState())).toBe(true);
    actions.setJobsView('box');
    expect(selectJobsView(store.getState())).toBe('box');

    actions.setChatTab('other');
    actions.setChat({ unread: 4 });
    expect(selectChatTab(store.getState())).toBe('other');
    expect(selectChatUnread(store.getState())).toBe(4);
    expect(selectChatHasUnread(store.getState())).toBe(true);

    actions.setResumeState({ saving: true, activeDraftId: 'resume-1' });
    expect(selectResumeSaving(store.getState())).toBe(true);
    actions.setResumeState({ saving: false, lastSavedId: 'resume-1', lastError: 'Retry' });
    expect(store.getState().resume).toMatchObject({
      saving: false,
      activeDraftId: 'resume-1',
      lastSavedId: 'resume-1',
      lastError: 'Retry',
    });

    actions.setErdSelections([
      {
        id: 'sel-1',
        resumeId: 'resume-1',
        employerId: 'employer-1',
        company: 'Acme',
        status: 'Selected',
        date: '2026-01-01',
      },
      {
        id: 'sel-2',
        resumeId: 'resume-2',
        employerId: 'employer-1',
        company: 'Acme',
        status: 'Withdrawn',
        date: '2026-01-02',
      },
    ]);
    actions.setErdPurchases([
      {
        id: 'purchase-1',
        resumeId: 'resume-1',
        employerId: 'employer-1',
        company: 'Acme',
        amount: 2,
        listPrice: 2,
        ownerShare: 1.4,
        ref: null,
        txnId: null,
        status: 'Paid',
        free: false,
        createdAt: 1,
        paymentId: null,
        paymentStatus: null,
        paymentExpiresAt: null,
      },
    ]);
    expect(selectErdSelectedResumeIds(store.getState())).toEqual(['resume-1']);
    expect(selectErdPurchaseCount(store.getState())).toBe(1);
    actions.setErd({ syncing: true });
    expect(store.getState().erd.syncing).toBe(true);
    actions.clearErdSnapshots();
    expect(store.getState().erd.selections).toEqual([]);
    expect(store.getState().erd.purchases).toEqual([]);
  });

  it('resets slices back to their initial state', () => {
    const store = createRootStore({ persist: false });
    store.getState().setJobs({ total: 9 });
    store.getState().setChat({ unread: 2 });
    store.getState().resetJobs();
    store.getState().resetChat();
    expect(store.getState().jobs.total).toBe(0);
    expect(store.getState().chat.unread).toBe(0);
  });

  it('pushes, dismisses and clears notifications with a bounded list', () => {
    const store = createRootStore({ persist: false });
    const firstId = store.getState().pushNotification('Saved', 'success');
    const secondId = store.getState().pushNotification('Failed', 'error');
    expect(selectNotificationCount(store.getState())).toBe(2);
    expect(store.getState().notifications.items[0]).toMatchObject({
      id: firstId,
      message: 'Saved',
      kind: 'success',
    });
    store.getState().dismissNotification(secondId);
    expect(store.getState().notifications.items.map((item) => item.id)).toEqual([firstId]);
    store.getState().pushNotification('Third');
    store.getState().clearNotifications();
    expect(selectNotificationCount(store.getState())).toBe(0);
  });

  it('notifies jobs and chat adapters only when their own slice changes', () => {
    const jobsListener = vi.fn();
    const chatListener = vi.fn();
    const unsubscribeJobs = subscribeJobs(jobsListener);
    const unsubscribeChat = subscribeChat(chatListener);

    rootStore.getState().setJobsView(rootStore.getState().jobs.view === 'list' ? 'box' : 'list');
    expect(jobsListener).toHaveBeenCalledTimes(1);
    expect(chatListener).not.toHaveBeenCalled();

    rootStore.getState().setSession({ status: 'anonymous', user: null });
    expect(jobsListener).toHaveBeenCalledTimes(1);
    expect(chatListener).not.toHaveBeenCalled();

    rootStore.getState().setChatTab('focused');
    expect(chatListener).toHaveBeenCalledTimes(1);
    expect(jobsListener).toHaveBeenCalledTimes(1);

    unsubscribeJobs();
    unsubscribeChat();
  });

  it('keeps the singleton session view backed by the root store', async () => {
    expect(session.getSnapshot()).toEqual(rootStore.getState().session);
    const user = apiUser({ id: 'session-root-user' });
    rootStore.getState().setSession({ status: 'authenticated', user });
    expect(session.getSnapshot()).toEqual({ status: 'authenticated', user });
    // Reset the singleton for other test files sharing the module graph.
    rootStore.getState().setSession({ status: 'loading', user: null });
  });
});

describe('root store UI preference persistence', () => {
  it('persists only jobs view and chat tab', () => {
    const store = createRootStore({ persist: false });
    store.getState().setSession({ status: 'authenticated', user: apiUser() });
    store.getState().setJobsView('box');
    store.getState().setChatTab('other');
    store.getState().setJobs({ total: 12, savedIds: ['job-secret'] });
    store.getState().setChat({ unread: 5, query: 'private search' });

    const persisted = persistUiPrefs(store.getState());
    expect(persisted).toEqual({ jobs: { view: 'box' }, chat: { tab: 'other' } });
    expect(JSON.stringify(persisted)).not.toContain('job-secret');
    expect(JSON.stringify(persisted)).not.toContain('private search');
    expect(JSON.stringify(persisted)).not.toContain('session-root-user');
  });

  it('merges persisted UI prefs while keeping current private state', () => {
    const current = createRootStore({ persist: false }).getState();
    const merged = mergeUiPrefs({ jobs: { view: 'box' }, chat: { tab: 'other' } }, current);
    expect(merged.jobs.view).toBe('box');
    expect(merged.chat.tab).toBe('other');
    expect(merged.jobs.total).toBe(current.jobs.total);
    expect(merged.session).toEqual(current.session);
  });

  it('hydrates only safe UI preferences from storage in a new store', () => {
    const storage = memoryStorage();
    const first = createRootStore({ persistName: 'cw_test_prefs', storage });
    first.getState().setJobsView('box');
    first.getState().setChatTab('other');
    first.getState().setJobs({ total: 42, savedIds: ['private-job'] });
    first.getState().setSession({ status: 'authenticated', user: apiUser() });

    const raw = storage.getItem('cw_test_prefs');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw ?? '{}') as { state: PersistedUiPrefs };
    expect(parsed.state).toEqual({ jobs: { view: 'box' }, chat: { tab: 'other' } });
    expect(raw).not.toContain('private-job');

    const second = createRootStore({ persistName: 'cw_test_prefs', storage });
    expect(second.getState().jobs.view).toBe('box');
    expect(second.getState().chat.tab).toBe('other');
    expect(second.getState().jobs.total).toBe(0);
    expect(second.getState().session.status).toBe('loading');
  });
});
