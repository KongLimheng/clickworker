/**
 * Bridge between the React jobs slice and the remaining legacy screens. It
 * installs the globals legacy code still calls (openJobModal, openPostJobModal,
 * ...), mirrors API jobs/apps into read-only legacy snapshots, and emits a
 * lightweight count event so Header/Portal/Dashboard stay in sync until Slice 5.
 */
import { JobEditError, isApiBackedJob, legacyJobToUpdatePayload, type LegacyJobEditFields } from './edit';
import { jobsErrorMessage } from './errors';
import { mapApplicationToLegacy, mapJobToLegacy } from './format';
import {
  closeJobModal,
  getJobsState,
  jobSplitBack,
  openCompany,
  openJobModal,
  openJobSplit,
  openPostJobModal,
  closePostJobModal,
  reloadJobs,
  selectJobSplit,
  closeJobSplit,
  stepJobModal,
  startJobs,
  subscribeJobs,
  toggleSave,
  updateJob,
} from './store';

interface LegacyPayload {
  jobs: unknown[];
  savedIds: string[];
  applications: unknown[];
}

let legacyReady = false;
let pendingPayload: LegacyPayload | null = null;
let startedBridge = false;

/** Pushes mapped jobs/saved/apps into legacy globals and updates count badges. */
function applySnapshot(payload: LegacyPayload): void {
  const appBadge = document.getElementById('app-count-badge');
  if (appBadge) appBadge.textContent = String(payload.applications.length);
  if (typeof window.cwApplyJobsSnapshot === 'function') {
    window.cwApplyJobsSnapshot(payload);
  }
  window.dispatchEvent(
    new CustomEvent('cw-jobs-updated', {
      detail: {
        savedCount: payload.savedIds.length,
        applicationCount: payload.applications.length,
      },
    }),
  );
}

/** Builds the legacy snapshot payload from the current jobs slice state. */
function currentPayload(): LegacyPayload {
  const state = getJobsState();
  return {
    jobs: state.legacyJobs.map(mapJobToLegacy),
    savedIds: state.savedIds,
    applications: state.applications.map(mapApplicationToLegacy),
  };
}

/** Flushes the latest snapshot once the classic scripts have loaded. */
function flushLegacy(): void {
  legacyReady = true;
  const payload = pendingPayload ?? currentPayload();
  pendingPayload = null;
  applySnapshot(payload);
}

/** Installs legacy-callable job actions and starts the API-backed store once. */
export function installLegacyJobsBridge(): void {
  if (startedBridge) return;
  startedBridge = true;

  window.openJobModal = (id, keepNav) => {
    void openJobModal(String(id), keepNav === true);
  };
  window.openJobSplit = (id) => {
    void openJobSplit(String(id));
  };
  window.openCompany = (id) => {
    void openCompany(String(id));
  };
  window.openPostJobModal = () => openPostJobModal();
  window.filterJobs = () => {
    void reloadJobs();
  };
  window.toggleSaveJob = (event, id) => {
    const maybeEvent = event as { stopPropagation?: () => void } | null;
    maybeEvent?.stopPropagation?.();
    void toggleSave(String(id));
  };
  window.cwJobsBridge = {
    async updateJob(id: string, fields: LegacyJobEditFields) {
      const payload = legacyJobToUpdatePayload(fields);
      return updateJob(String(id), payload);
    },
    isApiJobId: (value) => isApiBackedJob(value, getJobsState()),
    errorMessage: (error) => (error instanceof JobEditError ? error.message : jobsErrorMessage(error)),
  };

  // Keep the remaining legacy screens' direct calls working until Slice 5.
  window.jobSplitBack = jobSplitBack;
  window.selectJobSplit = selectJobSplit;
  window.closeJobSplit = closeJobSplit;
  window.stepJobModal = stepJobModal;
  window.closeJobModal = closeJobModal;
  window.closePostJobModal = closePostJobModal;

  subscribeJobs(() => {
    const payload = currentPayload();
    if (legacyReady) applySnapshot(payload);
    else pendingPayload = payload;
  });

  window.addEventListener('legacy-ready', flushLegacy, { once: true });
  if (window.legacyReady) flushLegacy();
  startJobs();
}
