/** Compatibility bridge exposing legacy chat globals backed by the React API dock. */
import {
  closeChat as closeChatStore,
  openChat as openChatStore,
  refreshChat,
  startChat,
  startChatFromResume,
} from './store';

let installed = false;

/** Installs openChat/closeChat/renderChatBadge/startChatWithResume for legacy screens. */
export function installLegacyChatBridge(): void {
  if (installed) return;
  installed = true;
  startChat();
  window.openChat = (threadId?: string) => openChatStore(typeof threadId === 'string' ? threadId : undefined);
  window.closeChat = () => closeChatStore();
  window.renderChatBadge = () => {
    void refreshChat();
  };
  window.startChatWithResume = (resumeId: string) => {
    void startChatFromResume(String(resumeId));
  };
}
