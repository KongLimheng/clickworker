/** API-backed messaging dock slice for the root store. */
import type { ChatMessageDto, ChatThreadDto } from '@repo/contracts';
import type { RootSliceSet } from './sliceTypes';

export type ChatTab = 'focused' | 'other';

export interface ChatMessagesState {
  status: 'loading' | 'ready' | 'error';
  messages: ChatMessageDto[];
  error: string | null;
}

export interface ChatWindowState {
  id: string;
  minimized: boolean;
}

export interface ChatState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  threads: ChatThreadDto[];
  query: string;
  tab: ChatTab;
  unread: number;
  inboxOpen: boolean;
  windows: ChatWindowState[];
  messages: Record<string, ChatMessagesState>;
  sending: Record<string, boolean>;
  sendErrors: Record<string, string | null>;
}

export type ChatStateUpdate = Partial<ChatState> | ((current: ChatState) => ChatState);

export const initialChatState: ChatState = {
  status: 'idle',
  error: null,
  threads: [],
  query: '',
  tab: 'focused',
  unread: 0,
  inboxOpen: false,
  windows: [],
  messages: {},
  sending: {},
  sendErrors: {},
};

export interface ChatSlice {
  chat: ChatState;
  setChat: (update: ChatStateUpdate) => void;
  setChatTab: (tab: ChatTab) => void;
  resetChat: () => void;
}

export function createChatSlice(set: RootSliceSet): ChatSlice {
  return {
    chat: initialChatState,
    setChat: (update) =>
      set((state) => ({
        chat: typeof update === 'function' ? update(state.chat) : { ...state.chat, ...update },
      })),
    setChatTab: (tab) => set((state) => ({ chat: { ...state.chat, tab } })),
    resetChat: () => set({ chat: { ...initialChatState } }),
  };
}
