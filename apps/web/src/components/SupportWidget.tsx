import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {
  SUPPORT_GREETING_DELAY_MS,
  SUPPORT_STATE_KEY,
  parseSupportState,
  searchSupportTopics,
  serializeSupportState,
  supportReply,
  type SupportReadState,
} from '../support/logic';

interface SupportMessage {
  id: string;
  role: 'user' | 'help';
  text: string;
}

/** Loads the support widget read state from localStorage safely. */
function loadSupportState(): SupportReadState {
  try {
    return parseSupportState(window.localStorage.getItem(SUPPORT_STATE_KEY));
  } catch {
    return { greetDismissed: false, hasOpened: false };
  }
}

/** Frontend-only help/FAQ support widget with a greeting popover and canned replies. */
export default function SupportWidget() {
  const [readState, setReadState] = useState<SupportReadState>(() => loadSupportState());
  const [greetOpen, setGreetOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const messageCounter = useRef(0);

  const persist = (next: SupportReadState) => {
    setReadState(next);
    try {
      window.localStorage.setItem(SUPPORT_STATE_KEY, serializeSupportState(next));
    } catch {
      // Private browsing can block localStorage; the widget still works for this page.
    }
  };

  useEffect(() => {
    if (readState.greetDismissed) return undefined;
    const timer = window.setTimeout(() => setGreetOpen(true), SUPPORT_GREETING_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [readState.greetDismissed]);

  useEffect(() => {
    if (!panelOpen && !greetOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (panelOpen) {
        setPanelOpen(false);
        buttonRef.current?.focus();
      } else {
        setGreetOpen(false);
        persist({ ...readState, greetDismissed: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, greetOpen, readState]);

  useEffect(() => {
    if (!panelOpen) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [panelOpen]);

  useEffect(() => {
    const box = messagesRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages.length, panelOpen]);

  const openPanel = (focusInput = false) => {
    setGreetOpen(false);
    setPanelOpen(true);
    if (!readState.hasOpened || !readState.greetDismissed) {
      persist({ greetDismissed: true, hasOpened: true });
    }
    if (focusInput) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const dismissGreeting = () => {
    setGreetOpen(false);
    persist({ ...readState, greetDismissed: true });
  };

  const closePanel = () => {
    setPanelOpen(false);
    buttonRef.current?.focus();
  };

  const ask = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const reply = supportReply(text);
    messageCounter.current += 1;
    const base = messageCounter.current;
    setMessages((current) => [
      ...current,
      { id: `u-${base}`, role: 'user', text },
      { id: `h-${base}`, role: 'help', text: reply.answer },
    ]);
    setQuestion('');
    setSearch('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(question);
  };

  const filteredTopics = searchSupportTopics(search);
  const unreadBadge = !readState.hasOpened;

  return (
    <div
      id="sup-root"
      className="fixed bottom-5 left-5 z-40 flex flex-col items-start gap-2.5 max-w-[calc(100vw-1.5rem)]"
    >
      {greetOpen && !panelOpen ? (
        <div role="region" aria-label="Help greeting" className="flex flex-col items-start gap-2">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-cwNavy max-w-[260px]">
            👋 Hi! How can we help?
          </div>
          <button
            type="button"
            onClick={() => openPanel(true)}
            className="px-4 py-2 rounded-xl bg-white border border-cwBlue text-cwBlue text-sm font-semibold shadow hover:bg-cwBlueLight"
          >
            I have a question
          </button>
          <button
            type="button"
            onClick={() => openPanel()}
            className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-600 text-sm font-semibold shadow hover:bg-slate-50"
          >
            Browse FAQ
          </button>
          <button
            type="button"
            onClick={dismissGreeting}
            className="text-[11px] font-semibold text-slate-500 hover:text-cwNavy"
            aria-label="Dismiss help greeting"
          >
            Maybe later
          </button>
        </div>
      ) : null}

      {panelOpen ? (
        <section
          id="sup-panel"
          role="dialog"
          aria-modal="false"
          aria-label="Help and support"
          className="w-[340px] max-w-[calc(100vw-2rem)] h-[480px] max-h-[72vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        >
          <div className="bg-cwNavy text-white px-4 py-3 flex items-center gap-2 shrink-0">
            <i className="fa-solid fa-circle-question text-sky-300" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="font-display font-extrabold text-sm truncate">Help &amp; Support</div>
              <div className="text-[11px] text-slate-300 truncate">Search topics or ask a question</div>
            </div>
            <button
              type="button"
              onClick={closePanel}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center"
              aria-label="Close help"
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto bg-slate-50 p-3 space-y-3">
            <label className="flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2 text-sm text-slate-500">
              <i className="fa-solid fa-magnifying-glass text-xs" aria-hidden="true" />
              <span className="sr-only">Search help topics</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search help topics..."
                className="flex-1 min-w-0 bg-transparent outline-none text-slate-800 placeholder-slate-500"
              />
            </label>

            {messages.length > 0 ? (
              <div className="space-y-2">
                <div ref={messagesRef} className="space-y-2 max-h-48 overflow-y-auto" aria-live="polite">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                          message.role === 'user'
                            ? 'bg-cwBlue text-white rounded-br-md'
                            : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md'
                        }`}
                      >
                        {message.text}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-[11px] font-bold text-slate-500 hover:text-cwBlue"
                >
                  Start over
                </button>
              </div>
            ) : (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Choose a topic below or ask a question. Answers are quick help from our help topics; for
                account issues email hr@clickworker.com.kh.
              </p>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                {search.trim() ? 'Matching topics' : 'Help topics'}
              </div>
              {filteredTopics.length > 0 ? (
                filteredTopics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => ask(topic.question)}
                    className="w-full text-left rounded-xl bg-white border border-slate-200 px-3 py-2 hover:border-cwBlue transition"
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-cwBlue">
                      {topic.category}
                    </span>
                    <span className="block text-xs font-semibold text-slate-800">{topic.question}</span>
                  </button>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
                  No topics match your search. Try another word or ask below.
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white border-t border-slate-200 flex gap-2 shrink-0"
          >
            <label htmlFor="sup-input" className="sr-only">
              Ask a help question
            </label>
            <input
              ref={inputRef}
              id="sup-input"
              autoComplete="off"
              maxLength={1000}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask a question..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
            <button
              type="submit"
              disabled={!question.trim()}
              className="px-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark disabled:opacity-50 text-white"
              aria-label="Send question"
            >
              <i className="fa-solid fa-paper-plane" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : null}

      <button
        ref={buttonRef}
        id="sup-btn"
        type="button"
        onClick={() => (panelOpen ? closePanel() : openPanel())}
        aria-label="Help and support"
        aria-expanded={panelOpen}
        aria-controls="sup-panel"
        className="relative w-14 h-14 rounded-full bg-cwBlue hover:bg-cwBlueDark text-white text-2xl shadow-xl flex items-center justify-center"
      >
        <i className="fa-solid fa-comment-dots" aria-hidden="true" />
        {unreadBadge ? (
          <span
            id="sup-badge"
            className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-cwRed text-white text-[11px] font-bold inline-flex items-center justify-center"
            aria-label="New help topics available"
          >
            1
          </span>
        ) : null}
      </button>
    </div>
  );
}
