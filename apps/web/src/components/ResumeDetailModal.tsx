import { inline } from '../legacy/inline';

export default function ResumeDetailModal() {
  return (
    <div
      id="resume-detail-modal"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={inline('if(event.target===this)closeResumeDetails()')}
    >
      <div id="rd-card" className="rd-card bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div id="rd-body" />
      </div>
    </div>
  );
}
