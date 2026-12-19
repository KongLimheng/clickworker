/**
 * Domain constants shared by the web app and the API.
 * Keep this file free of runtime dependencies.
 */

export const USER_ROLES = ['SEEKER', 'EMPLOYER', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const WORK_TYPES = ['FULL_TIME', 'PART_TIME', 'FREELANCE', 'REMOTE', 'CONTRACT'] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const JOB_TYPES = ['FULL_TIME', 'PART_TIME', 'FREELANCE', 'CONTRACT', 'INTERNSHIP'] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ['DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'EXPIRED', 'CLOSED'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const SALARY_PERIODS = ['MONTH', 'HOUR', 'YEAR'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const RESUME_STATUSES = ['AVAILABLE', 'OPEN_TO_WORK', 'HIRED', 'INACTIVE'] as const;
export type ResumeStatus = (typeof RESUME_STATUSES)[number];

/** Full application/ATS state machine. The public board only shows the first four. */
export const APPLICATION_STAGES = [
  'APPLIED',
  'SKILL_SCREENED',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

/** The visible pipeline used by the current frontend (Applied -> Skill Screened -> Interview -> Hired). */
export const PIPELINE_STAGES = ['APPLIED', 'SKILL_SCREENED', 'INTERVIEW', 'HIRED'] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const PURCHASE_STATUSES = ['PENDING', 'PAID', 'FREE', 'REFUNDED'] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PAYOUT_STATUSES = ['PENDING', 'APPROVED', 'PAID', 'REJECTED'] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SELECTION_STATUSES = ['SELECTED', 'HIRED', 'WITHDRAWN'] as const;
export type SelectionStatus = (typeof SELECTION_STATUSES)[number];

export const FILE_KINDS = ['CV', 'CERTIFICATE', 'PORTFOLIO', 'IMAGE', 'OTHER'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const FILE_VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;
export type FileVisibility = (typeof FILE_VISIBILITIES)[number];

export const CHAT_SENDER_ROLES = ['SEEKER', 'EMPLOYER'] as const;
export type ChatSenderRole = (typeof CHAT_SENDER_ROLES)[number];

export const SECTORS = [
  'Engineering & CAD',
  'Marketing & Sales',
  'Admin & Hospitality',
  'Sports & Lifestyle',
  'Garment, Textile & Footwear',
  'Manufacturing & Production',
  'Agriculture & Agro-Industry',
  'Construction & Real Estate',
  'Banking, Finance & Microfinance',
  'Accounting & Audit',
  'Information Technology & Software',
  'Human Resources & Recruitment',
  'Logistics, Transport & Supply Chain',
  'Import, Export & Trading',
  'Retail, FMCG & Supermarket',
  'Hotel, Tourism & Travel',
  'Food & Beverage',
  'Education & Training',
  'Healthcare, Pharmacy & Medical',
  'Legal & Compliance',
  'NGO, Development & Government',
  'Design, Media & Creative',
  'Telecom & Digital Services',
  'Automotive & Machinery',
  'Energy, Oil & Utilities',
  'Insurance',
  'Security & Facility Services',
  'Customer Service & Call Center',
  'Other',
] as const;
export type Sector = (typeof SECTORS)[number];

/** Resume-sale price weight per sector. Copied from the frontend pricing rules. */
export const SECTOR_PRICE_WEIGHT: Record<string, number> = {
  'Engineering & CAD': 2,
  'Marketing & Sales': 1.5,
  'Admin & Hospitality': 1,
  'Sports & Lifestyle': 1,
  'Garment, Textile & Footwear': 1,
  'Manufacturing & Production': 1.2,
  'Agriculture & Agro-Industry': 1,
  'Construction & Real Estate': 1.5,
  'Banking, Finance & Microfinance': 1.8,
  'Accounting & Audit': 1.5,
  'Information Technology & Software': 2,
  'Human Resources & Recruitment': 1.5,
  'Logistics, Transport & Supply Chain': 1.2,
  'Import, Export & Trading': 1.2,
  'Retail, FMCG & Supermarket': 1,
  'Hotel, Tourism & Travel': 1,
  'Food & Beverage': 1,
  'Education & Training': 1,
  'Healthcare, Pharmacy & Medical': 1.5,
  'Legal & Compliance': 1.8,
  'NGO, Development & Government': 1.2,
  'Design, Media & Creative': 1.2,
  'Telecom & Digital Services': 1.5,
  'Automotive & Machinery': 1.2,
  'Energy, Oil & Utilities': 1.5,
  Insurance: 1.5,
  'Security & Facility Services': 0.8,
  'Customer Service & Call Center': 1,
  Other: 1,
};

export const CITIES = [
  'Phnom Penh',
  'Siem Reap',
  'Sihanoukville',
  'Battambang',
  'Kampong Cham',
  'Kandal',
  'Takeo',
  'Kampot',
  'Poipet',
  'Kampong Speu',
  'Svay Rieng',
  'Preah Sihanouk',
  'Remote',
] as const;

export const BENEFITS = [
  'Yearly Bonus',
  'Seniority Payment',
  'All Public Holidays',
  'NSSF Registered',
  'Health Insurance',
  'Meal Allowance',
  'Transport Allowance',
  'Professional Training Provided',
  'Career Advancement',
  'Performance Bonus',
  'Paid Annual Leave',
  'Free Lunch',
  'Phone Allowance',
  'Accommodation Support',
  'Competitive Salary',
  'Career Growth',
] as const;

export const BANKS = ['ABA Bank', 'ACLEDA Bank', 'Wing Bank'] as const;

/** Minimum percentage of a resume that must be filled before it can be submitted for approval. */
export const RESUME_MIN_COMPLETE = 30;
/** Job postings stay live for 30 days. */
export const JOB_LIFE_DAYS = 30;
/** Reward for each published resume (USD). */
export const RESUME_REWARD = 0.1;
/** Share of every resume unlock paid to the resume owner. */
export const OWNER_SHARE = 0.7;
/** Minimum seeker payout request (USD). */
export const PAYOUT_MIN = 25;
/** Free resume unlocks granted to every new employer account. */
export const FREE_EMPLOYER_RESUMES = 5;
