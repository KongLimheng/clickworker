/** React subscription hook for the Zustand API-backed messaging dock store. */
import { useStore } from 'zustand';

import { chatStore } from './store';

/** Returns the latest chat snapshot and re-renders when it changes. */
export function useChat() {
  return useStore(chatStore);
}
