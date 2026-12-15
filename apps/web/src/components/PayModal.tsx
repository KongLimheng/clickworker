import { inline } from '../legacy/inline';

export default function PayModal() {
  return (
    <div
      id="pay-modal"
      className="fixed inset-0 z-[60] hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={inline('if(event.target===this)closePayModal()')}
    >
      <div
        id="pay-card"
        className="pay-card bg-white shadow-2xl border border-slate-200 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Unlock full resume"
      >
        <div id="pay-body" />
      </div>
    </div>
  );
}
