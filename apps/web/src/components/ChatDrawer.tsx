import { inline } from '../legacy/inline';

export default function ChatDrawer() {
  return (
    <div id="chat-drawer" className="fixed inset-0 z-50 hidden justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
        <div className="p-4 bg-cwNavy text-white flex items-center gap-3">
          <button
            id="chat-back"
            type="button"
            onClick={inline('openChat()')}
            className="hidden w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 items-center justify-center shrink-0"
            title="Back to messages"
          >
            <i className="fa-solid fa-arrow-left" />
          </button>
          <div className="min-w-0 flex-1">
            <h3 id="chat-title" className="font-display font-extrabold text-base truncate">
              Messages
            </h3>
            <p id="chat-subtitle" className="text-[11px] text-slate-300 truncate" />
          </div>
          <button
            type="button"
            onClick={inline('closeChat()')}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div id="chat-body" className="flex-1 overflow-y-auto bg-slate-50 p-4 space-y-2" />
        <form
          id="chat-form"
          onSubmit={inline('sendChatMessage(event)')}
          className="hidden p-3 bg-white border-t border-slate-200 gap-2"
        >
          <input
            id="chat-input"
            autoComplete="off"
            required
            maxLength={1000}
            placeholder="Write a message..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold"
          >
            <i className="fa-solid fa-paper-plane" />
            <span className="sr-only">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
