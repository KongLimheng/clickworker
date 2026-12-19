/** Pure formatting and tab-splitting helpers for the API-backed messaging dock. */
import type { ChatMessageDto, ChatThreadDto, UserRole } from '@repo/contracts';

export interface ChatViewer {
  id: string;
  role: UserRole;
}

/** Name of the person/company on the other side of a thread for this viewer. */
export function chatOtherName(thread: ChatThreadDto, viewer: ChatViewer): string {
  if (viewer.role === 'EMPLOYER') return thread.seekerName || 'Job Seeker';
  return thread.companyName || thread.contactName || 'Employer';
}

/** First letters of a display name for avatar tiles. */
export function chatInitials(name: string): string {
  return (
    name
      .replace(/\(.*?\)|Co\.,?|Ltd\.?|&/gi, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  );
}

/**
 * Focused / Other rule (client-side, documented):
 * Other = the viewer sent the last message and there are no unread replies
 * (waiting on the other person). Everything else — unread replies, a reply
 * from the other person last, or a new empty thread — is Focused.
 */
export function threadIsOther(thread: ChatThreadDto, viewerId: string): boolean {
  return thread.unreadCount === 0 && thread.lastMessage !== null && thread.lastMessage.senderId === viewerId;
}

/** Splits API threads into the Focused and Other inbox tabs. */
export function splitThreadsByTab(
  threads: readonly ChatThreadDto[],
  viewerId: string,
): { focused: ChatThreadDto[]; other: ChatThreadDto[] } {
  const focused: ChatThreadDto[] = [];
  const other: ChatThreadDto[] = [];
  for (const thread of threads) {
    if (threadIsOther(thread, viewerId)) other.push(thread);
    else focused.push(thread);
  }
  return { focused, other };
}

/** One-line inbox preview for a thread row. */
export function threadPreview(thread: ChatThreadDto, viewer: ChatViewer): string {
  const last = thread.lastMessage;
  if (!last) return thread.resumeHeadline ? `Re: ${thread.resumeHeadline}` : 'No messages yet';
  const who = last.senderId === viewer.id ? 'You' : (chatOtherName(thread, viewer).split(/\s+/)[0] ?? 'Them');
  return `${who}: ${last.text.replace(/\s+/g, ' ').trim()}`;
}

/** Formats a thread timestamp as a short inbox time or date. */
export function formatThreadTime(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const date = new Date(time);
  const current = new Date(now);
  if (date.toDateString() === current.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** Formats a message clock time (hours and minutes). */
export function formatMessageTime(iso: string): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Day group key used to separate messages by calendar day. */
export function messageDayKey(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? '' : new Date(time).toDateString();
}

/** Label for a message day separator: Today, Yesterday, or a short date. */
export function formatDayLabel(iso: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const date = new Date(time);
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

/** How many chat windows fit next to the inbox at a given viewport width. */
export function maxChatWindows(viewportWidth: number): number {
  if (viewportWidth < 640) return 1;
  return Math.max(1, Math.min(3, Math.floor((viewportWidth - 288 - 48) / 348)));
}

/** Compact unread count for badges (1-9, then 9+). */
export function unreadBadgeText(unread: number): string {
  return unread > 9 ? '9+' : String(Math.max(0, unread));
}

/** Sorts threads by most recent message, newest first. */
export function sortThreadsByRecent(threads: readonly ChatThreadDto[]): ChatThreadDto[] {
  return [...threads].sort((left, right) => {
    const leftTime = Date.parse(left.lastMessageAt ?? left.createdAt);
    const rightTime = Date.parse(right.lastMessageAt ?? right.createdAt);
    return rightTime - leftTime;
  });
}

/** Groups messages into ordered day buckets for rendering separators. */
export function groupMessagesByDay(messages: readonly ChatMessageDto[]): Array<{
  day: string;
  messages: ChatMessageDto[];
}> {
  const groups: Array<{ day: string; messages: ChatMessageDto[] }> = [];
  for (const message of messages) {
    const day = messageDayKey(message.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(message);
    else groups.push({ day, messages: [message] });
  }
  return groups;
}

export interface EscapeWindow {
  id: string;
  minimized: boolean;
}

export type DockEscapeAction =
  | { type: 'minimize-window'; windowId: string }
  | { type: 'close-window'; windowId: string }
  | { type: 'close-inbox' }
  | { type: 'none' };

/**
 * Decides what Escape should do in the messaging dock:
 * 1. ignore while another modal dialog is open;
 * 2. minimize the topmost expanded chat window;
 * 3. otherwise close the topmost minimized chat window;
 * 4. otherwise close the inbox panel;
 * 5. otherwise do nothing.
 */
export function resolveDockEscape(input: {
  windows: readonly EscapeWindow[];
  inboxOpen: boolean;
  otherDialogOpen: boolean;
}): DockEscapeAction {
  if (input.otherDialogOpen) return { type: 'none' };
  for (let index = input.windows.length - 1; index >= 0; index -= 1) {
    const candidate = input.windows[index];
    if (candidate && !candidate.minimized) {
      return { type: 'minimize-window', windowId: candidate.id };
    }
  }
  for (let index = input.windows.length - 1; index >= 0; index -= 1) {
    const candidate = input.windows[index];
    if (candidate) return { type: 'close-window', windowId: candidate.id };
  }
  if (input.inboxOpen) return { type: 'close-inbox' };
  return { type: 'none' };
}
