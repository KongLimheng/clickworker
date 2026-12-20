import { describe, expect, it } from 'vitest';

import { chatMessageDto, chatThreadDto } from '../test/fixtures';
import {
  chatInitials,
  chatOtherName,
  formatThreadTime,
  groupMessagesByDay,
  maxChatWindows,
  resolveDockEscape,
  sortThreadsByRecent,
  splitThreadsByTab,
  threadIsOther,
  threadPreview,
  unreadBadgeText,
} from './format';

describe('chat dock helpers', () => {
  it('splits threads into Focused and Other using the documented client-side rule', () => {
    const viewerId = 'seeker-1';
    const lastFromMe = chatThreadDto({
      id: 'other-thread',
      unreadCount: 0,
      lastMessage: chatMessageDto({ senderId: viewerId }),
    });
    const unreadReply = chatThreadDto({
      id: 'focused-unread',
      unreadCount: 2,
      lastMessage: chatMessageDto({ senderId: 'employer-1' }),
    });
    const lastFromOther = chatThreadDto({
      id: 'focused-reply',
      unreadCount: 0,
      lastMessage: chatMessageDto({ senderId: 'employer-1' }),
    });
    const emptyThread = chatThreadDto({ id: 'focused-empty', lastMessage: null, unreadCount: 0 });

    expect(threadIsOther(lastFromMe, viewerId)).toBe(true);
    expect(threadIsOther(unreadReply, viewerId)).toBe(false);
    expect(threadIsOther(lastFromOther, viewerId)).toBe(false);
    expect(threadIsOther(emptyThread, viewerId)).toBe(false);

    const { focused, other } = splitThreadsByTab(
      [lastFromMe, unreadReply, lastFromOther, emptyThread],
      viewerId,
    );
    expect(other.map((thread) => thread.id)).toEqual(['other-thread']);
    expect(focused.map((thread) => thread.id)).toEqual(['focused-unread', 'focused-reply', 'focused-empty']);
  });

  it('picks the right other-party name, initials and preview for each role', () => {
    const thread = chatThreadDto();
    expect(chatOtherName(thread, { id: 'seeker-1', role: 'SEEKER' })).toBe('Angkor Tech Solutions');
    expect(chatOtherName(thread, { id: 'employer-1', role: 'EMPLOYER' })).toBe('Sokha Chan');
    expect(chatInitials('Angkor Tech Solutions')).toBe('AT');
    const viewer = { id: 'employer-1', role: 'EMPLOYER' as const };
    expect(threadPreview(thread, viewer)).toBe('Sokha: Hello, I am interested in the role.');
    expect(threadPreview(chatThreadDto({ lastMessage: null }), viewer)).toBe(
      'Re: Senior Marketing Specialist',
    );
  });

  it('formats times, badges and window limits predictably', () => {
    expect(formatThreadTime(null)).toBe('');
    expect(formatThreadTime('not-a-date')).toBe('');
    expect(unreadBadgeText(0)).toBe('0');
    expect(unreadBadgeText(9)).toBe('9');
    expect(unreadBadgeText(12)).toBe('9+');
    expect(maxChatWindows(500)).toBe(1);
    expect(maxChatWindows(1280)).toBe(2);
    expect(maxChatWindows(1920)).toBe(3);
  });

  it('sorts threads by recent activity and groups messages by day', () => {
    const older = chatThreadDto({ id: 'older', lastMessageAt: '2026-01-01T00:00:00.000Z' });
    const newer = chatThreadDto({ id: 'newer', lastMessageAt: '2026-01-03T00:00:00.000Z' });
    expect(sortThreadsByRecent([older, newer]).map((thread) => thread.id)).toEqual(['newer', 'older']);

    const groups = groupMessagesByDay([
      chatMessageDto({ id: 'a', createdAt: '2026-01-01T10:00:00.000Z' }),
      chatMessageDto({ id: 'b', createdAt: '2026-01-01T11:00:00.000Z' }),
      chatMessageDto({ id: 'c', createdAt: '2026-01-02T09:00:00.000Z' }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.messages).toHaveLength(2);
    expect(groups[1]?.messages).toHaveLength(1);
  });
});

describe('messaging dock Escape rule', () => {
  it('ignores Escape while another modal dialog is open', () => {
    expect(
      resolveDockEscape({
        windows: [{ id: 'w1', minimized: false }],
        inboxOpen: true,
        otherDialogOpen: true,
      }),
    ).toEqual({ type: 'none' });
  });

  it('minimizes the topmost expanded chat window first', () => {
    expect(
      resolveDockEscape({
        windows: [
          { id: 'w1', minimized: false },
          { id: 'w2', minimized: false },
          { id: 'w3', minimized: true },
        ],
        inboxOpen: true,
        otherDialogOpen: false,
      }),
    ).toEqual({ type: 'minimize-window', windowId: 'w2' });
  });

  it('closes a minimized window when no window is expanded', () => {
    expect(
      resolveDockEscape({
        windows: [
          { id: 'w1', minimized: true },
          { id: 'w2', minimized: true },
        ],
        inboxOpen: true,
        otherDialogOpen: false,
      }),
    ).toEqual({ type: 'close-window', windowId: 'w2' });
  });

  it('closes the inbox when no chat windows remain, else does nothing', () => {
    expect(resolveDockEscape({ windows: [], inboxOpen: true, otherDialogOpen: false })).toEqual({
      type: 'close-inbox',
    });
    expect(resolveDockEscape({ windows: [], inboxOpen: false, otherDialogOpen: false })).toEqual({
      type: 'none',
    });
  });
});
