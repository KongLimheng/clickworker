/** React subscription hook for the root store's chat slice. */
import { useStore } from 'zustand';

import { rootStore } from '../state/root';

/** Returns the latest chat snapshot and re-renders when it changes. */
export function useChat() {
  return useStore(rootStore, (state) => state.chat);
}
