import { inline } from '../legacy/inline';

export default function JobModal() {
  return (
    <div id="job-modal" className="fixed inset-0 z-50 hidden justify-center bg-slate-900/60 backdrop-blur-xs">
      <button
        type="button"
        onClick={inline('jobModalStep(-1)')}
        className="jm-side prev on"
        aria-label="Previous similar job"
        title="Previous similar job"
      >
        <i className="fa-solid fa-chevron-left" />
      </button>
      <button
        type="button"
        onClick={inline('jobModalStep(1)')}
        className="jm-side next on"
        aria-label="Next similar job"
        title="Next similar job"
      >
        <i className="fa-solid fa-chevron-right" />
      </button>
      <div className="jm-card shadow-2xl">
        <div className="jm-head bg-gradient-to-r from-cwBlue to-cwBlueDark text-white flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <img
              id="modal-job-cover"
              alt=""
              className="jm-cover hidden w-full object-cover rounded-xl mb-3"
            />
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span id="modal-job-type" className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">
                Full-time
              </span>
              <span id="modal-job-cat" className="px-2.5 py-0.5 rounded-full bg-cwRed text-xs font-bold">
                {'Marketing & Sales'}
              </span>
            </div>
            <h3 id="modal-job-title" className="font-display font-extrabold text-xl sm:text-2xl break-words">
              Marketing Officer
            </h3>
            <p id="modal-job-company" className="text-xs sm:text-sm text-blue-100 mt-1 break-words">
              Clickworker Co., Ltd. • Phnom Penh
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={inline('jobModalShare()')}
              className="jm-navbtn"
              aria-label="Share job"
              title="Share job"
            >
              <i className="fa-solid fa-share-nodes" />
            </button>
            <button
              type="button"
              id="jm-save"
              onClick={inline('jobModalSave(event)')}
              className="jm-navbtn"
              aria-label="Save job"
              title="Save job"
            >
              <i className="fa-regular fa-bookmark" />
            </button>
            <div className="jm-hnav flex items-center gap-1">
              <button
                type="button"
                onClick={inline('jobModalStep(-1)')}
                className="jm-navbtn"
                aria-label="Previous similar job"
                title="Previous similar job"
              >
                <i className="fa-solid fa-chevron-left" />
              </button>
              <span id="jm-count-h" className="jm-count" />
              <button
                type="button"
                onClick={inline('jobModalStep(1)')}
                className="jm-navbtn"
                aria-label="Next similar job"
                title="Next similar job"
              >
                <i className="fa-solid fa-chevron-right" />
              </button>
            </div>
            <button
              onClick={inline('closeJobModal()')}
              aria-label="Close"
              className="w-10 h-10 shrink-0 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        </div>
        <div className="jm-body">
          <div className="jm-info space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-semibold">Salary Range</div>
                <div id="modal-job-salary" className="font-display font-extrabold text-sm text-cwBlue mt-0.5">
                  $270 – $320
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-semibold">Location</div>
                <div id="modal-job-location" className="font-bold text-sm text-cwNavy mt-0.5">
                  Phnom Penh
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] text-slate-500 font-semibold">Openings</div>
                <div id="modal-job-posts" className="font-bold text-sm text-cwRed mt-0.5">
                  1 Position
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider">
                {'Role Details & Benefits'}
              </h4>
              <div id="modal-job-desc" className="jd" />
              <div className="flex flex-wrap gap-2 pt-1" id="modal-job-benefits" />
            </div>
            <div
              id="modal-company-card"
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
            >
              <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider">
                About the company
              </h4>
              <button
                type="button"
                onClick={inline('openCompanyFromModal()')}
                className="group flex items-center gap-4 w-full text-left"
                title="View company profile"
              >
                <span id="modal-company-logo" className="shrink-0" />
                <span className="min-w-0 block">
                  <span
                    id="modal-company-name"
                    className="block font-display font-extrabold text-lg text-cwNavy leading-snug break-words group-hover:text-cwBlue group-hover:underline"
                  />
                  <span id="modal-company-tags" className="flex flex-wrap gap-1.5 mt-1.5" />
                </span>
              </button>
              <p
                id="modal-company-about"
                className="hidden text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words"
              />
              <dl
                id="modal-company-facts"
                className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-sm"
              />
              <button
                type="button"
                onClick={inline('openCompanyFromModal()')}
                className="w-full py-2.5 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-sm font-bold transition"
              >
                <i className="fa-solid fa-building mr-1.5" />
                {'View company profile & all job posts'}
              </button>
            </div>
          </div>
          <form id="apply-form" onSubmit={inline('submitApplication(event)')} className="jm-form space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display font-extrabold text-base text-cwNavy flex items-center gap-2">
                <i className="fa-solid fa-paper-plane text-cwRed" />
                <span>Quick Apply Online (#ClickWorker)</span>
              </h4>
              <span id="autofill-indicator" className="text-xs font-semibold text-cwBlue">
                Instant ATS Sync
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  id="app-name"
                  required
                  placeholder="e.g. Sokha Chan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone / Telegram *</label>
                <input
                  type="tel"
                  id="app-phone"
                  required
                  placeholder="e.g. 012 345 678"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
            </div>
            <div>
              <input type="hidden" id="app-email" />
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Key Skills / Languages (optional)
              </label>
              <input
                type="text"
                id="app-skills"
                placeholder="e.g. English, Khmer, AutoCAD, Excel"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Attach Digital CV (PDF / DOCX)
              </label>
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-cwBlue bg-cwBlueLight/40 hover:bg-cwBlueLight/70 cursor-pointer transition">
                <div className="flex items-center gap-3 min-w-0">
                  <i className="fa-solid fa-file-arrow-up text-cwBlue text-lg" />
                  <span id="cv-file-name" className="text-xs font-semibold text-slate-700 break-all">
                    Click to select your CV file (or use Quick Profile)
                  </span>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-white text-cwBlue text-xs font-bold shadow-2xs">
                  Browse
                </span>
                <input
                  type="file"
                  id="app-cv-file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={inline('updateCvFileName(this)')}
                />
              </label>
            </div>
            <div className="jm-foot">
              <button
                type="button"
                onClick={inline('closeJobModal()')}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
              >
                {' Cancel '}
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-cwRed hover:bg-cwRedDark text-white text-sm font-bold shadow-md transition flex items-center gap-2"
              >
                <span>Submit Application</span>
                <i className="fa-solid fa-check" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
