import { UnrecoverableError, type Job } from 'bullmq';

import type { ResumesService } from '../modules/resumes/resumes.service.js';
import { publishResumesPayloadSchema } from './publish-resumes.schema.js';

export function createPublishResumesJob(resumes: ResumesService) {
  return async (job: Job): Promise<{ publishedResumes: number }> => {
    const parsed = publishResumesPayloadSchema.safeParse(job.data);
    if (!parsed.success) {
      throw new UnrecoverableError('Invalid payload for publish-resumes job');
    }
    const publishedResumes = await resumes.publishScheduled();
    return { publishedResumes };
  };
}
