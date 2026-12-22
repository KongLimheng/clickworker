import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SECTORS } from '@repo/contracts';
import type { JobDto } from '@repo/contracts';

import { jobDetailPath } from '../routes/paths';
import { ShareDialog } from '../jobs/ShareDialog';
import { companyInitials, jobTypeLabel, postedLabel, salaryText } from '../jobs/format';
import {
  openCompany,
  openJobModal,
  openPostJobModal,
  openShareJob,
  reloadJobs,
  resetFilters,
  setFilter,
  setLimit,
  setSearchQuery,
  setView,
  showJobToast,
  startJobs,
  toggleSavedFilter,
  toggleSave,
  type LimitOption,
} from '../jobs/store';
import { useJobs } from '../jobs/useJobs';

const SHORT_SECTOR = 9;
const LIMIT_OPTIONS: readonly LimitOption[] = ['5', '6', '8', '10', '50', 'ALL'];

/** Validates a page-size select value before updating the jobs store. */
function setLimitFromString(value: string): void {
  const option = LIMIT_OPTIONS.find((candidate) => candidate === value);
  if (option) setLimit(option);
}

/** Type badge colors matching the legacy job card palette. */
function typeBadgeClass(type: string): string {
  if (type === 'Part-time') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (type === 'Freelance') return 'bg-purple-50 text-purple-700 border-purple-200';
  return 'bg-cwBlueLight text-cwBlue border-blue-200';
}

/** Renders one job row/card with save, share, apply and detail actions. */
function JobCard({ job, savedIds, savingIds }: { job: JobDto; savedIds: string[]; savingIds: string[] }) {
  const navigate = useNavigate();
  const typeLabel = jobTypeLabel(job.type);
  const isSaved = job.savedByMe === true || savedIds.includes(job.id);
  const saving = savingIds.includes(job.id);
  const posted = postedLabel(job.publishedAt);
  return (
    <article className={`jl${job.coverUrl ? ' jl-has-cover' : ''}`}>
      {job.coverUrl ? (
        <img src={job.coverUrl} alt={`${job.title} cover`} className="jl-cover" loading="lazy" />
      ) : null}
      {job.companyLogoUrl ? (
        <img src={job.companyLogoUrl} alt={`${job.companyName} logo`} className="jl-logo" />
      ) : (
        <span className="jl-logo jl-mono" role="img" aria-label={job.companyName}>
          {companyInitials(job.companyName)}
        </span>
      )}
      <div className="jl-main">
        <h3 className="font-display font-extrabold text-base leading-snug">
          <button
            type="button"
            onClick={() => {
              void navigate(jobDetailPath(job.id));
            }}
            className="text-left text-cwBlue hover:underline"
          >
            {job.title}
          </button>
        </h3>
        <div className="text-sm font-semibold text-slate-700">
          <button
            type="button"
            onClick={() => void openCompany(job.id)}
            className="text-left hover:text-cwBlue hover:underline"
            title="View company profile"
          >
            {job.companyName}
          </button>
        </div>
        <div className="text-xs text-slate-500">{job.khmerTitle || job.category}</div>
        <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500">
          <i className="fa-solid fa-circle-check text-emerald-600" /> Actively reviewing applicants
          {posted ? <span className="ml-1 text-slate-400">· {posted}</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-600">
          <span>
            <i className="fa-solid fa-location-dot text-cwRed" /> {job.location}
          </span>
          <span className="font-bold text-cwNavy">
            <i className="fa-solid fa-money-bill-wave text-emerald-600" /> {salaryText(job.salary)}
          </span>
          <span className={`px-2.5 py-0.5 rounded-full font-bold border ${typeBadgeClass(typeLabel)}`}>
            {typeLabel}
          </span>
          <span className="font-bold text-cwRed">
            {job.posts} Post{job.posts === 1 ? '' : 's'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {job.benefits.slice(0, 3).map((benefit) => (
            <span key={benefit} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">
              {benefit}
            </span>
          ))}
        </div>
      </div>
      <div className="jl-side">
        <button
          type="button"
          onClick={() => openShareJob(job)}
          className="w-10 h-10 shrink-0 rounded-xl border border-slate-200 text-slate-500 hover:text-cwBlue hover:border-cwBlue"
          title="Share job"
          aria-label="Share job"
        >
          <i className="fa-solid fa-share-nodes" />
        </button>
        <button
          type="button"
          onClick={() => void toggleSave(job.id)}
          disabled={saving}
          className={`w-10 h-10 shrink-0 rounded-xl border ${
            isSaved
              ? 'border-amber-300 bg-amber-50 text-amber-500'
              : 'border-slate-200 text-slate-400 hover:text-amber-500'
          } ${saving ? 'opacity-60' : ''}`}
          title={isSaved ? 'Remove bookmark' : 'Save job'}
          aria-label={isSaved ? 'Remove bookmark' : 'Save job'}
          aria-pressed={isSaved}
        >
          <i className={`${isSaved ? 'fa-solid' : 'fa-regular'} fa-bookmark`} />
        </button>
        <button
          type="button"
          onClick={() => void openJobModal(job.id)}
          className="px-4 py-2.5 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-xs font-bold whitespace-nowrap"
        >
          <i className="fa-solid fa-bolt" /> Easy Apply
        </button>
        <button
          type="button"
          onClick={() => {
            void navigate(jobDetailPath(job.id));
          }}
          className="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-xs font-bold whitespace-nowrap"
        >
          See more <i className="fa-solid fa-arrow-right" />
        </button>
      </div>
    </article>
  );
}

export default function Jobs() {
  const state = useJobs();
  const [sectorsOpen, setSectorsOpen] = useState(false);

  useEffect(() => {
    startJobs();
  }, []);

  const shown = state.jobs.length;
  const countLabel =
    state.status === 'loading'
      ? 'Loading jobs…'
      : state.status === 'error'
        ? 'Could not load jobs'
        : state.total > shown
          ? `Showing ${shown} of ${state.total} Jobs`
          : `Showing ${state.total} ${state.total === 1 ? 'Job' : 'Jobs'}`;

  const visibleSectors = sectorsOpen ? SECTORS : SECTORS.slice(0, SHORT_SECTOR);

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
              aria-live="polite"
            >
              {countLabel}
            </span>
            <button
              data-post-job=""
              onClick={() => openPostJobModal()}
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
                type="button"
                onClick={() => setFilter('category', 'ALL')}
                data-cat="ALL"
                aria-pressed={state.filters.category === 'ALL'}
                className={`cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition ${
                  state.filters.category === 'ALL'
                    ? 'font-bold bg-cwBlue text-white'
                    : 'font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All Sectors
              </button>
              {visibleSectors.map((sector) => (
                <button
                  key={sector}
                  type="button"
                  onClick={() => setFilter('category', sector)}
                  data-cat={sector}
                  aria-pressed={state.filters.category === sector}
                  className={`cat-btn px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition ${
                    state.filters.category === sector
                      ? 'font-bold bg-cwBlue text-white'
                      : 'font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sector}
                </button>
              ))}
              <button
                type="button"
                id="more-sectors-btn"
                onClick={() => setSectorsOpen((open) => !open)}
                className="px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border border-dashed border-cwBlue text-cwBlue hover:bg-cwBlueLight transition"
              >
                <i className={`fa-solid ${sectorsOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                {sectorsOpen ? ' Show fewer' : ` More sectors (+${SECTORS.length - SHORT_SECTOR})`}
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="saved-only-btn"
              type="button"
              onClick={() => toggleSavedFilter()}
              aria-pressed={state.savedOnly}
              className={`px-3 py-2 rounded-xl border text-xs sm:text-sm transition flex items-center gap-1.5 ${
                state.savedOnly
                  ? 'border-amber-300 bg-amber-100 text-amber-900 font-bold'
                  : 'border-slate-200 bg-slate-50 hover:bg-amber-50 font-semibold text-slate-700'
              }`}
            >
              <i className="fa-regular fa-bookmark text-amber-500" />
              <span>
                Saved (<span id="saved-jobs-count">{state.savedCount}</span>)
              </span>
            </button>
            <select
              id="board-type-filter"
              aria-label="Filter by job type"
              value={state.filters.type}
              onChange={(event) => setFilter('type', event.target.value)}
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
                aria-label="Filter jobs by role or skill"
                value={state.filters.q}
                onChange={(event) => setSearchQuery(event.target.value)}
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
                value={state.limit}
                onChange={(event) => setLimitFromString(event.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-cwNavy focus:outline-none focus:ring-2 focus:ring-cwBlue"
                aria-label="Number of items to display"
              >
                <option value="5">5</option>
                <option value="6">6</option>
                <option value="10">10</option>
                <option value="50">50</option>
                <option value="ALL">All</option>
              </select>
            </label>
            <div className="vt" data-view-for="jobs" role="group" aria-label="Choose view">
              <button
                type="button"
                data-v="list"
                aria-pressed={state.view === 'list'}
                onClick={() => setView('list')}
              >
                <i className="fa-solid fa-list" />
                {' List'}
              </button>
              <button
                type="button"
                data-v="box"
                aria-pressed={state.view === 'box'}
                onClick={() => setView('box')}
              >
                <i className="fa-solid fa-table-cells-large" />
                {' Box'}
              </button>
            </div>
          </div>
        </div>

        {state.status === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            className="text-center py-16 bg-white rounded-2xl border border-slate-200 text-sm font-semibold text-slate-500"
          >
            <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" />
            Loading jobs…
          </div>
        ) : null}

        {state.status === 'error' ? (
          <div role="alert" className="text-center py-16 bg-white rounded-2xl border border-red-200">
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-cwRed flex items-center justify-center mx-auto mb-4 text-2xl">
              <i className="fa-solid fa-triangle-exclamation" />
            </div>
            <h3 className="font-display font-bold text-lg text-cwNavy">Could not load jobs</h3>
            <p className="text-sm text-slate-500 mt-1 mb-4">{state.error}</p>
            <button
              type="button"
              onClick={() => void reloadJobs()}
              className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-semibold hover:bg-cwBlueDark transition"
            >
              Try again
            </button>
          </div>
        ) : null}

        {state.status === 'ready' ? (
          <>
            <div id="jobs-grid" className={`view-${state.view}`}>
              {state.jobs.map((job) => (
                <JobCard key={job.id} job={job} savedIds={state.savedIds} savingIds={state.savingIds} />
              ))}
            </div>
            {state.total > shown || (state.limit === 'ALL' && state.total > 5) ? (
              <div className="mt-6 text-center">
                {state.total > shown ? (
                  <button
                    type="button"
                    onClick={() => setLimit('ALL')}
                    className="px-6 py-3 rounded-xl bg-cwNavy hover:bg-slate-800 text-white text-sm font-bold transition"
                  >
                    <i className="fa-solid fa-list-ul mr-1" /> See all {state.total}{' '}
                    {state.savedOnly ? 'saved jobs' : 'jobs'}
                  </button>
                ) : state.limit === 'ALL' && state.total > 5 ? (
                  <button
                    type="button"
                    onClick={() => setLimit('6')}
                    className="px-6 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-cwNavy text-sm font-bold transition"
                  >
                    <i className="fa-solid fa-angle-up mr-1" /> Show less
                  </button>
                ) : null}
              </div>
            ) : null}
            {state.jobs.length === 0 ? (
              <div
                id="jobs-empty-state"
                className="text-center py-16 bg-white rounded-2xl border border-slate-200"
              >
                <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4 text-2xl">
                  <i className="fa-solid fa-folder-open" />
                </div>
                <h3 className="font-display font-bold text-lg text-cwNavy">
                  {state.savedOnly ? 'No saved jobs yet' : 'No matching positions found'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 mb-4">
                  {state.savedOnly
                    ? 'Bookmark jobs with the bookmark icon and they will appear here.'
                    : 'Try clearing your search filters or exploring all categories.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetFilters();
                    if (state.savedOnly) showJobToast('Showing all live jobs');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-semibold hover:bg-cwBlueDark transition"
                >
                  {state.savedOnly ? 'Show all jobs' : 'Reset All Filters'}
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
      <ShareDialog job={state.shareJob} />
    </section>
  );
}
