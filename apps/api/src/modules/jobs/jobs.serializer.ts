import type { JobDto } from '@repo/contracts';
import type { Job } from '@repo/db';

import { iso, salaryDto } from '../../shared/serializers.js';

export { salaryDto };

export interface JobViewerFlags {
  savedByMe?: boolean;
  appliedByMe?: boolean;
}

export function serializeJob(job: Job, flags?: JobViewerFlags): JobDto {
  const expired =
    job.status === 'PUBLISHED' && job.expiresAt != null && job.expiresAt.getTime() <= Date.now();
  return {
    id: job.id,
    employerId: job.employerId,
    title: job.title,
    khmerTitle: job.khmerTitle,
    companyName: job.companyName,
    companyLogoUrl: job.companyLogoUrl,
    coverUrl: job.coverUrl,
    category: job.category,
    type: job.type,
    status: expired ? 'EXPIRED' : job.status,
    salary: salaryDto(job),
    location: job.location,
    posts: job.posts,
    schedule: job.schedule,
    description: job.description,
    requirements: job.requirements,
    benefits: job.benefits,
    views: job.views,
    publishedAt: iso(job.publishedAt),
    expiresAt: iso(job.expiresAt),
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
    ...(flags
      ? {
          savedByMe: flags.savedByMe ?? false,
          appliedByMe: flags.appliedByMe ?? false,
        }
      : {}),
  };
}
