import { inline } from '../legacy/inline';

export default function AtsEmployer() {
  return (
    <section id="ats-employer" className="py-16 sm:py-20 bg-slate-50 tech-bg border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-cwRed">
              Cloud Applicant Tracking System (ATS)
            </span>
            <h2
              className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy mt-1 focus:outline-none"
              data-route-heading
              tabIndex={-1}
            >
              <i className="fa-solid fa-diagram-project h-icon" aria-hidden="true" />
              <span data-i18n="ats_title">{"Manage Your Candidate's Talents Anywhere at Any Time"}</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl" data-i18n="ats_desc">
              {
                ' Interactive Employer ATS Pipeline: Move candidates across hiring stages, inspect AI skill match scores, or post a new vacancy directly to the board. '
              }
            </p>
          </div>
          <button
            data-post-job=""
            onClick={inline('openPostJobModal()')}
            className="px-5 py-3 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white font-bold text-sm shadow-md transition flex items-center gap-2 self-start lg:self-auto"
          >
            <i className="fa-solid fa-plus-circle" />
            <span data-i18n="btn_add_job_ats">+ Post New Job to Board</span>
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500">Talent Management</span>
              <span className="text-sm font-extrabold text-cwBlue">80%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-cwBlue rounded-full"
                style={{ width: '80%' } as React.CSSProperties}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">Effortless talent pool organization</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500">Progressive Mobile App</span>
              <span className="text-sm font-extrabold text-cwRed">80%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-cwRed rounded-full" style={{ width: '80%' } as React.CSSProperties} />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{'Hire & assign tasks on the go'}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500">Enrich Candidates</span>
              <span className="text-sm font-extrabold text-cwBlue">65%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-cwBlue rounded-full"
                style={{ width: '65%' } as React.CSSProperties}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{'Verified skill & profile insights'}</p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500">Know Candidates Better</span>
              <span className="text-sm font-extrabold text-emerald-600">50%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: '50%' } as React.CSSProperties}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{'Faster screening & interview prep'}</p>
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-cwBlue" />
              <h3 className="font-display font-extrabold text-lg text-cwNavy">
                Live Recruitment Pipeline (#Click-System ATS)
              </h3>
            </div>
            <span id="ats-hint" className="text-xs text-slate-500">
              Click the arrow button on any candidate card to advance their stage
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5" id="ats-pipeline-grid" />
        </div>
      </div>
    </section>
  );
}
