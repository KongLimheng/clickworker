/**
 * API-backed state for the Jobs slice, managed by a Zustand vanilla store.
 * React components subscribe through `useStore`, while legacy screens call the
 * bridge actions. Every job list, saved bookmark, application and employer post
 * goes through the typed ClickworkerApi client.
 */
import type { ApplicationDto, CompanyDto, CreateJobRequestSchema, JobDto } from '@repo/contracts';
import type { z } from 'zod';
import { createStore } from 'zustand/vanilla';

import { session, type SessionSnapshot } from '../auth/session';
import { api } from '../lib/api';
import { pickCompanyMatch } from './company';
import type { JobUpdatePayload } from './edit';
import { jobsErrorMessage } from './errors';
import { companyFromJob, jobTypeFromLabel, jobTypeLabel, rankSimilarJobs } from './format';

/** Values offered by the "Show" page-size selector. */
export type LimitOption = '5' | '6' | '8' | '10' | '50' | 'ALL';

/** Client-side filters mirroring the Hero and Job Board controls. */
export interface JobsFilters {
  q: string;
  category: string;
  type: string;
  location: string;
}

/** Open Easy Apply modal state, including similar-job navigation. */
export interface JobModalState {
  open: boolean;
  loading: boolean;
  error: string | null;
  job: JobDto | null;
  nav: JobDto[];
  navIndex: number;
}

/** Open job detail split-panel state. */
export interface JobSplitState {
  open: boolean;
  loading: boolean;
  error: string | null;
  base: JobDto | null;
  selectedId: string | null;
  jobs: JobDto[];
  detail: boolean;
}

/** Open company profile modal state. */
export interface CompanyState {
  open: boolean;
  loading: boolean;
  error: string | null;
  company: CompanyDto | null;
  jobs: JobDto[];
  highlightJobId: string | null;
}

/** Complete snapshot rendered by the Jobs, JobModal, JobSplit and CompanyModal components. */
export interface JobsState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  jobs: JobDto[];
  total: number;
  filters: JobsFilters;
  savedOnly: boolean;
  limit: LimitOption;
  view: 'list' | 'box';
  savedCount: number;
  applicationCount: number;
  savedIds: string[];
  applications: ApplicationDto[];
  legacyJobs: JobDto[];
  savingIds: string[];
  modal: JobModalState;
  split: JobSplitState;
  company: CompanyState;
  postOpen: boolean;
  shareJob: JobDto | null;
}

/** Payload accepted by the post-job form and forwarded to POST /jobs. */
export type CreateJobInput = z.input<typeof CreateJobRequestSchema>;

const LIMIT_OPTIONS: readonly LimitOption[] = ['5', '6', '8', '10', '50', 'ALL'];

/** Reads the remembered list/box view for the job board (UI-only localStorage). */
function readStoredView(): 'list' | 'box' {
  try {
    const saved = localStorage.getItem('cw_view_jobs');
    return saved === 'box' ? 'box' : 'list';
  } catch {
    return 'list';
  }
}

/** Persists the job board list/box choice; failures fall back to this visit only. */
function storeView(view: 'list' | 'box'): void {
  try {
    localStorage.setItem('cw_view_jobs', view);
  } catch {
    // Private browsing can reject writes; the in-memory state still works.
  }
}

/** Shows a toast through the legacy toast helper when the legacy UI is loaded. */
export function showJobToast(message: string): void {
  if (typeof window.showToast === 'function') window.showToast(message);
}

/** Converts a page-size option to an API limit (ALL becomes the API maximum). */
function apiLimit(limit: LimitOption): number {
  return limit === 'ALL' ? 100 : Number(limit);
}

/** Converts UI filters to the query object accepted by GET /jobs. */
function toApiQuery(filters: JobsFilters): {
  q?: string;
  category?: string;
  type?: ReturnType<typeof jobTypeFromLabel>;
  location?: string;
} {
  const type = filters.type === 'ALL' ? undefined : jobTypeFromLabel(filters.type);
  return {
    ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
    ...(filters.category && filters.category !== 'ALL' ? { category: filters.category } : {}),
    ...(type ? { type } : {}),
    ...(filters.location && filters.location !== 'ALL' ? { location: filters.location } : {}),
  };
}

/** Applies the same filters client-side for GET /jobs/saved, which only paginates. */
function filterSavedJobs(jobs: JobDto[], filters: JobsFilters): JobDto[] {
  const query = filters.q.trim().toLowerCase();
  const typeLabel = filters.type === 'ALL' ? '' : filters.type.toLowerCase();
  return jobs.filter((job) => {
    if (filters.category !== 'ALL' && job.category !== filters.category) return false;
    if (typeLabel && jobTypeLabel(job.type).toLowerCase() !== typeLabel) return false;
    if (filters.location !== 'ALL' && !job.location.toLowerCase().includes(filters.location.toLowerCase())) {
      return false;
    }
    if (!query) return true;
    return [job.title, job.khmerTitle ?? '', job.category, job.description, job.companyName]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });
}

/** Merges newly fetched jobs into the legacy snapshot keeping the newest 100 unique rows. */
function mergeLegacyJobs(previous: JobDto[], next: JobDto[]): JobDto[] {
  const merged = new Map<string, JobDto>();
  next.forEach((job) => merged.set(job.id, job));
  previous.forEach((job) => {
    if (!merged.has(job.id)) merged.set(job.id, job);
  });
  return [...merged.values()].slice(0, 100);
}

/** Updates savedByMe on one job inside every cached list. */
function withSavedFlag(job: JobDto, jobId: string, saved: boolean): JobDto {
  return job.id === jobId ? { ...job, savedByMe: saved } : job;
}

const initialState: JobsState = {
  status: 'loading',
  error: null,
  jobs: [],
  total: 0,
  filters: { q: '', category: 'ALL', type: 'ALL', location: 'Phnom Penh' },
  savedOnly: false,
  limit: '6',
  view: readStoredView(),
  savedCount: 0,
  applicationCount: 0,
  savedIds: [],
  applications: [],
  legacyJobs: [],
  savingIds: [],
  modal: { open: false, loading: false, error: null, job: null, nav: [], navIndex: 0 },
  split: {
    open: false,
    loading: false,
    error: null,
    base: null,
    selectedId: null,
    jobs: [],
    detail: false,
  },
  company: { open: false, loading: false, error: null, company: null, jobs: [], highlightJobId: null },
  postOpen: false,
  shareJob: null,
};

export const jobsStore = createStore<JobsState>()(() => initialState);
let started = false;
let jobsRequestId = 0;
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let lastSessionKey = '';

/** Publishes the next immutable snapshot to Zustand React/bridge subscribers. */
function setState(update: Partial<JobsState> | ((current: JobsState) => JobsState)): void {
  if (typeof update === 'function') jobsStore.setState((current) => update(current));
  else jobsStore.setState(update);
}

/** Returns the current jobs slice snapshot. */
export function getJobsState(): JobsState {
  return jobsStore.getState();
}

/** Subscribes a listener to every jobs slice state change; returns an unsubscribe function. */
export function subscribeJobs(listener: () => void): () => void {
  return jobsStore.subscribe(listener);
}

/** Finds a job from any cached source so modals can reuse list rows. */
function findCachedJob(id: string): JobDto | undefined {
  const state = jobsStore.getState();
  return (
    state.jobs.find((job) => job.id === id) ??
    state.legacyJobs.find((job) => job.id === id) ??
    (state.modal.job?.id === id ? state.modal.job : undefined) ??
    state.modal.nav.find((job) => job.id === id) ??
    (state.split.base?.id === id ? state.split.base : undefined) ??
    state.split.jobs.find((job) => job.id === id) ??
    state.company.jobs.find((job) => job.id === id)
  );
}

/** Marks a job as saved/unsaved in every cached list and modal snapshot. */
function applySavedFlag(jobId: string, saved: boolean): void {
  setState((current) => ({
    ...current,
    jobs: current.jobs.map((job) => withSavedFlag(job, jobId, saved)),
    legacyJobs: current.legacyJobs.map((job) => withSavedFlag(job, jobId, saved)),
    modal: {
      ...current.modal,
      job: current.modal.job ? withSavedFlag(current.modal.job, jobId, saved) : null,
      nav: current.modal.nav.map((job) => withSavedFlag(job, jobId, saved)),
    },
    split: {
      ...current.split,
      base: current.split.base ? withSavedFlag(current.split.base, jobId, saved) : null,
      jobs: current.split.jobs.map((job) => withSavedFlag(job, jobId, saved)),
    },
  }));
}

/** Fetches every saved job page (100 per API page) so filters run on the full list. */
async function fetchAllSavedJobs(): Promise<JobDto[]> {
  const pageSize = 100;
  const all: JobDto[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = await api.jobs.saved({ limit: pageSize, page });
    all.push(...result.data);
    totalPages = result.meta.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
}

/** Loads the public job board or the authenticated user's saved list with current filters. */
export async function reloadJobs(): Promise<void> {
  const requestId = ++jobsRequestId;
  const { filters, savedOnly, limit } = jobsStore.getState();
  const snapshot = session.getSnapshot();
  setState({ status: 'loading', error: null });

  try {
    let jobs: JobDto[];
    let total: number;
    if (savedOnly && snapshot.status === 'authenticated') {
      const savedJobs = await fetchAllSavedJobs();
      const filtered = filterSavedJobs(savedJobs, filters);
      total = filtered.length;
      jobs = limit === 'ALL' ? filtered : filtered.slice(0, apiLimit(limit));
    } else {
      const result = await api.jobs.list({
        ...toApiQuery(filters),
        limit: apiLimit(limit),
        page: 1,
      });
      jobs = result.data;
      total = result.meta.total;
    }
    if (requestId !== jobsRequestId) return;
    setState((current) => ({
      ...current,
      status: 'ready',
      error: null,
      jobs,
      total,
      legacyJobs: mergeLegacyJobs(current.legacyJobs, jobs),
    }));
  } catch (error) {
    if (requestId !== jobsRequestId) return;
    setState({ status: 'error', error: jobsErrorMessage(error), jobs: [], total: 0 });
  }
}

/** Reloads saved bookmarks, my applications and employer jobs for compatibility snapshots. */
export async function refreshUserData(): Promise<void> {
  const snapshot = session.getSnapshot();
  if (snapshot.status !== 'authenticated' || !snapshot.user) {
    setState({
      savedCount: 0,
      applicationCount: 0,
      savedIds: [],
      applications: [],
    });
    return;
  }

  const userId = snapshot.user.id;
  try {
    const saved = await api.jobs.saved({ limit: 100, page: 1 });
    let applications: ApplicationDto[] = [];
    let applicationCount = 0;
    if (snapshot.user.role === 'SEEKER') {
      const mine = await api.applications.mine({ limit: 100, page: 1 });
      applications = mine.data;
      applicationCount = mine.meta.total;
    }
    let myJobs: JobDto[] = [];
    if (snapshot.user.role === 'EMPLOYER') {
      const mine = await api.jobs.mine({ limit: 100, page: 1 });
      myJobs = mine.data;
    }
    const latest = session.getSnapshot();
    if (latest.user?.id !== userId) return;
    setState((current) => ({
      ...current,
      savedIds: saved.data.map((job) => job.id),
      savedCount: saved.meta.total,
      applications,
      applicationCount,
      legacyJobs: mergeLegacyJobs(current.legacyJobs, [...saved.data, ...myJobs]),
    }));
  } catch {
    // Counts are best-effort compatibility data; the job board still renders.
  }
}

/** Runs at most one lazy debounce timer for the search box before reloading. */
function scheduleSearchReload(): void {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    searchTimer = null;
    void reloadJobs();
  }, 250);
}

/** Updates the keyword filter and reloads after a short typing debounce. */
export function setSearchQuery(q: string): void {
  setState((current) => ({
    ...current,
    filters: { ...current.filters, q },
    limit: '6',
  }));
  scheduleSearchReload();
}

/** Updates one non-search filter, resets the page size, and reloads immediately. */
export function setFilter(name: 'category' | 'type' | 'location', value: string): void {
  setState((current) => ({
    ...current,
    filters: { ...current.filters, [name]: value },
    limit: '6',
  }));
  void reloadJobs();
}

/** Clears every filter and saved-only switch back to the board defaults. */
export function resetFilters(): void {
  setState((current) => ({
    ...current,
    filters: { q: '', category: 'ALL', type: 'ALL', location: 'ALL' },
    savedOnly: false,
    limit: '6',
  }));
  void reloadJobs();
}

/** Toggles the saved-only view after checking that the visitor is signed in. */
export function toggleSavedFilter(): void {
  if (session.getSnapshot().status !== 'authenticated') {
    window.openAuthModal?.('login');
    showJobToast('Log in to see your bookmarked jobs');
    return;
  }
  setState((current) => ({ ...current, savedOnly: !current.savedOnly, limit: '6' }));
  void reloadJobs();
}

/** Changes how many jobs the board displays (5/6/10/50/ALL) and reloads. */
export function setLimit(value: LimitOption): void {
  if (!LIMIT_OPTIONS.includes(value)) return;
  setState({ limit: value });
  void reloadJobs();
}

/** Switches list/box presentation and remembers it as UI-only localStorage state. */
export function setView(view: 'list' | 'box'): void {
  setState({ view });
  storeView(view);
}

/** Saves or unsaves a job for the signed-in user and keeps counts/list flags in sync. */
export async function toggleSave(jobId: string): Promise<void> {
  if (session.getSnapshot().status !== 'authenticated') {
    window.openAuthModal?.('login');
    showJobToast('Log in to bookmark jobs');
    return;
  }
  if (jobsStore.getState().savingIds.includes(jobId)) return;
  const cached = findCachedJob(jobId);
  const isSaved = jobsStore.getState().savedIds.includes(jobId) || cached?.savedByMe === true;
  setState((current) => ({ ...current, savingIds: [...current.savingIds, jobId] }));
  try {
    if (isSaved) await api.jobs.unsave(jobId);
    else await api.jobs.save(jobId);
    const savedIds = jobsStore.getState().savedIds;
    const nextSaved = isSaved
      ? savedIds.filter((id) => id !== jobId)
      : [jobId, ...savedIds.filter((id) => id !== jobId)];
    setState((current) => ({
      ...current,
      savedIds: nextSaved,
      savedCount: Math.max(0, current.savedCount + (isSaved ? -1 : 1)),
      savingIds: current.savingIds.filter((id) => id !== jobId),
    }));
    applySavedFlag(jobId, !isSaved);
    showJobToast(isSaved ? 'Removed job from saved bookmarks' : 'Saved job to your bookmarks');
    if (jobsStore.getState().savedOnly) void reloadJobs();
  } catch (error) {
    setState((current) => ({
      ...current,
      savingIds: current.savingIds.filter((id) => id !== jobId),
    }));
    showJobToast(jobsErrorMessage(error));
  }
}

/** Opens the Easy Apply modal and loads the job plus similar jobs. */
export async function openJobModal(jobId: string, keepNav = false): Promise<void> {
  const id = String(jobId);
  const current = jobsStore.getState();
  if (keepNav && current.modal.open) {
    const index = current.modal.nav.findIndex((job) => job.id === id);
    if (index >= 0) {
      const job = current.modal.nav[index];
      if (job) setState((current) => ({ ...current, modal: { ...current.modal, job, navIndex: index } }));
      return;
    }
  }
  setState((current) => ({
    ...current,
    modal: { open: true, loading: true, error: null, job: null, nav: [], navIndex: 0 },
  }));
  try {
    const job = (await api.jobs.get(id)).job;
    const related = await api.jobs.list({ category: job.category, limit: 20, page: 1 });
    const nav = rankSimilarJobs(job, related.data);
    setState((current) => ({
      ...current,
      legacyJobs: mergeLegacyJobs(current.legacyJobs, [job]),
      modal: { open: true, loading: false, error: null, job, nav, navIndex: 0 },
    }));
  } catch (error) {
    setState((current) => ({
      ...current,
      modal: { ...current.modal, open: true, loading: false, error: jobsErrorMessage(error) },
    }));
  }
}

/** Moves the Easy Apply modal to the previous/next similar job. */
export function stepJobModal(delta: number): void {
  const state = jobsStore.getState();
  if (state.modal.nav.length < 2) return;
  const count = state.modal.nav.length;
  const navIndex = (state.modal.navIndex + delta + count) % count;
  const job = state.modal.nav[navIndex] ?? null;
  if (!job) return;
  setState((current) => ({ ...current, modal: { ...current.modal, job, navIndex } }));
}

/** Closes the Easy Apply modal and clears its transient job state. */
export function closeJobModal(): void {
  setState((current) => ({
    ...current,
    modal: { open: false, loading: false, error: null, job: null, nav: [], navIndex: 0 },
  }));
}

/** Opens the split-panel job detail view with the selected job and similar roles. */
export async function openJobSplit(jobId: string): Promise<void> {
  const id = String(jobId);
  setState((current) => ({
    ...current,
    split: {
      open: true,
      loading: true,
      error: null,
      base: null,
      selectedId: id,
      jobs: [],
      detail: true,
    },
  }));
  try {
    const job = (await api.jobs.get(id)).job;
    const related = await api.jobs.list({ category: job.category, limit: 20, page: 1 });
    const jobs = rankSimilarJobs(job, related.data);
    setState((current) => ({
      ...current,
      legacyJobs: mergeLegacyJobs(current.legacyJobs, [job]),
      split: {
        open: true,
        loading: false,
        error: null,
        base: job,
        selectedId: id,
        jobs,
        detail: true,
      },
    }));
  } catch (error) {
    setState((current) => ({
      ...current,
      split: { ...current.split, loading: false, error: jobsErrorMessage(error) },
    }));
  }
}

/** Selects one job in the split-panel list and shows its detail pane. */
export function selectJobSplit(jobId: string): void {
  setState((current) => ({ ...current, split: { ...current.split, selectedId: jobId, detail: true } }));
}

/** Returns the split panel to its list column on small screens. */
export function jobSplitBack(): void {
  setState((current) => ({ ...current, split: { ...current.split, detail: false } }));
}

/** Closes the split-panel job detail view. */
export function closeJobSplit(): void {
  setState((current) => ({
    ...current,
    split: {
      open: false,
      loading: false,
      error: null,
      base: null,
      selectedId: null,
      jobs: [],
      detail: false,
    },
  }));
}

/** Opens the company profile modal, resolving the public company and its open jobs. */
export async function openCompany(jobId: string): Promise<void> {
  const id = String(jobId);
  setState((current) => ({
    ...current,
    company: { open: true, loading: true, error: null, company: null, jobs: [], highlightJobId: id },
  }));
  try {
    const cached = findCachedJob(id);
    const job = cached ?? (await api.jobs.get(id)).job;
    let company: CompanyDto | null = null;
    try {
      const listed = await api.companies.list({ q: job.companyName, limit: 10, page: 1 });
      company = pickCompanyMatch(listed.data, job.companyName) ?? listed.data[0] ?? null;
      if (company?.slug) {
        try {
          company = (await api.companies.get(company.slug)).company;
        } catch {
          // Keep the list row when the slug detail lookup fails.
        }
      }
    } catch {
      // Fall back to the job fields below when the directory is unreachable.
    }
    if (!company) company = companyFromJob(job, 1);
    let jobs: JobDto[] = [];
    try {
      const result = await api.jobs.list({
        employerId: company.id || job.employerId,
        limit: 50,
        page: 1,
      });
      jobs = result.data;
    } catch {
      jobs = [];
    }
    if (jobs.length === 0) jobs = [job];
    const openJobs = Math.max(company.openJobs, jobs.length);
    setState((current) => ({
      ...current,
      company: {
        open: true,
        loading: false,
        error: null,
        company: { ...company, openJobs },
        jobs,
        highlightJobId: id,
      },
    }));
  } catch (error) {
    setState((current) => ({
      ...current,
      company: { ...current.company, loading: false, error: jobsErrorMessage(error) },
    }));
  }
}

/** Closes the company profile modal. */
export function closeCompany(): void {
  setState((current) => ({
    ...current,
    company: { open: false, loading: false, error: null, company: null, jobs: [], highlightJobId: null },
  }));
}

/** Opens the post-job modal for employer accounts, prompting others to sign in. */
export function openPostJobModal(): void {
  const snapshot = session.getSnapshot();
  if (snapshot.status === 'loading') return;
  if (!snapshot.user) {
    window.openAuthModal?.('register', 'employer');
    showJobToast('Create an Employer account first to post a job');
    return;
  }
  if (snapshot.user.role !== 'EMPLOYER') {
    showJobToast('Only Employer accounts can post vacancies. Log in with an Employer account.');
    return;
  }
  setState({ postOpen: true });
}

/** Closes the post-job modal without submitting. */
export function closePostJobModal(): void {
  setState({ postOpen: false });
}

/** Creates a published job through POST /jobs and refreshes the board and employer snapshot. */
export async function createJob(input: CreateJobInput): Promise<JobDto> {
  const result = await api.jobs.create({ ...input, status: 'PUBLISHED' });
  const job = result.job;
  setState((current) => ({
    ...current,
    postOpen: false,
    legacyJobs: mergeLegacyJobs(current.legacyJobs, [job]),
  }));
  showJobToast(`Published "${job.title}" for ${job.companyName} to the live ClickWorker job board!`);
  await Promise.all([reloadJobs(), refreshUserData()]);
  return job;
}

/** Updates one job through PATCH /jobs/:id and refreshes cached board/dashboard snapshots. */
export async function updateJob(jobId: string, payload: JobUpdatePayload): Promise<JobDto> {
  const result = await api.jobs.update(jobId, payload);
  const job = result.job;
  setState((current) => ({
    ...current,
    jobs: current.jobs.map((item) => (item.id === job.id ? job : item)),
    legacyJobs: mergeLegacyJobs(current.legacyJobs, [job]),
    modal: current.modal.job?.id === job.id ? { ...current.modal, job } : current.modal,
    split: {
      ...current.split,
      base: current.split.base?.id === job.id ? job : current.split.base,
      jobs: current.split.jobs.map((item) => (item.id === job.id ? job : item)),
    },
  }));
  await Promise.all([reloadJobs(), refreshUserData()]);
  return job;
}

/** Submits an Easy Apply application and updates applied flags and portal counts. */
export async function applyToJob(
  jobId: string,
  payload: {
    resumeId?: string | null;
    cvFileId?: string | null;
    skills?: string[];
    coverLetter?: string | null;
    expectedSalary?: number | null;
  },
): Promise<ApplicationDto> {
  const result = await api.jobs.apply(jobId, payload);
  const application = result.application;
  setState((current) => ({
    ...current,
    jobs: current.jobs.map((job) => (job.id === jobId ? { ...job, appliedByMe: true } : job)),
    legacyJobs: current.legacyJobs.map((job) => (job.id === jobId ? { ...job, appliedByMe: true } : job)),
    modal: {
      ...current.modal,
      job: current.modal.job ? { ...current.modal.job, appliedByMe: true } : null,
    },
    applications: [application, ...current.applications],
    applicationCount: current.applicationCount + 1,
  }));
  void refreshUserData();
  return application;
}

/** Opens the share dialog for one job card/modal. */
export function openShareJob(job: JobDto): void {
  setState({ shareJob: job });
}

/** Closes the share dialog. */
export function closeShareJob(): void {
  setState({ shareJob: null });
}

/** Reacts to auth changes by reloading public flags and per-user saved/app data. */
function handleSession(snapshot: SessionSnapshot): void {
  const key = `${snapshot.status}:${snapshot.user?.id ?? ''}:${snapshot.user?.role ?? ''}`;
  if (key === lastSessionKey) return;
  lastSessionKey = key;
  if (snapshot.status === 'loading') return;
  if (snapshot.status === 'anonymous') {
    setState((current) => ({
      ...current,
      savedOnly: false,
      savedCount: 0,
      applicationCount: 0,
      savedIds: [],
      applications: [],
    }));
    void reloadJobs();
    return;
  }
  void reloadJobs();
  void refreshUserData();
}

/** Starts session subscription and initial job loading once; safe to call repeatedly. */
export function startJobs(): void {
  if (started) return;
  started = true;
  const snapshot = session.getSnapshot();
  lastSessionKey = `${snapshot.status}:${snapshot.user?.id ?? ''}:${snapshot.user?.role ?? ''}`;
  session.subscribe(handleSession);
  void reloadJobs();
  if (snapshot.status === 'authenticated') void refreshUserData();
}
