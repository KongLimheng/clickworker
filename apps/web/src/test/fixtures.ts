/** Shared test fixtures for web unit tests. */
import type {
  ApiUser,
  AuthResponse,
  ChatMessageDto,
  ChatThreadDto,
  CompanyDto,
  JobDto,
  ResumeDto,
} from '@repo/contracts';

/** Builds a complete ApiUser with sensible defaults for tests. */
export function apiUser(overrides: Partial<ApiUser> = {}): ApiUser {
  return {
    id: 'user-1',
    role: 'SEEKER',
    status: 'ACTIVE',
    email: 'sokha@example.com',
    phone: null,
    name: 'Sokha Chan',
    photoUrl: null,
    telegram: null,
    linkedin: null,
    location: null,
    headline: null,
    preferredWorkType: null,
    skills: [],
    languages: [],
    yearsExperience: null,
    companyName: null,
    companySlug: null,
    companyLogoUrl: null,
    contactName: null,
    contactTitle: null,
    companySector: null,
    companySize: null,
    companyAddress: null,
    companyWebsite: null,
    companyDescription: null,
    freeResumeUnlocks: 0,
    lastLoginAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Builds a successful auth response fixture. */
export function authResponse(user: ApiUser, accessToken = 'access-token'): AuthResponse {
  return { user, accessToken, expiresIn: 900 };
}

/** Builds a complete JobDto fixture for job card/modal tests. */
export function jobDto(overrides: Partial<JobDto> = {}): JobDto {
  const iso = '2026-01-01T00:00:00.000Z';
  return {
    id: 'job-1',
    employerId: 'employer-1',
    title: 'Assistant Civil Engineer',
    khmerTitle: null,
    companyName: 'Angkor Build Co., Ltd.',
    companyLogoUrl: null,
    coverUrl: null,
    category: 'Engineering & CAD',
    type: 'FULL_TIME',
    status: 'PUBLISHED',
    salary: {
      min: 500,
      max: 800,
      currency: 'USD',
      period: 'MONTH',
      negotiable: false,
      text: '$500 – $800',
    },
    location: 'Phnom Penh',
    posts: 2,
    schedule: 'Mon – Fri',
    description: 'Build and review structural drawings for residential projects.',
    requirements: [],
    benefits: ['Competitive Salary'],
    views: 10,
    publishedAt: iso,
    expiresAt: '2027-01-01T00:00:00.000Z',
    createdAt: iso,
    updatedAt: iso,
    ...overrides,
  };
}

/** Builds a complete CompanyDto fixture for the job modal company card. */
export function companyDto(overrides: Partial<CompanyDto> = {}): CompanyDto {
  return {
    id: 'employer-1',
    name: 'Angkor Build Co., Ltd.',
    slug: 'angkor-build',
    logoUrl: 'https://cdn.example/logo.png',
    sector: 'Engineering & CAD',
    size: '50-100 employees',
    address: 'Street 271, Phnom Penh',
    website: 'https://angkor-build.example',
    description: 'Angkor Build designs and delivers residential projects across Cambodia.',
    contactName: 'Sokha HR',
    contactTitle: 'HR Manager',
    openJobs: 4,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Builds a complete public ResumeDto fixture for resume/carousel tests. */
export function resumeDto(overrides: Partial<ResumeDto> = {}): ResumeDto {
  return {
    id: 'resume-1',
    ownerId: 'seeker-1',
    applicantName: 'Sokha Chan',
    photoUrl: null,
    headline: 'Senior Marketing Specialist',
    khmerHeadline: null,
    category: 'Marketing & Sales',
    workType: 'FULL_TIME',
    salary: {
      min: 800,
      max: 1200,
      currency: 'USD',
      period: 'MONTH',
      negotiable: false,
      text: '$800 – $1,200',
    },
    location: 'Phnom Penh',
    provinces: [],
    coverUrl: null,
    yearsExperience: 5,
    skills: ['Brand strategy', 'SEO / SEM'],
    languages: ['Khmer', 'English'],
    summary: 'Marketing specialist with five years of experience.',
    background: null,
    highlights: [],
    tools: null,
    availability: null,
    status: 'OPEN_TO_WORK',
    published: true,
    approval: 'APPROVED',
    reviewNote: null,
    experience: [],
    education: [],
    certifications: [],
    references: [],
    attachmentCount: 0,
    attachments: [],
    contactLocked: true,
    contact: undefined,
    price: 2,
    priceBreakdown: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Builds a chat message fixture for dock/API tests. */
export function chatMessageDto(overrides: Partial<ChatMessageDto> = {}): ChatMessageDto {
  return {
    id: 'msg-1',
    threadId: 'thread-1',
    senderId: 'seeker-1',
    senderRole: 'SEEKER',
    text: 'Hello, I am interested in the role.',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Builds a chat thread fixture including its last message. */
export function chatThreadDto(overrides: Partial<ChatThreadDto> = {}): ChatThreadDto {
  return {
    id: 'thread-1',
    resumeId: 'resume-1',
    jobId: null,
    resumeHeadline: 'Senior Marketing Specialist',
    seekerId: 'seeker-1',
    seekerName: 'Sokha Chan',
    employerId: 'employer-1',
    companyName: 'Angkor Tech Solutions',
    contactName: 'Pisey Chhun',
    lastMessageAt: '2026-01-01T00:00:00.000Z',
    unreadCount: 0,
    lastMessage: chatMessageDto(),
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}
