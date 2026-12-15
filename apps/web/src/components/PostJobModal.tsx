import { inline } from '../legacy/inline';

export default function PostJobModal() {
  return (
    <div
      id="post-job-modal"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        className="pj-card bg-white shadow-2xl border border-slate-200 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-job-title"
      >
        <div className="pj-head bg-cwNavy text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] sm:text-xs font-bold text-cwRed uppercase tracking-wider">
              #Click-System Employer Portal
            </span>
            <h3 id="post-job-title" className="font-display font-extrabold text-lg sm:text-xl mt-0.5">
              Post a New Job Opening
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={inline('closePostJobModal()')}
            className="w-9 h-9 shrink-0 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={inline('submitNewJob(event)')} className="pj-form">
          <div className="pj-body space-y-4">
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">Cover picture</span>
              <label className="pj-cover block relative rounded-xl border-2 border-dashed border-slate-300 hover:border-cwBlue overflow-hidden cursor-pointer text-slate-500 text-xs font-bold">
                <span
                  id="new-job-cover-preview"
                  className="absolute inset-0 flex items-center justify-center"
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={inline("onPostImage(this, 'cover')")}
                />
              </label>
              <button
                type="button"
                onClick={inline("setPostImage('cover', '')")}
                className="mt-1 text-[11px] font-bold text-cwRed"
              >
                Remove cover
              </button>
            </div>
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1">Company logo</span>
              <div className="flex flex-wrap items-center gap-3">
                <div
                  id="new-job-logo-preview"
                  className="w-16 h-16 rounded-xl border border-slate-200 bg-white text-slate-300 text-2xl flex items-center justify-center overflow-hidden shrink-0"
                />
                <label className="px-3 py-2 rounded-xl bg-cwBlueLight text-cwBlue text-xs font-bold cursor-pointer">
                  {'Choose logo '}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    onChange={inline("onPostImage(this, 'logo')")}
                  />
                </label>
                <button
                  type="button"
                  onClick={inline("setPostImage('logo', '')")}
                  className="text-[11px] font-bold text-slate-500"
                >
                  Use profile logo
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Job Title *</label>
              <input
                type="text"
                id="new-job-title"
                required
                placeholder="e.g. Junior Software Developer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Company / Organization *
                </label>
                <input
                  type="text"
                  id="new-job-company"
                  required
                  defaultValue="Clickworker Co., Ltd."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {'HR Contact & Phone/Telegram'}
                </label>
                <input
                  type="text"
                  id="new-job-hr-contact"
                  placeholder="e.g. VET Por — hr@clickworker.com.kh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sector / Category *</label>
                <select
                  id="new-job-category"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                >
                  <option value={'Engineering & CAD'}>{'Engineering & CAD'}</option>
                  <option value={'Marketing & Sales'}>{'Marketing & Sales'}</option>
                  <option value={'Admin & Hospitality'}>{'Admin & Hospitality'}</option>
                  <option value={'Sports & Lifestyle'}>{'Sports & Lifestyle'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Employment Type *</label>
                <select
                  id="new-job-type"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                >
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Freelance">Freelance / Project</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Salary Range *</label>
                <input
                  type="text"
                  id="new-job-salary"
                  required
                  placeholder="e.g. $500 – $800"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Location *</label>
                <input
                  type="text"
                  id="new-job-location"
                  required
                  defaultValue="Phnom Penh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label htmlFor="new-job-desc" className="block text-xs font-bold text-slate-700">
                  {'Job Description & Requirements *'}
                </label>
                <button
                  type="button"
                  id="ai-desc-btn"
                  onClick={inline('generateJobDescription()')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cwBlueLight text-cwBlue hover:bg-blue-100 text-[11px] font-bold transition disabled:opacity-60"
                >
                  <i className="fa-solid fa-wand-magic-sparkles" />
                  <span>Generate with AI</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-1.5 text-xs text-slate-700">
                <button
                  type="button"
                  onClick={inline("formatDesc('bold')")}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-extrabold"
                >
                  Bold
                </button>
                <button
                  type="button"
                  onClick={inline("formatDesc('head')")}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-bold"
                >
                  <i className="fa-solid fa-heading" />
                  {' Heading'}
                </button>
                <button
                  type="button"
                  onClick={inline("formatDesc('list')")}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-bold"
                >
                  <i className="fa-solid fa-list-ul" />
                  {' Bullet list'}
                </button>
              </div>
              <textarea
                id="new-job-desc"
                rows={8}
                required
                style={{ resize: 'vertical', minHeight: '9rem' } as React.CSSProperties}
                placeholder="Write your own, or fill in the title above and click Generate with AI. You can edit the result."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
          </div>
          <div className="pj-foot">
            <button
              type="button"
              onClick={inline('closePostJobModal()')}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
            >
              {' Cancel '}
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold shadow-md transition"
            >
              {' Publish Job Now '}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
