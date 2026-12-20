import type { ApplicationDto } from '@repo/contracts';

import { salaryDto } from '../../shared/serializers.js';
import type { ApplicationRecord } from './applications.repository.js';

export function serializeApplication(application: ApplicationRecord, includeSeeker = false): ApplicationDto {
  return {
    id: application.id,
    stage: application.stage,
    cvFileId: application.cvFileId,
    skills: application.skills,
    coverLetter: application.coverLetter,
    expectedSalary: application.expectedSalary,
    matchScore: application.matchScore,
    employerNote: application.employerNote,
    rejectionReason: application.rejectionReason,
    appliedAt: application.appliedAt.toISOString(),
    stageUpdatedAt: application.stageUpdatedAt.toISOString(),
    job: {
      id: application.job.id,
      title: application.job.title,
      companyName: application.job.companyName,
      companyLogoUrl: application.job.companyLogoUrl,
      category: application.job.category,
      type: application.job.type,
      location: application.job.location,
      salary: salaryDto(application.job),
    },
    resume: application.resume
      ? {
          id: application.resume.id,
          headline: application.resume.headline,
          applicantName: application.resume.applicantName,
          photoUrl: application.resume.photoUrl,
        }
      : null,
    ...(includeSeeker
      ? {
          seeker: {
            id: application.seeker.id,
            name: application.seeker.name,
            email: application.seeker.email,
            phone: application.seeker.phone,
            photoUrl: application.seeker.photoUrl,
          },
        }
      : {}),
  };
}
