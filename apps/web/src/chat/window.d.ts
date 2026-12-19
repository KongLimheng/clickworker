/** Legacy globals kept for remaining pre-Slice-3/5 screens. */
export {};

declare global {
  interface Window {
    openChat?: (threadId?: string) => void;
    closeChat?: () => void;
    renderChatBadge?: () => void;
    startChatWithResume?: (resumeId: string) => void;
  }
}
