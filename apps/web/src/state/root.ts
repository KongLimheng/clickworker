/**
 * Typed Zustand root store for the web app. Feature slices own their state and
 * slice actions; middleware adds dev-only devtools and persists only safe UI
 * preferences (never auth, resumes, jobs or other private data).
 */
import type { StateCreator } from 'zustand';
import { createJSONStorage, devtools, persist, type StateStorage } from 'zustand/middleware';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { createChatSlice, type ChatSlice, type ChatTab } from './slices/chatSlice';
import { createErdSlice, type ErdSlice } from './slices/erdSlice';
import { createJobsSlice, type JobsSlice } from './slices/jobsSlice';
import { createNotificationsSlice, type NotificationsSlice } from './slices/notificationsSlice';
import { createResumeSlice, type ResumeSlice } from './slices/resumeSlice';
import { createSessionSlice, type SessionSlice, type SessionSnapshot } from './slices/sessionSlice';

export interface RootState
  extends SessionSlice, JobsSlice, ChatSlice, ResumeSlice, ErdSlice, NotificationsSlice {}

export type RootStore = StoreApi<RootState>;

/** Only safe, non-secret UI preferences are persisted. */
export interface PersistedUiPrefs {
  jobs: { view: 'list' | 'box' };
  chat: { tab: ChatTab };
}

export const ROOT_PERSIST_KEY = 'cw_web_ui_prefs';
export const ROOT_DEVTOOLS_NAME = 'ClickworkerWebRoot';

export interface CreateRootStoreOptions {
  /** Set false in unit tests that do not exercise persistence. */
  persist?: boolean;
  /** Defaults to true only in Vite dev builds in a browser. */
  devtools?: boolean;
  storage?: StateStorage;
  persistName?: string;
  /** Optional test override for the initial session snapshot. */
  session?: SessionSnapshot;
}

const memoryStorage = new Map<string, string>();

/** Safe localStorage wrapper that falls back to memory in Node/private mode. */
export const safeStateStorage: StateStorage = {
  getItem: (name) => {
    try {
      if (typeof localStorage !== 'undefined') return localStorage.getItem(name);
    } catch {
      // Fall through to memory storage.
    }
    return memoryStorage.get(name) ?? null;
  },
  setItem: (name, value) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(name, value);
        return;
      }
    } catch {
      // Fall through to memory storage.
    }
    memoryStorage.set(name, value);
  },
  removeItem: (name) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(name);
        return;
      }
    } catch {
      // Fall through to memory storage.
    }
    memoryStorage.delete(name);
  },
};

/** Picks only safe UI preferences for persistence. */
export function persistUiPrefs(state: RootState): PersistedUiPrefs {
  return {
    jobs: { view: state.jobs.view },
    chat: { tab: state.chat.tab },
  };
}

/** Merges persisted UI preferences into the current root state. */
export function mergeUiPrefs(persisted: unknown, current: RootState): RootState {
  const data =
    persisted && typeof persisted === 'object'
      ? (persisted as { jobs?: { view?: unknown }; chat?: { tab?: unknown } })
      : {};
  const view = data.jobs?.view === 'box' || data.jobs?.view === 'list' ? data.jobs.view : current.jobs.view;
  const tab = data.chat?.tab === 'focused' || data.chat?.tab === 'other' ? data.chat.tab : current.chat.tab;
  return {
    ...current,
    jobs: { ...current.jobs, view },
    chat: { ...current.chat, tab },
  };
}

const DEVTOOLS_ENABLED = typeof window !== 'undefined' && Boolean(import.meta.env?.DEV);

/** Creates an isolated root store (used by tests and the app singleton). */
export function createRootStore(options: CreateRootStoreOptions = {}): RootStore {
  const rootCreator: StateCreator<RootState, [], [], RootState> = (set) => ({
    ...createSessionSlice(set),
    ...createJobsSlice(set),
    ...createChatSlice(set),
    ...createResumeSlice(set),
    ...createErdSlice(set),
    ...createNotificationsSlice(set),
    ...(options.session ? { session: options.session } : {}),
  });

  const devtoolsOptions = {
    name: ROOT_DEVTOOLS_NAME,
    enabled: options.devtools ?? DEVTOOLS_ENABLED,
  };

  if (options.persist === false) {
    return createStore<RootState>()(devtools(rootCreator, devtoolsOptions));
  }

  const storage = options.storage ?? safeStateStorage;
  return createStore<RootState>()(
    devtools(
      persist(rootCreator, {
        name: options.persistName ?? ROOT_PERSIST_KEY,
        storage: createJSONStorage<PersistedUiPrefs>(() => storage),
        partialize: persistUiPrefs,
        merge: mergeUiPrefs,
        version: 1,
      }),
      devtoolsOptions,
    ),
  );
}

/** App-wide root store instance shared by React hooks and legacy bridges. */
export const rootStore = createRootStore();
