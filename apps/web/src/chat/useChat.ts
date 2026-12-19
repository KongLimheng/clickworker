/** React subscription hook for the API-backed messaging dock store. */
import { useSyncExternalStore } from 'react';

import { getChatState, subscribeChat } from './store';

/** Returns the latest chat snapshot and re-renders when it changes. */
export function useChat() {
  return useSyncExternalStore(subscribeChat, getChatState, getChatState);
}
