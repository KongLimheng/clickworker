/**
 * Maps API users to the shape the un-migrated legacy screens expect on their
 * global currentUser variable.
 */
import type { ApiUser, WorkType } from '@repo/contracts';

/**
 * Shape the current legacy screens expect on the global `currentUser`.
 * Keep the names aligned with public/legacy/* until a screen is migrated.
 */
export interface LegacyUser {
  id: string;
  role: 'seeker' | 'employer' | 'admin';
  name: string;
  email: string;
  phone: string;
  company: string;
  contactName: string;
  contactTitle: string;
  sector: string;
  companySize: string;
  logo: string;
  photo: string;
  freeResumes: number;
  suspended: boolean;
  about: string;
  website: string;
  address: string;
  skill: string;
  preference: string;
}

/** API role enum -> lowercase role names used by legacy screens. */
const ROLE_MAP = {
  SEEKER: 'seeker',
  EMPLOYER: 'employer',
  ADMIN: 'admin',
} as const satisfies Record<ApiUser['role'], LegacyUser['role']>;

/** Legacy preference labels mapped from API work types. */
const WORK_TYPE_LABELS: Record<WorkType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  FREELANCE: 'Freelance',
  REMOTE: 'Freelance / Remote',
  CONTRACT: 'Contract',
};

/**
 * Maps an API user to the legacy `currentUser` shape so the un-migrated
 * screens keep rendering the signed-in account without reading localStorage.
 */
export function toLegacyUser(user: ApiUser): LegacyUser {
  return {
    id: user.id,
    role: ROLE_MAP[user.role],
    name: user.name ?? user.contactName ?? user.companyName ?? user.email ?? user.phone ?? 'Clickworker user',
    email: user.email ?? '',
    phone: user.phone ?? '',
    company: user.companyName ?? '',
    contactName: user.contactName ?? user.name ?? '',
    contactTitle: user.contactTitle ?? '',
    sector: user.companySector ?? '',
    companySize: user.companySize ?? '',
    logo: user.companyLogoUrl ?? '',
    photo: user.photoUrl ?? '',
    freeResumes: user.freeResumeUnlocks ?? 0,
    suspended: user.status === 'SUSPENDED',
    about: user.companyDescription ?? user.headline ?? '',
    website: user.companyWebsite ?? '',
    address: user.companyAddress ?? '',
    skill: user.skills.join(', '),
    preference: user.preferredWorkType ? WORK_TYPE_LABELS[user.preferredWorkType] : '',
  };
}
