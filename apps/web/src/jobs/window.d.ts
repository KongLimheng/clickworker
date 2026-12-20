/** Browser globals shared between the React jobs slice and legacy scripts. */
import type { JobDto } from '@repo/contracts';

import type { LegacyJobEditFields } from './edit';

export {};

declare global {
  interface Window {
    showToast?: (message: string) => void;
    openAuthModal?: (mode?: string, role?: string) => void;
    openResumeModal?: (id?: string | null) => void;
    openJobModal?: (id: string, keepNav?: boolean) => void;
    openJobSplit?: (id: string) => void;
    openCompany?: (id: string) => void;
    openPostJobModal?: () => void;
    closePostJobModal?: () => void;
    closeJobModal?: () => void;
    closeJobSplit?: () => void;
    stepJobModal?: (delta: number) => void;
    selectJobSplit?: (id: string) => void;
    jobSplitBack?: () => void;
    legacyReady?: boolean;
    filterJobs?: () => void;
    toggleSaveJob?: (event: unknown, id: string) => void;
    buildTemplateJD?: (data: {
      title: string;
      company: string;
      category: string;
      type: string;
      salary: string;
      location: string;
      notes: string;
    }) => string;
    cwApplyJobsSnapshot?: (payload: { jobs: unknown[]; savedIds: string[]; applications: unknown[] }) => void;
    cwJobsBridge?: {
      updateJob(id: string, fields: LegacyJobEditFields): Promise<JobDto>;
      isApiJobId(value: unknown): boolean;
      errorMessage(error: unknown): string;
    };
  }
}
