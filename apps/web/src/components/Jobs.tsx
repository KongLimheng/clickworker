import { inline } from '../legacy/inline';

export default function Jobs() {
  return (
    <section id="jobs" className="py-16 sm:py-20 bg-slate-50 tech-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span
              className="text-xs font-extrabold uppercase tracking-wider text-cwRed"
              data-i18n="jobs_eyebrow"
            >
              Live Opportunities • #ClickWorker
            </span>
            <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy mt-1">
              <i className="fa-solid fa-briefcase h-icon" aria-hidden="true" />
              <span data-i18n="jobs_heading">Featured Job Openings</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl" data-i18n="jobs_subheading">
              {
                ' Explore verified full-time, part-time, and project-based opportunities across Phnom Penh and partner organizations. '
              }
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              id="jobs-count-label"
              className="text-sm font-semibold text-slate-600 bg-white px-4 py-2 rounded-xl border border-slate-200"
            >
              {' Showing 8 Jobs '}
            </span>
            <button
              data-post-job=""
              onClick={inline('openPostJobModal()')}
              className="px-4 py-2 rounded-xl bg-cwNavy hover:bg-slate-800 text-white text-sm font-semibold transition flex items-center gap-2"
            >
              <i className="fa-solid fa-plus text-cwRed" />
              <span data-i18n="btn_post_role">Post Vacancy</span>
            </button>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs mb-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2" id="category-filters">
              <button
                onClick={inline("setCategoryFilter('ALL')")}
                data-cat="ALL"
                className="cat-btn active px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-cwBlue text-white transition"
              >
                {' All Sectors '}
              </button>
              <button
                onClick={inline("setCategoryFilter('Engineering & CAD')")}
                data-cat={'Engineering & CAD'}
                className="cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Engineering & CAD '}
              </button>
              <button
                onClick={inline("setCategoryFilter('Marketing & Sales')")}
                data-cat={'Marketing & Sales'}
                className="cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Marketing & Sales '}
              </button>
              <button
                onClick={inline("setCategoryFilter('Admin & Hospitality')")}
                data-cat={'Admin & Hospitality'}
                className="cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Admin & Hospitality '}
              </button>
              <button
                onClick={inline("setCategoryFilter('Sports & Lifestyle')")}
                data-cat={'Sports & Lifestyle'}
                className="cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Sports & Lifestyle '}
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="saved-only-btn"
              onClick={inline('toggleSavedFilter()')}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 text-xs sm:text-sm font-semibold text-slate-700 transition flex items-center gap-1.5"
            >
              <i className="fa-regular fa-bookmark text-amber-500" />
              <span>
                Saved (<span id="saved-jobs-count">0</span>)
              </span>
            </button>
            <select
              id="board-type-filter"
              onChange={inline('filterJobs()')}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-cwBlue"
            >
              <option value="ALL">All Job Types</option>
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Freelance">Freelance / Project</option>
            </select>
            <div className="relative flex-1 sm:w-52">
              <i className="fa-solid fa-search text-slate-400 text-xs absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                id="board-search-input"
                onInput={inline('filterJobs()')}
                placeholder="Filter by role or skill..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue focus:bg-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              {'Show '}
              <select
                id="jobs-limit"
                autoComplete="off"
                onChange={inline("setPageLimit('jobs', this.value)")}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-cwNavy focus:outline-none focus:ring-2 focus:ring-cwBlue"
                aria-label="Number of items to display"
                defaultValue={'6'}
              >
                <option value="5">5</option>
                <option value="6">6</option>
                <option value="10">10</option>
                <option value="50">50</option>
                <option value="ALL">All</option>
              </select>
            </label>
            <div className="vt" data-view-for="jobs" role="group" aria-label="Choose view">
              <button type="button" data-v="list" onClick={inline("setView('jobs', 'list')")}>
                <i className="fa-solid fa-list" />
                {' List'}
              </button>
              <button type="button" data-v="box" onClick={inline("setView('jobs', 'box')")}>
                <i className="fa-solid fa-table-cells-large" />
                {' Box'}
              </button>
            </div>
          </div>
        </div>
        <div id="jobs-grid" />
        <div id="jobs-seeall" className="hidden mt-6 text-center" />
        <div
          id="jobs-empty-state"
          className="hidden text-center py-16 bg-white rounded-2xl border border-slate-200"
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4 text-2xl">
            <i className="fa-solid fa-folder-open" />
          </div>
          <h3 className="font-display font-bold text-lg text-cwNavy">No matching positions found</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Try clearing your search filters or exploring all categories.
          </p>
          <button
            onClick={inline('resetFilters()')}
            className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-semibold hover:bg-cwBlueDark transition"
          >
            {' Reset All Filters '}
          </button>
        </div>
      </div>
    </section>
  );
}
