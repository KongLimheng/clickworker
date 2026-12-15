import { inline } from '../legacy/inline';

export default function FloatingDock() {
  return (
    <div id="floating-dock" className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <button
        id="nav-chat-btn"
        onClick={inline('openChat()')}
        className="hidden relative items-center gap-2 px-4 py-3 rounded-full bg-cwNavy hover:bg-slate-800 text-white font-bold text-sm shadow-xl ring-1 ring-white/20 transition"
        title="Messages"
        aria-label="Messages"
      >
        <i className="fa-solid fa-comments" />
        <span className="hidden sm:inline">Messages</span>
        <span
          id="chat-badge"
          className="hidden items-center justify-center min-w-5 h-5 px-1 text-[11px] font-bold text-white bg-cwRed rounded-full"
        >
          0
        </span>
      </button>
      <button
        id="nav-dash-btn"
        onClick={inline('DASH.open()')}
        className="hidden inline-flex relative items-center gap-2 px-4 py-3 rounded-full bg-cwBlue hover:bg-cwBlueDark text-white font-bold text-sm shadow-xl ring-1 ring-white/20 transition"
        title="Dashboard"
        aria-label="Dashboard"
      >
        <i className="fa-solid fa-gauge-high" />
        <span className="hidden sm:inline">Dashboard</span>
        <span
          id="dash-pend-badge"
          title="Resumes waiting for approval"
          className="hidden items-center justify-center min-w-5 h-5 px-1 text-[11px] font-bold text-white bg-cwRed rounded-full"
        >
          0
        </span>
      </button>
    </div>
  );
}
