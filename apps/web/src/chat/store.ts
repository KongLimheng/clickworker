/**
 * API-backed domain actions for the chat slice of the root Zustand store.
 * Threads, messages, sending and mark-read all go through the typed
 * ClickworkerApi client; legacy localStorage chat data is never read or written.
 */
import type { ChatMessageDto, ChatThreadDto } from '@repo/contracts';

import { session, type SessionSnapshot } from '../auth/session';
import { api, ApiError } from '../lib/api';
import { rootStore } from '../state/root';
import {
  initialChatState,
  type ChatState,
  type ChatStateUpdate,
  type ChatTab,
} from '../state/slices/chatSlice';
import { chatErrorMessage } from './errors';
import { maxChatWindows, sortThreadsByRecent, threadIsOther } from './format';

export type { ChatMessagesState, ChatState, ChatTab, ChatWindowState } from '../state/slices/chatSlice';

/** Compatibility store adapter over the root store's chat slice. */
export interface CompatibleChatStore {
  getState(): ChatState;
  getInitialState(): ChatState;
  setState(update: ChatStateUpdate): void;
  subscribe(listener: (state: ChatState, previousState: ChatState) => void): () => void;
}

/** The root store's chat slice is the single source of truth. */
export const chatStore: CompatibleChatStore = {
  getState: () => rootStore.getState().chat,
  getInitialState: () => initialChatState,
  setState: (update) => rootStore.getState().setChat(update),
  subscribe: (listener) => {
    let previous = rootStore.getState().chat;
    return rootStore.subscribe((state) => {
      if (state.chat === previous) return;
      const old = previous;
      previous = state.chat;
      listener(state.chat, old);
    });
  },
};

let started = false;
let lastSessionKey = '';
let threadsRequestId = 0;
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** Publishes the next snapshot into the root chat slice. */
function setState(update: ChatStateUpdate): void {
  rootStore.getState().setChat(update);
}

/** Current chat store snapshot. */
export function getChatState(): ChatState {
  return rootStore.getState().chat;
}

/** Subscribes to chat slice changes; returns an unsubscribe function. */
export function subscribeChat(listener: () => void): () => void {
  let previous = rootStore.getState().chat;
  return rootStore.subscribe((state) => {
    if (state.chat === previous) return;
    previous = state.chat;
    listener();
  });
}

/** Clears all per-user chat state (windows, messages, inbox, unread). */
function clearForAnonymous(): void {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  threadsRequestId += 1;
  rootStore.getState().resetChat();
}

/** Handles login/logout transitions by loading or clearing the current user's inbox. */
function handleSession(snapshot: SessionSnapshot): void {
  const key = `${snapshot.status}:${snapshot.user?.id ?? ''}`;
  if (key === lastSessionKey) return;
  lastSessionKey = key;
  if (snapshot.status === 'loading') return;
  if (snapshot.status === 'anonymous' || !snapshot.user) {
    clearForAnonymous();
    return;
  }
  void Promise.all([loadThreads(chatStore.getState().query), loadUnread()]);
}

/** Loads chat threads for the current query (server-side q search) and updates threads. */
export async function loadThreads(query: string = chatStore.getState().query): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  const requestId = ++threadsRequestId;
  const trimmed = query.trim();
  setState((current) => ({
    ...current,
    status: current.threads.length > 0 && current.status === 'ready' ? 'ready' : 'loading',
    error: null,
  }));
  try {
    const result = await api.chat.threads({
      limit: 100,
      page: 1,
      ...(trimmed ? { q: trimmed } : {}),
    });
    if (requestId !== threadsRequestId) return;
    setState((current) => ({
      ...current,
      status: 'ready',
      error: null,
      threads: result.data,
    }));
  } catch (error) {
    if (requestId !== threadsRequestId) return;
    setState((current) => ({
      ...current,
      status: 'error',
      error: chatErrorMessage(error),
    }));
  }
}

/** Refreshes the unread badge count from GET /chat/unread-count. */
export async function loadUnread(): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  try {
    const result = await api.chat.unreadCount();
    if (session.getSnapshot().status !== 'authenticated') return;
    setState({ unread: result.unread });
  } catch {
    // The badge is best-effort; inbox actions still surface errors.
  }
}

/** Refreshes the thread list and unread count for the current user. */
export async function refreshChat(): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  await Promise.all([loadThreads(chatStore.getState().query), loadUnread()]);
}

/** Updates the search text and reloads via GET /chat/threads?q= after a short debounce. */
export function setQuery(query: string): void {
  setState({ query });
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTimer = null;
    void loadThreads(chatStore.getState().query);
  }, 250);
}

/** Changes the Focused / Other tab (purely client-side split). */
export function setTab(tab: ChatTab): void {
  rootStore.getState().setChatTab(tab);
}

/** Opens the inbox, prompting login if the visitor is signed out. */
export function openChat(threadId?: string): void {
  startChat();
  const snapshot = session.getSnapshot();
  if (snapshot.status !== 'authenticated') {
    window.openAuthModal?.('login');
    return;
  }
  const id = threadId?.trim();
  if (id) {
    const cached = chatStore.getState().threads.find((thread) => thread.id === id);
    if (cached) {
      void openWindow(id);
      return;
    }
    void loadThreads(chatStore.getState().query).then(() => {
      const loaded = chatStore.getState().threads.find((thread) => thread.id === id);
      if (loaded) void openWindow(id);
      else setState({ inboxOpen: true });
    });
    return;
  }
  setState({ inboxOpen: true });
}

/** Closes every chat window and the inbox panel. */
export function closeChat(): void {
  setState({ inboxOpen: false, windows: [] });
}

/** Closes just the inbox panel, leaving any chat windows untouched. */
export function closeInbox(): void {
  setState({ inboxOpen: false });
}

/** Toggles the inbox panel, opening the login modal for guests. */
export function toggleInbox(): void {
  const snapshot = session.getSnapshot();
  if (snapshot.status !== 'authenticated') {
    window.openAuthModal?.('login');
    return;
  }
  const opening = !chatStore.getState().inboxOpen;
  setState((current) => ({
    ...current,
    inboxOpen: opening,
    windows: opening && window.innerWidth < 640 ? [] : current.windows,
  }));
  if (opening) void refreshChat();
}

/** Opens (or focuses) a chat window for one thread and marks it read. */
export function openWindow(threadId: string): void {
  if (session.getSnapshot().status !== 'authenticated') {
    window.openAuthModal?.('login');
    return;
  }
  const current = chatStore.getState();
  const thread = current.threads.find((item) => item.id === threadId);
  if (!thread) return;
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const existing = current.windows.filter((item) => item.id !== threadId);
  const windows = [...existing, { id: threadId, minimized: false }];
  const max = maxChatWindows(width);
  while (windows.length > max) windows.shift();
  setState({
    windows,
    inboxOpen: width < 640 ? false : current.inboxOpen,
  });
  void loadMessages(threadId);
  void markThreadRead(threadId);
}

/** Closes one chat window. */
export function closeWindow(threadId: string): void {
  setState((current) => ({
    ...current,
    windows: current.windows.filter((item) => item.id !== threadId),
  }));
}

/** Minimizes or restores one chat window; restoring refreshes read state. */
export function toggleMinimizeWindow(threadId: string): void {
  const current = chatStore.getState();
  const windowState = current.windows.find((item) => item.id === threadId);
  if (!windowState) return;
  const nextMinimized = !windowState.minimized;
  setState((current) => ({
    ...current,
    windows: current.windows.map((item) =>
      item.id === threadId ? { ...item, minimized: nextMinimized } : item,
    ),
  }));
  if (!nextMinimized) {
    void markThreadRead(threadId);
    if (chatStore.getState().messages[threadId]?.status !== 'ready') void loadMessages(threadId);
  }
}

/** Fetches every page of messages for one thread (oldest-first as returned by the API). */
async function fetchAllMessages(threadId: string): Promise<ChatMessageDto[]> {
  const pageSize = 100;
  const all: ChatMessageDto[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = await api.chat.messages(threadId, { limit: pageSize, page });
    all.push(...result.data);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
}

/** Loads the message history for one thread into the store. */
export async function loadMessages(threadId: string): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  setState((current) => ({
    ...current,
    messages: {
      ...current.messages,
      [threadId]: {
        status: 'loading',
        messages: current.messages[threadId]?.messages ?? [],
        error: null,
      },
    },
  }));
  try {
    const messages = await fetchAllMessages(threadId);
    if (session.getSnapshot().status !== 'authenticated') return;
    setState((current) => ({
      ...current,
      messages: {
        ...current.messages,
        [threadId]: { status: 'ready', messages, error: null },
      },
    }));
  } catch (error) {
    setState((current) => ({
      ...current,
      messages: {
        ...current.messages,
        [threadId]: {
          status: 'error',
          messages: current.messages[threadId]?.messages ?? [],
          error: chatErrorMessage(error),
        },
      },
    }));
  }
}

/** Marks a thread read through POST /chat/threads/:id/read and updates badges. */
export async function markThreadRead(threadId: string): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  try {
    const result = await api.chat.read(threadId);
    const thread = result.thread;
    setState((current) => {
      const previous = current.threads.find((item) => item.id === threadId);
      const exists = previous !== undefined;
      const threads = exists
        ? current.threads.map((item) => (item.id === threadId ? thread : item))
        : [thread, ...current.threads];
      return {
        ...current,
        threads: sortThreadsByRecent(threads),
        unread: Math.max(0, current.unread - (previous?.unreadCount ?? 0)),
      };
    });
    void loadUnread();
  } catch {
    // Opening a thread still works even if marking read fails; unread badge stays.
  }
}

/** Sends a message in one thread, appending it and updating the inbox preview. */
export async function sendMessage(threadId: string, text: string): Promise<boolean> {
  const trimmed = text.trim();
  if (!trimmed || session.getSnapshot().status !== 'authenticated') return false;
  setState((current) => ({
    ...current,
    sending: { ...current.sending, [threadId]: true },
    sendErrors: { ...current.sendErrors, [threadId]: null },
  }));
  try {
    const result = await api.chat.send(threadId, { text: trimmed });
    const message = result.message;
    setState((current) => {
      const thread = current.threads.find((item) => item.id === threadId);
      if (!thread) {
        return {
          ...current,
          sending: { ...current.sending, [threadId]: false },
          sendErrors: { ...current.sendErrors, [threadId]: null },
        };
      }
      const updatedThread: ChatThreadDto = {
        ...thread,
        lastMessage: message,
        lastMessageAt: message.createdAt,
        unreadCount: 0,
      };
      const messagesState = current.messages[threadId] ?? {
        status: 'ready' as const,
        messages: [],
        error: null,
      };
      return {
        ...current,
        threads: sortThreadsByRecent([
          updatedThread,
          ...current.threads.filter((item) => item.id !== threadId),
        ]),
        messages: {
          ...current.messages,
          [threadId]: {
            status: 'ready',
            messages: [...messagesState.messages, message],
            error: null,
          },
        },
        sending: { ...current.sending, [threadId]: false },
        sendErrors: { ...current.sendErrors, [threadId]: null },
      };
    });
    void loadUnread();
    return true;
  } catch (error) {
    setState((current) => ({
      ...current,
      sending: { ...current.sending, [threadId]: false },
      sendErrors: { ...current.sendErrors, [threadId]: chatErrorMessage(error) },
    }));
    return false;
  }
}

/** Marks every unread conversation read via the chat API. */
export async function markAllRead(): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') return;
  const unreadThreads = chatStore.getState().threads.filter((thread) => thread.unreadCount > 0);
  if (unreadThreads.length === 0) {
    window.showToast?.('No unread conversations');
    return;
  }
  await Promise.all(unreadThreads.map((thread) => api.chat.read(thread.id).catch(() => null)));
  setState((current) => ({
    ...current,
    threads: current.threads.map((thread) => ({ ...thread, unreadCount: 0 })),
    unread: 0,
  }));
  void loadUnread();
  window.showToast?.('All conversations marked as read');
}

/** Stops the internal unread/timer helpers (used by tests or cleanup). */
export function stopSearchTimer(): void {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
}

/** Starts the legacy bridge and session subscription; safe to call repeatedly. */
export function startChat(): void {
  if (started) return;
  started = true;
  const snapshot = session.getSnapshot();
  lastSessionKey = `${snapshot.status}:${snapshot.user?.id ?? ''}`;
  session.subscribe(handleSession);
  if (snapshot.status === 'authenticated') void refreshChat();
}

/** Starts a conversation about an API resume id from a legacy "Message" button. */
export async function startChatFromResume(resumeId: string): Promise<void> {
  const snapshot = session.getSnapshot();
  if (snapshot.status !== 'authenticated' || snapshot.user?.role !== 'EMPLOYER') {
    window.openAuthModal?.('login', 'employer');
    return;
  }
  try {
    const result = await api.chat.start({ resumeId });
    const thread = result.thread;
    setState((current) => ({
      ...current,
      threads: sortThreadsByRecent([thread, ...current.threads.filter((item) => item.id !== thread.id)]),
      inboxOpen: true,
    }));
    void openWindow(thread.id);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') {
      window.showToast?.('This conversation can be started once the Talent Board is connected to the API.');
      return;
    }
    window.showToast?.(chatErrorMessage(error));
  }
}

export { threadIsOther };
