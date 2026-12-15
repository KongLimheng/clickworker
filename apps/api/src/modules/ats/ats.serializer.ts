import type { AtsCandidateDto } from '@repo/contracts';

import type { AtsCandidateRecord } from './ats.repository.js';

export function serializeAtsCandidate(candidate: AtsCandidateRecord): AtsCandidateDto {
  return {
    id: candidate.id,
    stage: candidate.stage,
    score: candidate.score,
    tag: candidate.tag,
    note: candidate.note,
    selectedAt: candidate.createdAt.toISOString(),
    updatedAt: candidate.updatedAt.toISOString(),
    jobId: candidate.jobId,
    jobTitle: candidate.job?.title ?? null,
    employerId: candidate.employerId,
    companyName: candidate.employer.companyName || candidate.employer.contactName || 'Employer',
    resume: {
      id: candidate.resume.id,
      headline: candidate.resume.headline,
      applicantName: candidate.resume.applicantName,
      photoUrl: candidate.resume.photoUrl,
      category: candidate.resume.category,
      location: candidate.resume.location,
    },
  };
}
