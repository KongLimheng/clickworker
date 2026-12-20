import { calculateResumePrice, type ResumeDto } from '@repo/contracts';
import type { Role } from '@repo/db';

import { fileUrl, salaryDto } from '../../shared/serializers.js';
import type { ResumeRecord } from './resumes.repository.js';

export interface ResumeViewer {
  id?: string | null;
  role?: Role | null;
  /** Employer has an active PAID/FREE unlock. */
  unlocked?: boolean;
  freeUnlocksLeft?: number;
}

export interface ResumeSerializerOptions {
  /** Public API base URL without a trailing slash. */
  publicBaseUrl: string;
}

const REDACTED_SUMMARY_LENGTH = 160;

function redactedSummary(summary: string): string {
  if (summary.length <= REDACTED_SUMMARY_LENGTH) return summary;
  return `${summary.slice(0, REDACTED_SUMMARY_LENGTH)}…`;
}

export function serializeResume(
  resume: ResumeRecord,
  options: ResumeSerializerOptions,
  viewer: ResumeViewer = {},
): ResumeDto {
  const isOwner = Boolean(viewer.id && viewer.id === resume.ownerId);
  const isAdmin = viewer.role === 'ADMIN';
  const fullAccess = isOwner || isAdmin || Boolean(viewer.unlocked);
  const price = calculateResumePrice(resume);

  const dto: ResumeDto = {
    id: resume.id,
    ownerId: resume.ownerId,
    applicantName: resume.applicantName || resume.owner.name || 'Job Seeker',
    photoUrl: resume.photoUrl ?? resume.owner.photoUrl ?? null,
    headline: resume.headline,
    khmerHeadline: resume.khmerHeadline,
    category: resume.category,
    workType: resume.workType,
    salary: salaryDto(resume),
    location: resume.location,
    provinces: resume.provinces,
    coverUrl: resume.coverUrl,
    yearsExperience: resume.yearsExperience,
    skills: resume.skills,
    languages: resume.languages,
    summary: fullAccess ? resume.summary : redactedSummary(resume.summary),
    background: fullAccess ? resume.background : null,
    highlights: fullAccess ? resume.highlights : [],
    tools: fullAccess ? resume.tools : null,
    availability: resume.availability,
    status: resume.status,
    published: resume.published,
    experience: fullAccess
      ? resume.experiences.map((entry) => ({
          id: entry.id,
          title: entry.title,
          company: entry.company,
          period: entry.period,
          location: entry.location,
          duties: entry.duties,
          wins: entry.wins,
        }))
      : [],
    education: fullAccess
      ? resume.education.map((entry) => ({
          id: entry.id,
          degree: entry.degree,
          institution: entry.institution,
          year: entry.year,
        }))
      : [],
    certifications: fullAccess
      ? resume.certifications.map((entry) => ({
          id: entry.id,
          program: entry.program,
          issuer: entry.issuer,
          year: entry.year,
        }))
      : [],
    references: fullAccess
      ? resume.references.map((entry) => ({
          id: entry.id,
          name: entry.name,
          position: entry.position,
          phone: entry.phone,
          email: entry.email,
        }))
      : [],
    attachmentCount: resume.files.length,
    contactLocked: !fullAccess,
    price: price.total,
    createdAt: resume.createdAt.toISOString(),
    updatedAt: resume.updatedAt.toISOString(),
  };

  if (fullAccess) {
    dto.attachments = [...resume.files]
      .sort((a, b) => Number(b.kind === 'CV') - Number(a.kind === 'CV') || a.sortOrder - b.sortOrder)
      .map((resumeFile) => ({
        id: resumeFile.file.id,
        name: resumeFile.file.originalName,
        mimeType: resumeFile.file.mimeType,
        size: resumeFile.file.size,
        kind: resumeFile.kind,
        url: fileUrl(options.publicBaseUrl, resumeFile.file.id),
      }));
    dto.contact = {
      phone: resume.phone,
      email: resume.email,
      telegram: resume.telegram,
      linkedin: resume.linkedin,
    };
  }
  if (viewer.role === 'EMPLOYER' || viewer.role === 'ADMIN') {
    dto.priceBreakdown = price.parts;
  }
  if (viewer.role === 'EMPLOYER') {
    dto.hasPurchased = Boolean(viewer.unlocked);
    if (viewer.freeUnlocksLeft !== undefined) dto.freeUnlocksLeft = viewer.freeUnlocksLeft;
  }
  if (isOwner || isAdmin) {
    dto.approval = resume.approval ?? undefined;
    dto.reviewNote = resume.reviewNote;
  }
  return dto;
}
