/** API-backed jobs slice for the root store. */
import type { ApplicationDto, CompanyDto, JobDto } from '@repo/contracts';
import type { RootSliceSet } from './sliceTypes';

export type LimitOption = '5' | '6' | '8' | '10' | '50' | 'ALL';

export interface JobsFilters {
  q: string;
  category: string;
  type: string;
  location: string;
}

export interface JobModalState {
  open: boolean;
  loading: boolean;
  error: string | null;
  job: JobDto | null;
  nav: JobDto[];
  navIndex: number;
}

export interface JobSplitState {
  open: boolean;
  loading: boolean;
  error: string | null;
  base: JobDto | null;
  selectedId: string | null;
  jobs: JobDto[];
  detail: boolean;
}

export interface CompanyState {
  open: boolean;
  loading: boolean;
  error: string | null;
  company: CompanyDto | null;
  jobs: JobDto[];
  highlightJobId: string | null;
}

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

export type JobsStateUpdate = Partial<JobsState> | ((current: JobsState) => JobsState);

/** Reads the remembered list/box view for the job board (legacy UI pref compatibility). */
function readStoredView(): 'list' | 'box' {
  try {
    const saved = localStorage.getItem('cw_view_jobs');
    return saved === 'box' ? 'box' : 'list';
  } catch {
    return 'list';
  }
}

export const initialJobsState: JobsState = {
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

export interface JobsSlice {
  jobs: JobsState;
  setJobs: (update: JobsStateUpdate) => void;
  setJobsView: (view: 'list' | 'box') => void;
  resetJobs: () => void;
}

export function createJobsSlice(set: RootSliceSet): JobsSlice {
  return {
    jobs: initialJobsState,
    setJobs: (update) =>
      set((state) => ({
        jobs: typeof update === 'function' ? update(state.jobs) : { ...state.jobs, ...update },
      })),
    setJobsView: (view) => set((state) => ({ jobs: { ...state.jobs, view } })),
    resetJobs: () => set({ jobs: { ...initialJobsState } }),
  };
}
