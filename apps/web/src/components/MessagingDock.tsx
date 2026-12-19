import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { ChatThreadDto } from '@repo/contracts';

import { useSession } from '../auth/useSession';
import { session } from '../auth/session';
import {
  chatInitials,
  chatOtherName,
  formatDayLabel,
  formatMessageTime,
  formatThreadTime,
  groupMessagesByDay,
  resolveDockEscape,
  splitThreadsByTab,
  threadPreview,
  unreadBadgeText,
  type ChatViewer,
} from '../chat/format';
import {
  closeInbox,
  closeWindow,
  getChatState,
  loadMessages,
  markAllRead,
  openWindow,
  refreshChat,
  sendMessage,
  setQuery,
  setTab,
  startChat,
  toggleInbox,
  toggleMinimizeWindow,
} from '../chat/store';
import { useChat } from '../chat/useChat';

const AVATAR_TONES = ['bg-cwBlue', 'bg-cwRed', 'bg-emerald-600', 'bg-violet-600', 'bg-amber-600'];

/** Selectors for modal dialogs / drawers that own Escape while they are open. */
const OPEN_DIALOG_SELECTOR = [
  '[role="dialog"]',
  '#auth-modal',
  '#job-modal',
  '#job-split',
  '#resume-modal',
  '#resume-detail-modal',
  '#applications-drawer',
  '#post-job-modal',
  '#dash-root',
  '#pay-modal',
  '#postjob-ad',
].join(', ');

/** True when a visible modal dialog/drawer other than the messaging dock is open. */
function hasOpenDialog(): boolean {
  for (const element of document.querySelectorAll<HTMLElement>(OPEN_DIALOG_SELECTOR)) {
    if (element.closest('.hidden')) continue;
    if (element.getClientRects().length > 0) return true;
  }
  return false;
}

/** Deterministic avatar color for a display name. */
function avatarTone(name: string): string {
  const code = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return AVATAR_TONES[code % AVATAR_TONES.length] ?? 'bg-cwBlue';
}

/** Small initials avatar used in the inbox, windows and message list. */
function Avatar({ name, size = 'w-10 h-10 text-xs' }: { name: string; size?: string }) {
  return (
    <span
      className={`${size} ${avatarTone(name)} rounded-full text-white font-display font-extrabold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {chatInitials(name)}
    </span>
  );
}

/** One minimizable chat window with message list, composer and mark-read. */
function ChatWindow({
  thread,
  viewer,
  minimized,
}: {
  thread: ChatThreadDto;
  viewer: ChatViewer;
  minimized: boolean;
}) {
  const state = useChat();
  const messagesState = state.messages[thread.id];
  const messages = messagesState?.messages ?? [];
  const status = messagesState?.status ?? 'loading';
  const sending = state.sending[thread.id] === true;
  const sendError = state.sendErrors[thread.id] ?? null;
  const otherName = chatOtherName(thread, viewer);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (minimized) return;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length, minimized, status]);

  useEffect(() => {
    if (!minimized) inputRef.current?.focus();
  }, [minimized]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || !draft.trim()) return;
    const sent = await sendMessage(thread.id, draft);
    if (sent) setDraft('');
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!sending && draft.trim()) {
        void sendMessage(thread.id, draft).then((sent) => {
          if (sent) setDraft('');
        });
      }
    }
  };

  const groups = groupMessagesByDay(messages);

  return (
    <section
      className={`msg-win ${minimized ? 'msg-win-min' : ''} pointer-events-auto w-[21rem] h-[30rem] max-h-[calc(100vh-1rem)] bg-white border border-slate-300 rounded-t-xl shadow-2xl flex flex-col overflow-hidden`}
      aria-label={`Chat with ${otherName}`}
      aria-keyshortcuts="Escape"
    >
      <header className="flex items-center gap-2.5 px-3 py-2.5 border-b border-slate-200 shrink-0">
        <Avatar name={otherName} size="w-9 h-9 text-xs" />
        <button
          type="button"
          onClick={() => toggleMinimizeWindow(thread.id)}
          aria-expanded={!minimized}
          className="min-w-0 flex-1 text-left"
        >
          <span className="block text-sm font-bold text-slate-900 truncate">{otherName}</span>
          <span className="block text-[11px] text-slate-500 truncate">
            {thread.resumeHeadline ? `Re: ${thread.resumeHeadline}` : 'Conversation'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => toggleMinimizeWindow(thread.id)}
          className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center"
          title={minimized ? 'Maximize' : 'Minimize'}
          aria-label={minimized ? 'Maximize chat' : 'Minimize chat'}
        >
          <i className={`fa-solid ${minimized ? 'fa-chevron-up' : 'fa-chevron-down'} text-xs`} />
        </button>
        <button
          type="button"
          onClick={() => closeWindow(thread.id)}
          className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center"
          title="Close"
          aria-label="Close chat"
        >
          <i className="fa-solid fa-xmark" />
        </button>
      </header>

      <div className={`${minimized ? 'hidden' : 'flex'} flex-1 min-h-0 flex-col`}>
        <div ref={listRef} className="flex-1 overflow-y-auto px-3 pb-3">
          {status === 'loading' && messages.length === 0 ? (
            <div role="status" className="p-6 text-center text-xs text-slate-500">
              <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-1.5" />
              Loading messages…
            </div>
          ) : null}
          {status === 'error' ? (
            <div
              role="alert"
              className="m-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-cwRed"
            >
              <p>{messagesState?.error ?? 'Could not load messages.'}</p>
              <button
                type="button"
                onClick={() => void loadMessages(thread.id)}
                className="mt-2 px-3 py-1.5 rounded-lg bg-white border border-red-200 font-bold"
              >
                Try again
              </button>
            </div>
          ) : null}
          {status === 'ready' && messages.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Say hello and describe the role you have in mind.
            </div>
          ) : null}
          {groups.map((group) => (
            <div key={group.day}>
              <div className="flex items-center gap-3 mt-4 text-[10px] font-bold tracking-widest text-slate-500">
                <span className="flex-1 h-px bg-slate-200" />
                {formatDayLabel(group.messages[0]?.createdAt ?? '')}
                <span className="flex-1 h-px bg-slate-200" />
              </div>
              {group.messages.map((message) => {
                const mine = message.senderId === viewer.id;
                return (
                  <div key={message.id} className={`flex gap-2.5 mt-3.5 ${mine ? 'flex-row-reverse' : ''}`}>
                    {!mine ? <Avatar name={otherName} size="w-8 h-8 text-[10px]" /> : null}
                    <div className={`min-w-0 max-w-[82%] ${mine ? 'text-right' : ''}`}>
                      <div className="text-[11px] text-slate-500">
                        <b className="text-slate-800">{mine ? 'You' : otherName}</b> •{' '}
                        {formatMessageTime(message.createdAt)}
                      </div>
                      <div
                        className={`mt-1 inline-block px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words text-left ${
                          mine
                            ? 'bg-cwBlue text-white rounded-br-md'
                            : 'bg-slate-100 text-slate-800 rounded-bl-md'
                        }`}
                      >
                        {message.text}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="border-t border-slate-200 p-2.5 shrink-0"
        >
          {sendError ? (
            <div
              role="alert"
              className="mb-2 rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] font-semibold text-cwRed"
            >
              {sendError}
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <label htmlFor={`msg-input-${thread.id}`} className="sr-only">
              Message {otherName}
            </label>
            <textarea
              ref={inputRef}
              id={`msg-input-${thread.id}`}
              rows={2}
              maxLength={4000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write a message..."
              className="flex-1 resize-none rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="px-3.5 h-10 rounded-xl bg-cwBlue hover:bg-cwBlueDark disabled:opacity-50 text-white text-sm font-bold shrink-0"
              aria-label="Send message"
            >
              <i className={`fa-solid ${sending ? 'fa-circle-notch fa-spin' : 'fa-paper-plane'}`} />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

/** LinkedIn-style docked messaging inbox + minimizable chat windows (API-backed). */
export default function MessagingDock() {
  const sessionState = useSession();
  const state = useChat();
  const user = sessionState.user;

  useEffect(() => {
    startChat();
  }, []);

  useEffect(() => {
    const visible = sessionState.status === 'authenticated';
    document.body.classList.toggle('msg-on', visible);
    return () => document.body.classList.remove('msg-on');
  }, [sessionState.status]);

  useEffect(() => {
    if (sessionState.status !== 'authenticated') return undefined;
    const onFocus = () => {
      if (session.getSnapshot().status === 'authenticated') void refreshChat();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [sessionState.status]);

  useEffect(() => {
    if (sessionState.status !== 'authenticated') return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const current = getChatState();
      const otherDialogOpen = hasOpenDialog();
      const action = resolveDockEscape({
        windows: current.windows,
        inboxOpen: current.inboxOpen,
        otherDialogOpen,
      });
      if (action.type === 'none') return;
      event.preventDefault();
      if (action.type === 'minimize-window') toggleMinimizeWindow(action.windowId);
      else if (action.type === 'close-window') closeWindow(action.windowId);
      else closeInbox();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [sessionState.status]);

  if (sessionState.status !== 'authenticated' || !user) return null;

  const viewer: ChatViewer = { id: user.id, role: user.role };
  const displayName =
    user.role === 'EMPLOYER'
      ? (user.companyName ?? user.contactName ?? user.name ?? 'Employer')
      : (user.name ?? 'User');
  const { focused, other } = splitThreadsByTab(state.threads, user.id);
  const visibleThreads = state.tab === 'focused' ? focused : other;
  const unread = state.unread;
  const showListLoading = state.status === 'loading' && state.threads.length === 0;

  const composeHint = () => {
    const message =
      user.role === 'EMPLOYER'
        ? 'To start a conversation, open a resume on the Talent Board and click Message.'
        : 'Employers start conversations from your published resume. Their messages appear here.';
    window.showToast?.(message);
  };

  return (
    <div
      id="msg-dock"
      className={`fixed bottom-0 right-4 z-[45] flex items-end gap-3 pointer-events-none ${
        state.inboxOpen ? 'msg-inbox-open' : ''
      }`}
      aria-label="Messaging dock"
    >
      <div id="msg-windows" className="flex items-end gap-3">
        {state.windows.map((windowItem) => {
          const thread = state.threads.find((item) => item.id === windowItem.id);
          if (!thread) return null;
          return (
            <ChatWindow
              key={windowItem.id}
              thread={thread}
              viewer={viewer}
              minimized={windowItem.minimized}
            />
          );
        })}
      </div>

      <section
        id="msg-inbox"
        className="pointer-events-auto w-[18rem] max-w-[calc(100vw-1rem)] bg-white border border-slate-300 rounded-t-xl shadow-2xl overflow-hidden"
        aria-label="Messaging"
        aria-keyshortcuts="Escape"
      >
        <header className="flex items-center gap-2.5 px-3 py-2.5">
          <button
            type="button"
            onClick={() => toggleInbox()}
            aria-expanded={state.inboxOpen}
            aria-controls="msg-inbox-panel"
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left select-none rounded-lg hover:bg-slate-50 px-1 py-0.5"
          >
            <span className="relative shrink-0">
              <Avatar name={displayName} size="w-8 h-8 text-[10px]" />
              <span
                id="msg-badge"
                className={`absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-cwRed text-white text-[10px] font-bold items-center justify-center ${
                  unread > 0 ? 'inline-flex' : 'hidden'
                }`}
                aria-label={`${unread} unread messages`}
              >
                {unreadBadgeText(unread)}
              </span>
            </span>
            <span className="flex-1 text-sm font-bold text-slate-900">Messaging</span>
          </button>
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
            title="Mark all as read"
            aria-label="Mark all as read"
          >
            <i className="fa-solid fa-check-double text-xs" />
          </button>
          <button
            type="button"
            onClick={() => composeHint()}
            className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
            title="New message"
            aria-label="New message"
          >
            <i className="fa-regular fa-pen-to-square text-xs" />
          </button>
          <button
            type="button"
            onClick={() => toggleInbox()}
            className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0"
            title={state.inboxOpen ? 'Collapse messaging' : 'Expand messaging'}
            aria-label={state.inboxOpen ? 'Collapse messaging' : 'Expand messaging'}
            aria-expanded={state.inboxOpen}
            aria-controls="msg-inbox-panel"
          >
            <i className={`fa-solid ${state.inboxOpen ? 'fa-chevron-down' : 'fa-chevron-up'} text-xs`} />
          </button>
        </header>

        <div id="msg-inbox-panel" className={state.inboxOpen ? 'border-t border-slate-200' : 'hidden'}>
          <div className="p-2.5">
            <label className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-500">
              <i className="fa-solid fa-magnifying-glass text-xs" aria-hidden="true" />
              <span className="sr-only">Search conversations</span>
              <input
                id="msg-search"
                type="search"
                autoComplete="off"
                value={state.query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search messages"
                className="flex-1 min-w-0 bg-transparent outline-none text-slate-800 placeholder-slate-500"
              />
            </label>
          </div>
          <div
            role="tablist"
            aria-label="Conversation tabs"
            className="grid grid-cols-2 border-b border-slate-200 text-sm font-bold text-center"
          >
            <button
              type="button"
              role="tab"
              id="msg-tab-focused"
              aria-selected={state.tab === 'focused'}
              onClick={() => setTab('focused')}
              className={`py-2.5 border-b-2 transition ${
                state.tab === 'focused'
                  ? 'text-cwBlue border-cwBlue'
                  : 'text-slate-600 border-transparent hover:bg-slate-50'
              }`}
            >
              Focused
            </button>
            <button
              type="button"
              role="tab"
              id="msg-tab-other"
              aria-selected={state.tab === 'other'}
              onClick={() => setTab('other')}
              className={`py-2.5 border-b-2 transition ${
                state.tab === 'other'
                  ? 'text-cwBlue border-cwBlue'
                  : 'text-slate-600 border-transparent hover:bg-slate-50'
              }`}
            >
              Other
            </button>
          </div>

          <div
            id="msg-list"
            role="tabpanel"
            aria-labelledby={state.tab === 'focused' ? 'msg-tab-focused' : 'msg-tab-other'}
            className="overflow-y-auto"
            style={{ height: 'min(24rem, calc(100vh - 13rem))' }}
          >
            {showListLoading ? (
              <div role="status" className="p-8 text-center text-sm text-slate-500">
                <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-1.5" />
                Loading conversations…
              </div>
            ) : null}
            {state.status === 'error' ? (
              <div role="alert" className="p-5 text-center text-sm text-slate-600">
                <p className="font-semibold text-cwRed">
                  Could not load conversations{state.error ? `: ${state.error}` : '.'}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshChat()}
                  className="mt-3 px-4 py-2 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-xs font-bold"
                >
                  Try again
                </button>
              </div>
            ) : null}
            {state.status !== 'error' && !showListLoading && visibleThreads.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {state.query.trim()
                  ? 'No conversations match your search.'
                  : state.tab === 'other'
                    ? 'Conversations where you sent the last message appear here.'
                    : user.role === 'EMPLOYER'
                      ? 'No conversations yet. Open the Talent Board and click Message on a resume to start one.'
                      : 'No messages yet. When an employer messages you about a resume, the conversation appears here.'}
              </div>
            ) : null}
            {visibleThreads.map((thread) => {
              const otherName = chatOtherName(thread, viewer);
              const open = state.windows.some((item) => item.id === thread.id);
              const unreadCount = thread.unreadCount;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => openWindow(thread.id)}
                  className={`w-full text-left flex gap-3 px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition ${
                    open ? 'bg-blue-50' : ''
                  }`}
                  aria-label={`Open conversation with ${otherName}`}
                >
                  <Avatar name={otherName} size="w-12 h-12 text-xs" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm ${
                          unreadCount > 0 ? 'font-extrabold' : 'font-semibold'
                        } text-slate-900 truncate`}
                      >
                        {otherName}
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {formatThreadTime(thread.lastMessageAt)}
                      </span>
                    </span>
                    <span
                      className={`block text-xs msg-clamp mt-0.5 ${
                        unreadCount > 0 ? 'text-slate-900 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {threadPreview(thread, viewer)}
                    </span>
                    {thread.resumeHeadline ? (
                      <span className="block text-[11px] text-slate-400 truncate">
                        Re: {thread.resumeHeadline}
                      </span>
                    ) : null}
                  </span>
                  {unreadCount > 0 ? (
                    <span
                      className="self-center min-w-[1.25rem] h-5 px-1 rounded-full bg-cwRed text-white text-[11px] font-bold inline-flex items-center justify-center"
                      aria-label={`${unreadCount} unread`}
                    >
                      {unreadBadgeText(unreadCount)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
