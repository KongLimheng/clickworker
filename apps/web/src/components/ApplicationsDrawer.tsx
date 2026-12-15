import { inline } from '../legacy/inline';

export default function ApplicationsDrawer() {
  return (
    <div
      id="applications-drawer"
      className="fixed inset-0 z-50 hidden justify-end bg-slate-900/50 backdrop-blur-xs"
    >
      <div className="bg-white w-full max-w-lg h-full shadow-2xl flex flex-col justify-between overflow-hidden">
        <div className="p-6 bg-cwNavy text-white flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-cwRed uppercase tracking-wider" id="portal-tag">
              #ClickWorker Candidate Portal
            </span>
            <h3 className="font-display font-extrabold text-xl mt-0.5" id="portal-title">
              {'My Portal & ATS Status'}
            </h3>
          </div>
          <button
            onClick={inline('closeApplicationsDrawer()')}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div id="my-applications-list" className="p-5 flex-1 overflow-y-auto space-y-4 bg-slate-50" />
        <div className="p-5 bg-white border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">Synced with #Click-System Cloud ATS</span>
          <button
            onClick={inline('closeApplicationsDrawer()')}
            className="px-4 py-2 rounded-xl bg-cwBlue text-white text-xs font-bold hover:bg-cwBlueDark transition"
          >
            {' Done '}
          </button>
        </div>
      </div>
    </div>
  );
}
