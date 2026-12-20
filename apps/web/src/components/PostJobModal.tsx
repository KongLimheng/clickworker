import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { SECTORS } from '@repo/contracts';
import type { JobType } from '@repo/contracts';

import { useSession } from '../auth/useSession';
import { api } from '../lib/api';
import { COVER_ACCEPT, validateCoverImageFile } from '../jobs/files';
import { JOB_TYPE_OPTIONS, jobTypeLabel } from '../jobs/format';
import { jobsErrorMessage } from '../jobs/errors';
import { useOverlayBodyLock } from '../jobs/hooks';
import { closePostJobModal, createJob, showJobToast } from '../jobs/store';
import { useJobs } from '../jobs/useJobs';

const MAX_SALARY = 1_000_000;

interface PostJobForm {
  title: string;
  category: string;
  type: JobType;
  salaryMin: string;
  salaryMax: string;
  salaryNegotiable: boolean;
  location: string;
  posts: string;
  hrContact: string;
  coverUrl: string | null;
  description: string;
}

/** Default values for a fresh post-job form. */
function emptyForm(): PostJobForm {
  return {
    title: '',
    category: SECTORS[0],
    type: 'FULL_TIME',
    salaryMin: '',
    salaryMax: '',
    salaryNegotiable: false,
    location: 'Phnom Penh',
    posts: '1',
    hrContact: '',
    coverUrl: null,
    description: '',
  };
}

/** Parses an optional non-negative integer salary field, or null when blank. */
function parseSalary(value: string): number | null {
  if (!value.trim()) return null;
  return Number(value);
}

/** Builds a plain-text job description template when the legacy AI helper is unavailable. */
function fallbackDescription(data: {
  title: string;
  company: string;
  category: string;
  type: string;
  salary: string;
  location: string;
}): string {
  return `${data.company} is hiring a ${data.title} (${data.type}) in ${data.location}.\n\nResponsibilities:\n- Deliver high-quality work in the ${data.category} team\n- Coordinate with team members and clients\n- Keep records and report progress\n\nRequirements:\n- Relevant experience or willingness to learn\n- Good communication skills\n- Reliable and organized\n\nWhat we offer:\n- ${data.salary ? `Salary: ${data.salary}` : 'Competitive salary based on experience'}\n- Training and career growth\n- Friendly, supportive team\n\nHow to apply: submit your application online through the #ClickWorker job board.`;
}

export default function PostJobModal() {
  const state = useJobs();
  const session = useSession();
  const open = state.postOpen;
  const isEmployer = session.status === 'authenticated' && session.user?.role === 'EMPLOYER';
  const [form, setForm] = useState<PostJobForm>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);

  useOverlayBodyLock(open);

  useEffect(() => {
    if (!open) return;
    const user = session.user;
    setForm({
      ...emptyForm(),
      category: SECTORS[0],
      hrContact: user
        ? `${user.contactName ?? 'HR Team'}${(user.phone ?? user.email) ? ` (${user.phone ?? user.email})` : ''}`
        : '',
    });
    setError(null);
    setCoverError(null);
    setCoverUploading(false);
  }, [open, session.user]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) closePostJobModal();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, submitting]);

  if (!open) {
    return (
      <div
        id="post-job-modal"
        className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
      />
    );
  }

  const updateField = <K extends keyof PostJobForm>(key: K, value: PostJobForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleCoverFile = async (file: File | undefined) => {
    if (!file) return;
    const validation = validateCoverImageFile(file);
    if (validation) {
      setCoverError(validation);
      return;
    }
    setCoverUploading(true);
    setCoverError(null);
    try {
      const uploaded = await api.upload(file, { kind: 'IMAGE', visibility: 'PUBLIC' });
      updateField('coverUrl', uploaded.url);
    } catch (uploadError) {
      setCoverError(jobsErrorMessage(uploadError));
    } finally {
      setCoverUploading(false);
    }
  };

  const removeCover = () => {
    updateField('coverUrl', null);
    setCoverError(null);
    const input = document.getElementById('new-job-cover-input') as HTMLInputElement | null;
    if (input) input.value = '';
  };

  const salaryPreview = () => {
    if (form.salaryNegotiable) return 'Negotiable';
    const min = parseSalary(form.salaryMin);
    const max = parseSalary(form.salaryMax);
    if (min != null && max != null) {
      return `$${min.toLocaleString('en-US')} – $${max.toLocaleString('en-US')}`;
    }
    if (min != null) return `From $${min.toLocaleString('en-US')}`;
    if (max != null) return `Up to $${max.toLocaleString('en-US')}`;
    return 'Negotiable';
  };

  const insertFormatting = (kind: 'bold' | 'head' | 'list') => {
    const textarea = document.getElementById('new-job-desc') as HTMLTextAreaElement | null;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = form.description.slice(start, end);
    const value = form.description;
    const lead = start > 0 && value[start - 1] !== '\n' ? '\n' : '';
    const output =
      kind === 'bold'
        ? `**${selected || 'bold text'}**`
        : kind === 'head'
          ? `${lead}## ${selected || 'Heading'}\n`
          : lead +
            (selected || 'List item')
              .split('\n')
              .map((line) => `- ${line}`)
              .join('\n');
    setForm((current) => ({
      ...current,
      description: current.description.slice(0, start) + output + current.description.slice(end),
    }));
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + output.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  const generateDescription = () => {
    if (!form.title.trim()) {
      showJobToast('Enter a job title first so the AI knows what to write');
      document.getElementById('new-job-title')?.focus();
      return;
    }
    const company = session.user?.companyName || 'Clickworker Co., Ltd.';
    const data = {
      title: form.title.trim(),
      company,
      category: form.category,
      type: jobTypeLabel(form.type),
      salary: salaryPreview(),
      location: form.location.trim() || 'Phnom Penh',
      notes: form.description,
    };
    const text =
      typeof window.buildTemplateJD === 'function' ? window.buildTemplateJD(data) : fallbackDescription(data);
    updateField('description', text);
    showJobToast('Draft ready from the built-in template. Review and edit before publishing.');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const title = form.title.trim();
    const description = form.description.trim();
    const location = form.location.trim();
    const posts = Number(form.posts);
    if (title.length < 3) {
      setError('Enter a job title of at least 3 characters.');
      return;
    }
    if (location.length < 2) {
      setError('Enter a job location.');
      return;
    }
    if (description.length < 20) {
      setError('Write a job description of at least 20 characters.');
      return;
    }
    if (coverUploading) {
      setError('Wait for the cover image upload to finish before publishing.');
      return;
    }
    if (!Number.isInteger(posts) || posts < 1 || posts > 999) {
      setError('Open positions must be a whole number between 1 and 999.');
      return;
    }
    const salaryMin = parseSalary(form.salaryMin);
    const salaryMax = parseSalary(form.salaryMax);
    for (const value of [salaryMin, salaryMax]) {
      if (value != null && (!Number.isInteger(value) || value < 0 || value > MAX_SALARY)) {
        setError('Salary values must be whole numbers between 0 and 1,000,000.');
        return;
      }
    }
    if (salaryMin != null && salaryMax != null && salaryMin > salaryMax) {
      setError('Maximum salary must be at least the minimum.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await createJob({
        title,
        coverUrl: form.coverUrl,
        category: form.category,
        type: form.type,
        salaryMin,
        salaryMax,
        salaryPeriod: 'MONTH',
        salaryNegotiable: form.salaryNegotiable,
        location,
        posts,
        schedule: form.hrContact.trim() ? `HR Contact: ${form.hrContact.trim()}` : null,
        description,
        requirements: [],
        benefits: ['Cloud ATS Verified', 'Competitive Salary', 'Career Growth'],
      });
      setForm(emptyForm());
    } catch (err) {
      setError(jobsErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="post-job-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-job-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="pj-card bg-white shadow-2xl border border-slate-200 overflow-hidden">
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
            onClick={() => closePostJobModal()}
            className="w-9 h-9 shrink-0 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {!isEmployer ? (
          <div className="p-6 space-y-4">
            <p className="text-sm font-semibold text-slate-700">
              Sign in with an Employer account to post a vacancy.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.openAuthModal?.('login', 'employer')}
                className="px-4 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-bold"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => window.openAuthModal?.('register', 'employer')}
                className="px-4 py-2.5 rounded-xl border-2 border-cwBlue text-cwBlue text-sm font-bold"
              >
                Create Employer Account
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="pj-form">
            <div className="pj-body space-y-4">
              <div>
                <label htmlFor="new-job-company" className="block text-xs font-bold text-slate-700 mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  id="new-job-company"
                  readOnly
                  value={session.user?.companyName ?? 'Not set in your employer profile'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Jobs are published under your employer profile company name.
                </p>
              </div>
              <div>
                <label htmlFor="new-job-title" className="block text-xs font-bold text-slate-700 mb-1">
                  Job Title *
                </label>
                <input
                  type="text"
                  id="new-job-title"
                  required
                  value={form.title}
                  onChange={(event) => updateField('title', event.target.value)}
                  placeholder="e.g. Junior Software Developer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-700">
                      Cover image <span className="font-normal text-slate-400">(optional)</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Shown on the job card and job detail. JPG, PNG or WebP up to 30 MB.
                    </p>
                  </div>
                  {form.coverUrl ? (
                    <button
                      type="button"
                      id="new-job-cover-remove"
                      onClick={removeCover}
                      disabled={coverUploading}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-cwRed hover:bg-cwRedLight disabled:opacity-50"
                    >
                      <i className="fa-solid fa-trash-can mr-1" /> Remove
                    </button>
                  ) : null}
                </div>
                {form.coverUrl ? (
                  <div
                    id="new-job-cover-preview"
                    className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={form.coverUrl}
                      alt="Job cover preview"
                      className="pj-cover w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="mt-3">
                    <button
                      type="button"
                      id="new-job-cover-upload"
                      onClick={() => document.getElementById('new-job-cover-input')?.click()}
                      disabled={coverUploading}
                      className="inline-flex items-center gap-2 rounded-xl bg-cwBlueLight px-3 py-2 text-xs font-bold text-cwBlue hover:bg-blue-100 disabled:opacity-60"
                    >
                      <i className={`fa-solid ${coverUploading ? 'fa-spinner fa-spin' : 'fa-image'}`} />
                      {coverUploading ? 'Uploading cover...' : 'Upload cover'}
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  id="new-job-cover-input"
                  accept={COVER_ACCEPT}
                  className="hidden"
                  aria-label="Upload job cover image"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    void handleCoverFile(file);
                  }}
                />
                {coverError ? (
                  <p
                    id="new-job-cover-error"
                    role="alert"
                    className="mt-2 text-[11px] font-semibold text-cwRed"
                  >
                    {coverError}
                  </p>
                ) : null}
                {coverUploading ? (
                  <p role="status" className="mt-2 text-[11px] text-slate-500">
                    Uploading cover image...
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-job-category" className="block text-xs font-bold text-slate-700 mb-1">
                    Sector / Category *
                  </label>
                  <select
                    id="new-job-category"
                    value={form.category}
                    onChange={(event) => updateField('category', event.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  >
                    {SECTORS.map((sector) => (
                      <option key={sector} value={sector}>
                        {sector}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-job-type" className="block text-xs font-bold text-slate-700 mb-1">
                    Employment Type *
                  </label>
                  <select
                    id="new-job-type"
                    value={form.type}
                    onChange={(event) => updateField('type', event.target.value as JobType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  >
                    {JOB_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-job-salary-min" className="block text-xs font-bold text-slate-700 mb-1">
                    Minimum monthly salary (USD)
                  </label>
                  <input
                    type="number"
                    id="new-job-salary-min"
                    min={0}
                    max={MAX_SALARY}
                    step={1}
                    value={form.salaryMin}
                    onChange={(event) => updateField('salaryMin', event.target.value)}
                    placeholder="e.g. 500"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  />
                </div>
                <div>
                  <label htmlFor="new-job-salary-max" className="block text-xs font-bold text-slate-700 mb-1">
                    Maximum monthly salary (USD)
                  </label>
                  <input
                    type="number"
                    id="new-job-salary-max"
                    min={0}
                    max={MAX_SALARY}
                    step={1}
                    value={form.salaryMax}
                    onChange={(event) => updateField('salaryMax', event.target.value)}
                    placeholder="e.g. 800"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.salaryNegotiable}
                  onChange={(event) => updateField('salaryNegotiable', event.target.checked)}
                  className="rounded border-slate-300"
                />
                Salary is negotiable
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="new-job-location" className="block text-xs font-bold text-slate-700 mb-1">
                    Location *
                  </label>
                  <input
                    type="text"
                    id="new-job-location"
                    required
                    value={form.location}
                    onChange={(event) => updateField('location', event.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  />
                </div>
                <div>
                  <label htmlFor="new-job-posts" className="block text-xs font-bold text-slate-700 mb-1">
                    Open positions *
                  </label>
                  <input
                    type="number"
                    id="new-job-posts"
                    min={1}
                    max={999}
                    step={1}
                    value={form.posts}
                    onChange={(event) => updateField('posts', event.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="new-job-hr-contact" className="block text-xs font-bold text-slate-700 mb-1">
                  HR Contact & Phone/Telegram (optional)
                </label>
                <input
                  type="text"
                  id="new-job-hr-contact"
                  value={form.hrContact}
                  onChange={(event) => updateField('hrContact', event.target.value)}
                  placeholder="e.g. VET Por — hr@clickworker.com.kh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label htmlFor="new-job-desc" className="block text-xs font-bold text-slate-700">
                    Job Description & Requirements *
                  </label>
                  <button
                    type="button"
                    id="ai-desc-btn"
                    onClick={() => generateDescription()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cwBlueLight text-cwBlue hover:bg-blue-100 text-[11px] font-bold transition disabled:opacity-60"
                  >
                    <i className="fa-solid fa-wand-magic-sparkles" />
                    <span>{form.description ? 'Regenerate draft' : 'Generate with AI'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-1.5 text-xs text-slate-700">
                  <button
                    type="button"
                    onClick={() => insertFormatting('bold')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-extrabold"
                  >
                    Bold
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('head')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-bold"
                  >
                    <i className="fa-solid fa-heading" />
                    {' Heading'}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('list')}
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
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  style={{ resize: 'vertical', minHeight: '9rem' }}
                  placeholder="Write your own, or fill in the title above and click Generate with AI. You can edit the result."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-cwRed"
                >
                  {error}
                </div>
              ) : null}
            </div>
            <div className="pj-foot">
              <button
                type="button"
                onClick={() => closePostJobModal()}
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                {' Cancel '}
              </button>
              <button
                type="submit"
                disabled={submitting || coverUploading}
                className="px-6 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark disabled:opacity-50 text-white text-sm font-bold transition shadow-md"
              >
                {submitting ? 'Publishing…' : coverUploading ? 'Uploading cover…' : 'Publish Job Now'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
