import { UnrecoverableError, type Job } from 'bullmq';

import type { JobsService } from '../modules/jobs/jobs.service.js';
import { expireJobsPayloadSchema } from './expire-jobs.schema.js';

export function createExpireJobsJob(jobs: JobsService) {
  return async (job: Job): Promise<{ expiredJobs: number }> => {
    const parsed = expireJobsPayloadSchema.safeParse(job.data);
    if (!parsed.success) {
      throw new UnrecoverableError('Invalid payload for expire-jobs job');
    }
    const expiredJobs = await jobs.expirePublished();
    return { expiredJobs };
  };
}
