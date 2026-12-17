import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { ResumeDto } from '@repo/contracts';

import { useSession } from '../auth/useSession';
import { api } from '../lib/api';
import { JobDescription } from '../jobs/JobDescription';
import { companyInitials, jobTypeLabel, salaryText } from '../jobs/format';
import { jobsErrorMessage } from '../jobs/errors';
import { useOverlayBodyLock } from '../jobs/hooks';
import {
  applyToJob,
  closeJobModal,
  openCompany,
  openShareJob,
  showJobToast,
  stepJobModal,
  toggleSave,
} from '../jobs/store';
import { useJobs } from '../jobs/useJobs';

const MAX_EXPECTED_SALARY = 1_000_000;

/** Loads the signed-in seeker's resumes so Easy Apply can offer a picker. */
function useMyResumes(enabled: boolean, userId: string | undefined) {
  const [resumes, setResumes] = useState<ResumeDto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!enabled || !userId) {
      setResumes(null);
      setLoading(false);
      setError(null);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api.resumes
      .mine({ limit: 100, page: 1 })
      .then((result) => {
        if (!active) return;
        setResumes(result.data.filter((resume) => resume.status !== 'HIRED'));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setResumes(null);
        setError(jobsErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enabled, userId, reloadToken]);

  return {
    resumes,
    loading,
    error,
    retry: () => setReloadToken((token) => token + 1),
  };
}

export default function JobModal() {
  const state = useJobs();
  const session = useSession();
  const modal = state.modal;
  const job = modal.job;
  const isSeeker = session.status === 'authenticated' && session.user?.role === 'SEEKER';
  const {
    resumes,
    loading: resumesLoading,
    error: resumesError,
    retry: retryResumes,
  } = useMyResumes(modal.open && isSeeker, session.user?.id);

  const [resumeId, setResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useOverlayBodyLock(modal.open);

  useEffect(() => {
    setSubmitError(null);
  }, [job?.id]);

  useEffect(() => {
    if (!resumes || resumes.length === 0) {
      setResumeId('');
      return;
    }
    setResumeId((current) =>
      resumes.some((resume) => resume.id === current) ? current : (resumes[0]?.id ?? ''),
    );
  }, [resumes]);

  useEffect(() => {
    if (!modal.open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (state.company.open) return;
      if (event.key === 'Escape') {
        closeJobModal();
        return;
      }
      if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) {
        return;
      }
      if (event.key === 'ArrowLeft') stepJobModal(-1);
      if (event.key === 'ArrowRight') stepJobModal(1);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modal.open, state.company.open]);

  if (!modal.open) {
    return (
      <div
        id="job-modal"
        className="fixed inset-0 z-50 hidden justify-center bg-slate-900/60 backdrop-blur-xs"
      />
    );
  }

  const saved = job ? job.savedByMe === true || state.savedIds.includes(job.id) : false;
  const saving = job ? state.savingIds.includes(job.id) : false;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!job || submitting || job.appliedByMe) return;
    if (!resumeId) {
      setSubmitError('Select a resume to apply with.');
      return;
    }
    let expected: number | null = null;
    if (expectedSalary.trim()) {
      const parsed = Number(expectedSalary);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_EXPECTED_SALARY) {
        setSubmitError('Expected salary must be a whole number between 0 and 1,000,000.');
        return;
      }
      expected = parsed;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const application = await applyToJob(job.id, {
        resumeId,
        coverLetter: coverLetter.trim() || null,
        expectedSalary: expected,
      });
      showJobToast(
        application.matchScore != null
          ? `Application submitted for ${job.title}! AI Skill Match: ${application.matchScore}%`
          : `Application submitted for ${job.title}!`,
      );
      setCoverLetter('');
      setExpectedSalary('');
      closeJobModal();
    } catch (error) {
      setSubmitError(jobsErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="job-modal"
      role="dialog"
      aria-modal="true"
      aria-label={job ? `Apply for ${job.title}` : 'Job application'}
      className={`fixed inset-0 z-50 flex justify-center bg-slate-900/60 backdrop-blur-xs ${
        modal.nav.length > 1 ? '' : 'jm-single'
      }`}
    >
      <button
        type="button"
        onClick={() => stepJobModal(-1)}
        className="jm-side prev on"
        aria-label="Previous similar job"
        title="Previous similar job"
      >
        <i className="fa-solid fa-chevron-left" />
      </button>
      <button
        type="button"
        onClick={() => stepJobModal(1)}
        className="jm-side next on"
        aria-label="Next similar job"
        title="Next similar job"
      >
        <i className="fa-solid fa-chevron-right" />
      </button>

      {modal.loading ? (
        <div className="jm-card shadow-2xl bg-white flex items-center justify-center p-10">
          <div role="status" className="text-sm font-semibold text-slate-500">
            <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" />
            Loading job…
          </div>
        </div>
      ) : modal.error ? (
        <div className="jm-card shadow-2xl bg-white flex flex-col items-center justify-center gap-4 p-10 text-center">
          <div role="alert" className="text-sm font-semibold text-cwRed">
            {modal.error}
          </div>
          <button
            type="button"
            onClick={() => closeJobModal()}
            className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-bold"
          >
            Close
          </button>
        </div>
      ) : job ? (
        <div className="jm-card shadow-2xl">
          <div className="jm-head bg-gradient-to-r from-cwBlue to-cwBlueDark text-white flex items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  id="modal-job-type"
                  className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold"
                >
                  {jobTypeLabel(job.type)}
                </span>
                <span id="modal-job-cat" className="px-2.5 py-0.5 rounded-full bg-cwRed text-xs font-bold">
                  {job.category}
                </span>
              </div>
              <h3
                id="modal-job-title"
                className="font-display font-extrabold text-xl sm:text-2xl break-words"
              >
                {job.title}
              </h3>
              <p id="modal-job-company" className="text-xs sm:text-sm text-blue-100 mt-1 break-words">
                {job.companyName}
                {job.schedule ? ` • ${job.schedule}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openShareJob(job)}
                className="jm-navbtn"
                aria-label="Share job"
                title="Share job"
              >
                <i className="fa-solid fa-share-nodes" />
              </button>
              <button
                type="button"
                id="jm-save"
                onClick={() => void toggleSave(job.id)}
                disabled={saving}
                className={`jm-navbtn ${saving ? 'opacity-60' : ''}`}
                aria-label={saved ? 'Remove bookmark' : 'Save job'}
                title={saved ? 'Remove bookmark' : 'Save job'}
                aria-pressed={saved}
              >
                <i
                  className={`fa-${saved ? 'solid' : 'regular'} fa-bookmark ${saved ? 'text-amber-300' : ''}`}
                />
              </button>
              <div className="jm-hnav flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepJobModal(-1)}
                  className="jm-navbtn"
                  aria-label="Previous similar job"
                  title="Previous similar job"
                >
                  <i className="fa-solid fa-chevron-left" />
                </button>
                <span id="jm-count-h" className="jm-count">
                  {modal.nav.length > 1 ? `${modal.navIndex + 1} / ${modal.nav.length}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => stepJobModal(1)}
                  className="jm-navbtn"
                  aria-label="Next similar job"
                  title="Next similar job"
                >
                  <i className="fa-solid fa-chevron-right" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => closeJobModal()}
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
                  <div
                    id="modal-job-salary"
                    className="font-display font-extrabold text-sm text-cwBlue mt-0.5"
                  >
                    {salaryText(job.salary)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-semibold">Location</div>
                  <div id="modal-job-location" className="font-bold text-sm text-cwNavy mt-0.5">
                    {job.location}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-semibold">Openings</div>
                  <div id="modal-job-posts" className="font-bold text-sm text-cwRed mt-0.5">
                    {job.posts} Position{job.posts === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider">
                  {'Role Details & Benefits'}
                </h4>
                <div id="modal-job-desc" className="jd">
                  <JobDescription text={job.description} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1" id="modal-job-benefits">
                  {job.benefits.map((benefit) => (
                    <span
                      key={benefit}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      <i className="fa-solid fa-circle-check text-emerald-500" /> {benefit}
                    </span>
                  ))}
                </div>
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
                  onClick={() => void openCompany(job.id)}
                  className="group flex items-center gap-4 w-full text-left"
                  title="View company profile"
                >
                  {job.companyLogoUrl ? (
                    <img
                      src={job.companyLogoUrl}
                      alt={`${job.companyName} logo`}
                      className="w-20 h-20 shrink-0 object-contain bg-white rounded-2xl border border-slate-200 p-2"
                    />
                  ) : (
                    <span
                      className="w-20 h-20 rounded-2xl bg-cwNavy text-white font-extrabold text-2xl flex items-center justify-center shrink-0"
                      role="img"
                      aria-label={job.companyName}
                    >
                      {companyInitials(job.companyName)}
                    </span>
                  )}
                  <span className="min-w-0 block">
                    <span className="block font-display font-extrabold text-lg text-cwNavy leading-snug break-words group-hover:text-cwBlue group-hover:underline">
                      {job.companyName}
                    </span>
                    <span className="flex flex-wrap gap-1.5 mt-1.5">
                      {[job.category, job.location].filter(Boolean).map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold"
                        >
                          {tag}
                        </span>
                      ))}
                    </span>
                  </span>
                </button>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div className="flex gap-2.5 min-w-0">
                    <i className="fa-solid fa-location-dot text-cwBlue w-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-slate-500">Location</dt>
                      <dd className="font-semibold text-slate-800 break-words">{job.location}</dd>
                    </div>
                  </div>
                  <div className="flex gap-2.5 min-w-0">
                    <i className="fa-solid fa-briefcase text-cwBlue w-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-slate-500">Open positions</dt>
                      <dd className="font-semibold text-slate-800 break-words">
                        {job.posts} position{job.posts === 1 ? '' : 's'} hiring now
                      </dd>
                    </div>
                  </div>
                  <div className="flex gap-2.5 min-w-0">
                    <i className="fa-solid fa-clock text-cwBlue w-4 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-slate-500">Schedule</dt>
                      <dd className="font-semibold text-slate-800 break-words">{job.schedule || '—'}</dd>
                    </div>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => void openCompany(job.id)}
                  className="w-full py-2.5 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-sm font-bold transition"
                >
                  <i className="fa-solid fa-building mr-1.5" />
                  {'View company profile & all job posts'}
                </button>
              </div>
            </div>

            <form
              id="apply-form"
              onSubmit={(event) => void handleSubmit(event)}
              className="jm-form space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display font-extrabold text-base text-cwNavy flex items-center gap-2">
                  <i className="fa-solid fa-paper-plane text-cwRed" />
                  <span>Quick Apply Online (#ClickWorker)</span>
                </h4>
                {isSeeker ? (
                  <span id="autofill-indicator" className="text-xs font-bold text-emerald-600">
                    Auto-filled from {session.user?.name ?? 'your profile'}
                  </span>
                ) : (
                  <span id="autofill-indicator" className="text-xs font-semibold text-cwBlue">
                    Instant ATS Sync
                  </span>
                )}
              </div>

              {session.status === 'loading' ? (
                <div role="status" className="text-sm text-slate-500 py-6">
                  <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" />
                  Checking your session…
                </div>
              ) : session.status === 'authenticated' && session.user?.role !== 'SEEKER' ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-amber-900">
                    Only Job Seeker accounts can apply for jobs. Sign in with a seeker account to continue.
                  </p>
                  <button
                    type="button"
                    onClick={() => window.openAuthModal?.('login', 'seeker')}
                    className="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold"
                  >
                    Log in as Job Seeker
                  </button>
                </div>
              ) : session.status !== 'authenticated' ? (
                <div className="rounded-2xl border border-blue-200 bg-cwBlueLight/50 p-4 space-y-3">
                  <div>
                    <p className="text-sm font-bold text-cwNavy">Sign in to apply</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Log in or create a free Job Seeker account, then pick the resume you want to send to
                      this employer.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => window.openAuthModal?.('login', 'seeker')}
                      className="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold"
                    >
                      Log In
                    </button>
                    <button
                      type="button"
                      onClick={() => window.openAuthModal?.('register', 'seeker')}
                      className="px-4 py-2.5 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-sm font-bold"
                    >
                      Create Seeker Account
                    </button>
                  </div>
                </div>
              ) : job.appliedByMe ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-bold text-emerald-800">
                    <i className="fa-solid fa-circle-check mr-1.5" />
                    You have already applied to this job.
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">Track its stage from My Portal.</p>
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="app-resume" className="block text-xs font-bold text-slate-700 mb-1">
                      Choose your resume *
                    </label>
                    {resumesLoading ? (
                      <div role="status" className="text-xs text-slate-500 py-2">
                        <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-1.5" />
                        Loading your resumes…
                      </div>
                    ) : resumesError ? (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-cwRed"
                      >
                        <p>{resumesError}</p>
                        <button
                          type="button"
                          onClick={() => retryResumes()}
                          className="mt-2 px-3 py-1.5 rounded-lg bg-white border border-red-200 font-bold"
                        >
                          Try again
                        </button>
                      </div>
                    ) : !resumes || resumes.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 space-y-2">
                        <p>You do not have a resume yet. Create one to apply with it.</p>
                        <button
                          type="button"
                          onClick={() => window.openResumeModal?.()}
                          className="px-3 py-2 rounded-lg bg-cwBlue text-white font-bold"
                        >
                          Create a resume
                        </button>
                      </div>
                    ) : (
                      <select
                        id="app-resume"
                        required
                        value={resumeId}
                        onChange={(event) => setResumeId(event.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      >
                        <option value="">Select a resume…</option>
                        {resumes.map((resume) => (
                          <option key={resume.id} value={resume.id}>
                            {resume.headline} — {resume.category}
                            {resume.published ? '' : ' (draft)'}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div>
                    <label htmlFor="app-cover" className="block text-xs font-bold text-slate-700 mb-1">
                      Short cover note (optional)
                    </label>
                    <textarea
                      id="app-cover"
                      rows={4}
                      maxLength={5000}
                      value={coverLetter}
                      onChange={(event) => setCoverLetter(event.target.value)}
                      placeholder="Tell the employer why you are a good fit for this role."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                    />
                  </div>
                  <div>
                    <label htmlFor="app-salary" className="block text-xs font-bold text-slate-700 mb-1">
                      Expected monthly salary in USD (optional)
                    </label>
                    <input
                      type="number"
                      id="app-salary"
                      min={0}
                      max={MAX_EXPECTED_SALARY}
                      step={1}
                      value={expectedSalary}
                      onChange={(event) => setExpectedSalary(event.target.value)}
                      placeholder="e.g. 800"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                    />
                  </div>
                  {submitError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-cwRed"
                    >
                      {submitError}
                    </div>
                  ) : null}
                </>
              )}

              <div className="jm-foot">
                <button
                  type="button"
                  onClick={() => closeJobModal()}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
                >
                  {' Cancel '}
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !isSeeker ||
                    job.appliedByMe === true ||
                    resumesLoading ||
                    !resumes ||
                    resumes.length === 0 ||
                    !resumeId
                  }
                  className="px-6 py-2.5 rounded-xl bg-cwRed hover:bg-cwRedDark disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md transition flex items-center gap-2"
                >
                  <span>
                    {submitting ? 'Submitting…' : job.appliedByMe ? 'Applied' : 'Submit Application'}
                  </span>
                  <i className={`fa-solid ${submitting ? 'fa-circle-notch fa-spin' : 'fa-check'}`} />
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
