import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { JobDto } from '@repo/contracts';

import { useSession } from '../auth/useSession';
import { api } from '../lib/api';
import { JobDescription } from '../jobs/JobDescription';
import { companyInitials, jobTypeLabel, postedLabel, salaryText } from '../jobs/format';
import { useOverlayBodyLock } from '../jobs/hooks';
import {
  closeJobSplit,
  jobSplitBack,
  openCompany,
  openJobModal,
  openShareJob,
  selectJobSplit,
  toggleSave,
} from '../jobs/store';
import { useJobs } from '../jobs/useJobs';
import { jobIdFromPath, ROUTES } from '../routes/paths';

/** Logo tile shared by the similar-jobs list and the detail header. */
function LogoTile({ job, className }: { job: JobDto; className: string }) {
  return job.companyLogoUrl ? (
    <img
      src={job.companyLogoUrl}
      alt=""
      className={`${className} object-contain bg-white rounded-lg border border-slate-200 p-1`}
    />
  ) : (
    <span
      className={`${className} rounded-lg bg-cwNavy text-white font-extrabold flex items-center justify-center text-sm`}
      aria-hidden="true"
    >
      {companyInitials(job.companyName)}
    </span>
  );
}

/** Pill-style chip used for job type, sector and salary in the detail pane. */
function Chip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-400 text-sm font-semibold text-slate-700">
      <i className="fa-solid fa-check text-xs" />
      {label}
    </span>
  );
}

export default function JobSplit() {
  const state = useJobs();
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const split = state.split;
  const current = split.jobs.find((job) => job.id === split.selectedId) ?? split.jobs[0] ?? null;
  const [matchCategories, setMatchCategories] = useState<Set<string> | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const isSeeker = session.status === 'authenticated' && session.user?.role === 'SEEKER';

  useOverlayBodyLock(split.open);

  const closeSplit = () => {
    const onDetailRoute = jobIdFromPath(location.pathname) !== null;
    closeJobSplit();
    if (onDetailRoute) void navigate(ROUTES.jobs);
  };

  useEffect(() => {
    if (!split.open || !isSeeker) {
      setMatchCategories(null);
      setMatchLoading(false);
      return undefined;
    }
    let active = true;
    setMatchLoading(true);
    api.resumes
      .mine({ limit: 100, page: 1 })
      .then((result) => {
        if (!active) return;
        setMatchCategories(new Set(result.data.map((resume) => resume.category)));
      })
      .catch(() => {
        if (active) setMatchCategories(null);
      })
      .finally(() => {
        if (active) setMatchLoading(false);
      });
    return () => {
      active = false;
    };
  }, [split.open, isSeeker, session.user?.id]);

  useEffect(() => {
    if (!split.open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !state.modal.open && !state.company.open) closeSplit();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [split.open, state.modal.open, state.company.open]);

  if (!split.open) {
    return <div id="job-split" className="hidden fixed inset-0 z-[45] bg-slate-100 flex-col" />;
  }

  const first = split.jobs[0] ?? null;

  return (
    <div id="job-split" className="fixed inset-0 z-[45] bg-slate-100 flex flex-col">
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="font-display font-extrabold text-cwNavy">
          <i className="fa-solid fa-briefcase text-cwBlue mr-2" />
          Similar Jobs
        </div>
        <button
          type="button"
          onClick={() => closeSplit()}
          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
        >
          <i className="fa-solid fa-xmark mr-1" />
          Close
        </button>
      </div>

      {split.loading ? (
        <div className="flex-1 flex items-center justify-center bg-white">
          <div role="status" className="text-sm font-semibold text-slate-500">
            <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" />
            Loading job details…
          </div>
        </div>
      ) : split.error ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-white p-6 text-center">
          <div role="alert" className="text-sm font-semibold text-cwRed">
            {split.error}
          </div>
          <button
            type="button"
            onClick={() => closeSplit()}
            className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-bold"
          >
            Close
          </button>
        </div>
      ) : current && first ? (
        <div className="flex-1 min-h-0 grid md:grid-cols-[400px_1fr]">
          <div
            className={`${split.detail ? 'hidden md:block' : ''} overflow-y-auto bg-white border-r border-slate-200`}
          >
            <div className="p-4 border-b border-slate-200">
              <div className="font-display font-extrabold text-xl text-cwNavy">
                Jobs similar to {first.title}
              </div>
              <div className="text-sm text-slate-500 mt-1">
                {Math.max(0, split.jobs.length - 1)} similar job
                {split.jobs.length === 2 ? '' : 's'} found
              </div>
            </div>
            {split.jobs.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => selectJobSplit(job.id)}
                className={`w-full text-left flex gap-3 p-4 cursor-pointer border-b border-slate-200 ${
                  job.id === split.selectedId
                    ? 'bg-slate-100 border-l-4 border-l-cwBlue'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <LogoTile job={job} className="w-12 h-12 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-cwBlue leading-snug">{job.title}</div>
                  <div className="text-sm text-slate-800">{job.companyName}</div>
                  <div className="text-sm text-slate-500">
                    {job.location} ({jobTypeLabel(job.type)})
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                    <i className="fa-solid fa-circle-check text-emerald-600" />
                    Actively reviewing applicants
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {postedLabel(job.publishedAt) ? `${postedLabel(job.publishedAt)} · ` : ''}
                    <span className="text-cwBlue font-bold">
                      <i className="fa-solid fa-bolt" /> Easy Apply
                    </span>
                  </div>
                </div>
              </button>
            ))}
            {split.jobs.length === 1 ? (
              <div className="p-6 text-sm text-slate-500">
                No similar jobs right now. Check back soon or browse all jobs.
              </div>
            ) : null}
          </div>

          <div className={`${split.detail ? '' : 'hidden md:block'} overflow-y-auto bg-white`}>
            <div className="max-w-3xl p-5 sm:p-8">
              <button
                type="button"
                onClick={() => jobSplitBack()}
                className="md:hidden mb-4 text-sm font-bold text-cwBlue"
              >
                <i className="fa-solid fa-arrow-left mr-1" />
                All jobs
              </button>
              {current.coverUrl ? (
                <img
                  id="job-split-cover"
                  src={current.coverUrl}
                  alt={`${current.title} cover`}
                  className="mb-5 h-44 w-full rounded-2xl border border-slate-200 object-cover sm:h-56"
                />
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void openCompany(current.id)}
                  className="flex items-center gap-3 text-left group"
                  title="View company profile"
                >
                  <LogoTile job={current} className="w-12 h-12 shrink-0" />
                  <span className="font-semibold text-slate-800 group-hover:text-cwBlue group-hover:underline">
                    {current.companyName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openShareJob(current)}
                  className="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-500"
                  aria-label="Share job"
                >
                  <i className="fa-solid fa-share-nodes" />
                </button>
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy mt-5 leading-tight">
                {current.title}
              </h2>
              <div className="text-slate-500 mt-3">
                {current.location}
                {postedLabel(current.publishedAt) ? ` · ${postedLabel(current.publishedAt)}` : ''} ·{' '}
                {current.posts} Post{current.posts === 1 ? '' : 's'}
              </div>
              <div className="text-slate-700 mt-1">Actively reviewing applicants</div>
              <div className="flex flex-wrap gap-2 mt-5">
                <Chip label={jobTypeLabel(current.type)} />
                <Chip label={current.category} />
                {salaryText(current.salary) ? <Chip label={salaryText(current.salary)} /> : null}
              </div>
              <div className="flex flex-wrap gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => void openJobModal(current.id)}
                  className="px-6 py-3 rounded-full bg-cwBlue hover:bg-cwBlueDark text-white font-bold"
                >
                  <i className="fa-solid fa-bolt mr-1.5" />
                  Easy Apply
                </button>
                <button
                  type="button"
                  onClick={() => void toggleSave(current.id)}
                  disabled={state.savingIds.includes(current.id)}
                  aria-pressed={current.savedByMe === true || state.savedIds.includes(current.id)}
                  className={`px-6 py-3 rounded-full border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight font-bold ${
                    state.savingIds.includes(current.id) ? 'opacity-60' : ''
                  }`}
                >
                  {current.savedByMe === true || state.savedIds.includes(current.id) ? (
                    <>
                      <i className="fa-solid fa-bookmark mr-1.5" />
                      Saved
                    </>
                  ) : (
                    'Save'
                  )}
                </button>
              </div>
              <div className="mt-6 rounded-2xl border border-slate-200 p-5">
                {!isSeeker ? (
                  <div className="text-sm text-slate-600">
                    Log in as a Job Seeker and publish a resume to see how well your profile matches this job.
                  </div>
                ) : matchLoading ? (
                  <div role="status" className="text-sm text-slate-500">
                    <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-1.5" />
                    Checking your resume match…
                  </div>
                ) : matchCategories?.has(current.category) ? (
                  <div className="font-display font-extrabold text-xl text-cwNavy">
                    Your profile and resume <span className="text-emerald-600">match</span> the required
                    qualifications well
                  </div>
                ) : (
                  <div className="font-display font-bold text-lg text-cwNavy">
                    Create a <span className="text-cwBlue">{current.category}</span> resume to see your match
                  </div>
                )}
              </div>
              <div className="mt-6">
                <h3 className="font-display font-extrabold text-xl text-cwNavy mb-3">About the job</h3>
                <div className="grid sm:grid-cols-2 gap-3 text-sm mb-4">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs font-bold text-slate-500 uppercase">Salary</div>
                    <div className="font-bold text-cwNavy">{salaryText(current.salary)}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-xs font-bold text-slate-500 uppercase">Schedule</div>
                    <div className="font-bold text-cwNavy">{current.schedule || '—'}</div>
                  </div>
                </div>
                <div className="text-slate-700 leading-relaxed text-[15px]">
                  <JobDescription text={current.description} />
                </div>
                <div className="flex flex-wrap gap-2 mt-4">
                  {current.benefits.map((benefit) => (
                    <span
                      key={benefit}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      <i className="fa-solid fa-circle-check text-emerald-500" />
                      {benefit}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-white text-sm text-slate-500">
          This job is no longer available.
        </div>
      )}
    </div>
  );
}
