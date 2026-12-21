import type { ApiUser, CompanyDto } from '@repo/contracts';
import type { User } from '@repo/db';

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function serializeUser(user: User, options: { includePrivate?: boolean } = {}): ApiUser {
  const result: ApiUser = {
    id: user.id,
    role: user.role,
    status: user.status,
    email: user.email,
    phone: user.phone,
    name: user.name,
    photoUrl: user.photoUrl,
    telegram: user.telegram,
    linkedin: user.linkedin,
    location: user.location,
    headline: user.headline,
    preferredWorkType: user.preferredWorkType,
    skills: user.skills,
    languages: user.languages,
    yearsExperience: user.yearsExperience,
    companyName: user.companyName,
    companySlug: user.companySlug,
    companyLogoUrl: user.companyLogoUrl,
    contactName: user.contactName,
    contactTitle: user.contactTitle,
    companySector: user.companySector,
    companySize: user.companySize,
    companyAddress: user.companyAddress,
    companyWebsite: user.companyWebsite,
    companyDescription: user.companyDescription,
    lastLoginAt: iso(user.lastLoginAt),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
  if (options.includePrivate && user.role === 'EMPLOYER') {
    result.freeResumeUnlocks = user.freeResumeUnlocks;
  }
  return result;
}

export type CompanyRecord = User & { _count?: { jobs?: number } };

export function serializeCompany(
  employer: CompanyRecord,
  options: { openJobs?: number; includeContact?: boolean } = {},
): CompanyDto {
  const includeContact = options.includeContact ?? true;
  return {
    id: employer.id,
    name: employer.companyName || employer.contactName || 'Employer',
    slug: employer.companySlug,
    logoUrl: employer.companyLogoUrl,
    sector: employer.companySector,
    size: employer.companySize,
    address: employer.companyAddress,
    website: employer.companyWebsite,
    description: employer.companyDescription,
    contactName: includeContact ? employer.contactName : null,
    contactTitle: includeContact ? employer.contactTitle : null,
    openJobs: options.openJobs ?? employer._count?.jobs ?? 0,
    createdAt: employer.createdAt.toISOString(),
  };
}
