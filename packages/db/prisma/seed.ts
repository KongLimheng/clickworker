/**
 * Demo seed for the Clickworker ATS.
 *
 * Run with: npm run db:seed -w @repo/db
 * (or npm run db:seed from the repo root).
 *
 * Credentials:
 *   seeker   sokha.chan@clickworker.com.kh / demo123
 *   employer vet.por@clickworker.com.kh  / demo123
 *   admin    admin@clickworker.com.kh    / admin123
 *
 * The seed is additive and idempotent: demo records use stable IDs, so running it
 * twice updates the baseline instead of duplicating it. Transactions (purchases,
 * applications, chats, payouts) are only created when missing so local testing
 * isn't overwritten.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createPrisma, type Prisma } from '../src/index.js';
import { hash } from 'bcryptjs';
import dotenv from 'dotenv';
import {
  JOB_LIFE_DAYS,
  OWNER_SHARE,
  RESUME_MIN_COMPLETE,
  calculateResumePrice,
  normalizePhone,
  resumeCompleteness,
  slugify,
} from '@repo/contracts';

const SEED_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SEED_DIR, '../../..');

for (const file of [path.resolve(SEED_DIR, '../.env'), path.join(REPO_ROOT, '.env')]) {
  dotenv.config({ path: file, quiet: true });
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required to seed the database');

const prisma = createPrisma(databaseUrl);
const ROUNDS = 10;
const now = new Date();
const DAY = 86_400_000;

function daysAgo(days: number): Date {
  return new Date(now.getTime() - days * DAY);
}

type SeedUser = {
  id: string;
  role: 'SEEKER' | 'EMPLOYER' | 'ADMIN';
  email: string;
  phone?: string;
  name: string;
  headline?: string;
  photoUrl?: string;
  location?: string;
  skills?: string[];
  languages?: string[];
  yearsExperience?: number;
  preferredWorkType?: 'FULL_TIME' | 'PART_TIME' | 'FREELANCE' | 'REMOTE' | 'CONTRACT';
  companyName?: string;
  contactName?: string;
  contactTitle?: string;
  companySector?: string;
  companySize?: string;
  companyAddress?: string;
  companyWebsite?: string;
  companyDescription?: string;
  companyLogoUrl?: string;
  freeResumeUnlocks?: number;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
};

const users: SeedUser[] = [
  {
    id: 'seed-user-admin',
    role: 'ADMIN',
    email: 'admin@clickworker.com.kh',
    name: 'Clickworker Admin',
    location: 'Phnom Penh',
  },
  {
    id: 'seed-user-sokha',
    role: 'SEEKER',
    email: 'sokha.chan@clickworker.com.kh',
    phone: '+855 12 345 678',
    name: 'Sokha Chan',
    headline: 'Head of Marketing',
    photoUrl: '/assets/photos/team-review.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'FULL_TIME',
    skills: [
      'Brand strategy',
      'Digital marketing',
      'Performance marketing',
      'SEO / SEM',
      'Content strategy',
      'Google Analytics',
      'Meta Ads',
      'Team leadership',
      'CRM',
      'Market research',
    ],
    languages: ['Khmer', 'English', 'Thai'],
    yearsExperience: 9,
    bankName: 'ABA Bank',
    bankAccountName: 'Sokha Chan',
    bankAccountNumber: '001 234 567',
  },
  {
    id: 'seed-user-dara',
    role: 'SEEKER',
    email: 'dara.kim@clickworker.com.kh',
    phone: '+855 96 111 222',
    name: 'Dara Kim',
    headline: 'Site Engineer / Civil Supervisor',
    photoUrl: '/assets/photos/mezzanine-lounge.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'FULL_TIME',
    skills: [
      'AutoCAD',
      'Revit',
      'Site supervision',
      'Quantity take-off',
      'Concrete works',
      'Safety compliance',
    ],
    languages: ['Khmer', 'English'],
    yearsExperience: 6,
  },
  {
    id: 'seed-user-bopha',
    role: 'SEEKER',
    email: 'bopha.sok@clickworker.com.kh',
    phone: '+855 77 333 444',
    name: 'Bopha Sok',
    headline: 'Senior Accountant',
    photoUrl: '/assets/photos/smart-hub.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'FULL_TIME',
    skills: [
      'Tax compliance',
      'Financial reporting',
      'QuickBooks',
      'Reconciliation',
      'Payroll',
      'Audit support',
    ],
    languages: ['Khmer', 'English'],
    yearsExperience: 4,
  },
  {
    id: 'seed-user-rithy',
    role: 'SEEKER',
    email: 'rithy.chea@clickworker.com.kh',
    phone: '+855 92 555 666',
    name: 'Rithy Chea',
    headline: 'Full-Stack Developer',
    photoUrl: '/assets/photos/mezzanine-seating.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'REMOTE',
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Prisma', 'AWS', 'REST APIs', 'Testing'],
    languages: ['Khmer', 'English'],
    yearsExperience: 5,
  },
  {
    id: 'seed-user-sreypov',
    role: 'SEEKER',
    email: 'sreypov.meas@clickworker.com.kh',
    phone: '+855 12 777 888',
    name: 'Sreypov Meas',
    headline: 'Hotel Operations Supervisor',
    photoUrl: '/assets/photos/meeting-library.jpg',
    location: 'Siem Reap',
    preferredWorkType: 'FULL_TIME',
    skills: [
      'Front office',
      'Guest relations',
      'PMS Opera',
      'Team scheduling',
      'Upselling',
      'Service recovery',
    ],
    languages: ['Khmer', 'English', 'Mandarin'],
    yearsExperience: 3,
  },
  {
    id: 'seed-user-vannak',
    role: 'SEEKER',
    email: 'vannak.lim@clickworker.com.kh',
    phone: '+855 81 999 000',
    name: 'Vannak Lim',
    headline: 'Logistics & Warehouse Manager',
    photoUrl: '/assets/photos/desk-workstation.jpg',
    location: 'Sihanoukville',
    preferredWorkType: 'FULL_TIME',
    skills: [
      'Warehouse operations',
      'Fleet planning',
      'Inventory control',
      'Customs clearance',
      'WMS',
      'Team leadership',
    ],
    languages: ['Khmer', 'English'],
    yearsExperience: 7,
  },
  {
    id: 'seed-user-chantha',
    role: 'SEEKER',
    email: 'chantha.keo@clickworker.com.kh',
    phone: '+855 70 121 212',
    name: 'Chantha Keo',
    headline: 'Graphic Designer',
    photoUrl: '/assets/photos/desk-work.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'FREELANCE',
    skills: [
      'Adobe Illustrator',
      'Photoshop',
      'Figma',
      'Brand identity',
      'Social media design',
      'Khmer typography',
    ],
    languages: ['Khmer', 'English'],
    yearsExperience: 2,
  },
  {
    id: 'seed-user-nita',
    role: 'SEEKER',
    email: 'nita.eng@clickworker.com.kh',
    phone: '+855 11 343 434',
    name: 'Nita Eng',
    headline: 'Customer Service Team Lead',
    photoUrl: '/assets/photos/team-portrait.jpg',
    location: 'Phnom Penh',
    preferredWorkType: 'FULL_TIME',
    skills: ['Customer support', 'CRM', 'Escalation handling', 'Training', 'Quality assurance'],
    languages: ['Khmer', 'English'],
    yearsExperience: 5,
  },
  {
    id: 'seed-user-vet',
    role: 'EMPLOYER',
    email: 'vet.por@clickworker.com.kh',
    phone: '+855 23 900 100',
    name: 'Vet Por',
    companyName: 'VET Por Construction',
    contactName: 'Vet Por',
    contactTitle: 'HR & Admin Manager',
    companySector: 'Construction & Real Estate',
    companySize: '51-200 employees',
    companyAddress: 'Toul Kork, Phnom Penh',
    companyWebsite: 'https://vetpor.example.com',
    companyDescription:
      'Cambodian construction group delivering residential, commercial and industrial projects across Phnom Penh and Sihanoukville.',
    companyLogoUrl: '/assets/photos/team-portrait.jpg',
    freeResumeUnlocks: 5,
  },
  {
    id: 'seed-user-angkor',
    role: 'EMPLOYER',
    email: 'hr@angkor-tech.example.com',
    phone: '+855 23 900 200',
    name: 'Pisey Chhun',
    companyName: 'Angkor Tech Solutions',
    contactName: 'Pisey Chhun',
    contactTitle: 'People Operations Lead',
    companySector: 'Information Technology & Software',
    companySize: '51-200 employees',
    companyAddress: 'BKK1, Phnom Penh',
    companyWebsite: 'https://angkor-tech.example.com',
    companyDescription:
      'A product and engineering studio building fintech, logistics and consumer platforms for Southeast Asian markets.',
    companyLogoUrl: '/assets/photos/mezzanine-seating.jpg',
    freeResumeUnlocks: 5,
  },
  {
    id: 'seed-user-mekong',
    role: 'EMPLOYER',
    email: 'hr@mekong-hospitality.example.com',
    phone: '+855 63 900 300',
    name: 'Sopheak Nou',
    companyName: 'Mekong Hospitality Group',
    contactName: 'Sopheak Nou',
    contactTitle: 'Regional Talent Manager',
    companySector: 'Hotel, Tourism & Travel',
    companySize: '201-500 employees',
    companyAddress: 'Wat Bo Road, Siem Reap',
    companyWebsite: 'https://mekong-hospitality.example.com',
    companyDescription:
      'Boutique hotels, resorts and restaurants across Siem Reap, Phnom Penh and Kampot with a focus on Khmer hospitality.',
    companyLogoUrl: '/assets/photos/meeting-library.jpg',
    freeResumeUnlocks: 5,
  },
  {
    id: 'seed-user-ppfinance',
    role: 'EMPLOYER',
    email: 'talent@pp-finance.example.com',
    phone: '+855 23 900 400',
    name: 'Dalin Mao',
    companyName: 'Phnom Penh Finance',
    contactName: 'Dalin Mao',
    contactTitle: 'HR Business Partner',
    companySector: 'Banking, Finance & Microfinance',
    companySize: '201-500 employees',
    companyAddress: 'Daun Penh, Phnom Penh',
    companyWebsite: 'https://pp-finance.example.com',
    companyDescription:
      'A licensed microfinance institution serving small businesses and households in 12 provinces.',
    companyLogoUrl: '/assets/photos/desk-workstation.jpg',
    freeResumeUnlocks: 5,
  },
];

type SeedResume = {
  id: string;
  ownerId: string;
  applicantName: string;
  headline: string;
  category: string;
  workType: 'FULL_TIME' | 'PART_TIME' | 'FREELANCE' | 'REMOTE' | 'CONTRACT';
  location: string;
  yearsExperience: number;
  skills: string[];
  languages: string[];
  summary: string;
  salaryMin: number;
  salaryMax: number;
  availability: string;
  highlights: string[];
  tools: string;
  published: boolean;
  approval: 'PENDING' | 'APPROVED' | 'REJECTED';
  status: 'AVAILABLE' | 'OPEN_TO_WORK' | 'HIRED' | 'INACTIVE';
  experiences: Array<{ title: string; company: string; period: string; duties: string[]; wins: string[] }>;
  education: Array<{ degree: string; institution: string; year: string }>;
  certifications: Array<{ program: string; issuer: string; year: string }>;
};

const resumes: SeedResume[] = [
  {
    id: 'seed-resume-sokha-head',
    ownerId: 'seed-user-sokha',
    applicantName: 'Sokha Chan',
    headline: 'Head of Marketing',
    category: 'Marketing & Sales',
    workType: 'FULL_TIME',
    location: 'Phnom Penh',
    yearsExperience: 9,
    skills: [
      'Brand strategy',
      'Digital marketing',
      'Performance marketing',
      'SEO / SEM',
      'Content strategy',
      'Google Analytics',
      'Meta Ads',
      'Team leadership',
    ],
    languages: ['Khmer', 'English', 'Thai'],
    summary:
      'Marketing leader with 9 years across agency and in-house teams. Built always-on acquisition engines, launched three brands and led teams of up to 14 people across Cambodia and Thailand.',
    salaryMin: 1800,
    salaryMax: 2800,
    availability: '1 month notice',
    highlights: [
      'Grew qualified leads 3.4x in 12 months',
      'Managed a $420k annual media budget',
      'Launched two category-leading brands',
    ],
    tools: 'Google Ads, Meta Business Suite, GA4, HubSpot, Looker Studio, Canva',
    published: true,
    approval: 'APPROVED',
    status: 'OPEN_TO_WORK',
    experiences: [
      {
        title: 'Head of Marketing',
        company: 'Lotus Retail Group',
        period: '2021 – Present',
        duties: [
          'Own brand, acquisition and retention strategy for 32 stores',
          'Lead a team of 14 across digital, content and CRM',
        ],
        wins: ['Cut cost per lead by 38%', 'Launched loyalty programme with 24k members'],
      },
      {
        title: 'Marketing Manager',
        company: 'Mekong Digital Agency',
        period: '2017 – 2021',
        duties: ['Led integrated campaigns for banking, FMCG and hospitality clients'],
        wins: ['Won Agency of the Year 2020 (Khmer Marketing Awards)'],
      },
    ],
    education: [{ degree: 'MBA, Marketing', institution: 'Royal University of Phnom Penh', year: '2018' }],
    certifications: [{ program: 'Google Analytics 4 Certification', issuer: 'Google', year: '2024' }],
  },
  {
    id: 'seed-resume-sokha-senior',
    ownerId: 'seed-user-sokha',
    applicantName: 'Sokha Chan',
    headline: 'Senior Marketing Specialist',
    category: 'Marketing & Sales',
    workType: 'FULL_TIME',
    location: 'Phnom Penh',
    yearsExperience: 9,
    skills: ['Campaign management', 'Content strategy', 'SEO', 'Event marketing', 'Copywriting'],
    languages: ['Khmer', 'English'],
    summary:
      'Hands-on campaign strategist available for short-term projects. Strong in content, SEO and event marketing with a record of shipping campaigns on tight timelines.',
    salaryMin: 1200,
    salaryMax: 1800,
    availability: 'Immediately',
    highlights: ['Delivered 40+ campaigns', 'Organic traffic +120% year on year'],
    tools: 'GA4, Ahrefs, WordPress, Mailchimp, Canva',
    published: true,
    approval: 'APPROVED',
    status: 'OPEN_TO_WORK',
    experiences: [
      {
        title: 'Senior Marketing Specialist',
        company: 'Lotus Retail Group',
        period: '2019 – 2021',
        duties: ['Ran seasonal campaigns across 12 provinces'],
        wins: ['Best seasonal campaign, internal awards 2020'],
      },
    ],
    education: [
      { degree: 'BA, Business Administration', institution: 'Pannasastra University', year: '2014' },
    ],
    certifications: [],
  },
  {
    id: 'seed-resume-dara',
    ownerId: 'seed-user-dara',
    applicantName: 'Dara Kim',
    headline: 'Site Engineer / Civil Supervisor',
    category: 'Construction & Real Estate',
    workType: 'FULL_TIME',
    location: 'Phnom Penh',
    yearsExperience: 6,
    skills: [
      'AutoCAD',
      'Revit',
      'Site supervision',
      'Quantity take-off',
      'Concrete works',
      'Safety compliance',
    ],
    languages: ['Khmer', 'English'],
    summary:
      'Site engineer with 6 years supervising residential and commercial builds. Comfortable coordinating subcontractors, QA/QC and safety documentation on sites up to 18 floors.',
    salaryMin: 900,
    salaryMax: 1400,
    availability: '2 weeks notice',
    highlights: ['Delivered 4 projects on schedule', 'Zero lost-time incidents across 2 sites'],
    tools: 'AutoCAD, Revit, MS Project, Procore',
    published: true,
    approval: 'APPROVED',
    status: 'AVAILABLE',
    experiences: [
      {
        title: 'Site Engineer',
        company: 'Khmer Build Co.',
        period: '2020 – Present',
        duties: [
          'Supervise daily site works and subcontractor coordination',
          'Review drawings and prepare progress reports',
        ],
        wins: ['Reduced rework by 18% through pre-pour inspections'],
      },
    ],
    education: [
      { degree: 'BEng, Civil Engineering', institution: 'Institute of Technology of Cambodia', year: '2017' },
    ],
    certifications: [
      { program: 'Construction Safety Supervisor', issuer: 'Ministry of Labour', year: '2022' },
    ],
  },
  {
    id: 'seed-resume-bopha',
    ownerId: 'seed-user-bopha',
    applicantName: 'Bopha Sok',
    headline: 'Senior Accountant',
    category: 'Accounting & Audit',
    workType: 'FULL_TIME',
    location: 'Phnom Penh',
    yearsExperience: 4,
    skills: [
      'Tax compliance',
      'Financial reporting',
      'QuickBooks',
      'Reconciliation',
      'Payroll',
      'Audit support',
    ],
    languages: ['Khmer', 'English'],
    summary:
      'Senior accountant handling month-end close, tax filings and audit support for a 180-person distribution business. Strong with reconciliations and process clean-up.',
    salaryMin: 700,
    salaryMax: 1100,
    availability: '1 month notice',
    highlights: ['Closed books 3 days faster', 'Passed external audit with no adjustments'],
    tools: 'QuickBooks, Advanced Excel, SAP B1',
    published: true,
    approval: 'APPROVED',
    status: 'AVAILABLE',
    experiences: [
      {
        title: 'Senior Accountant',
        company: 'Angkor Distribution',
        period: '2021 – Present',
        duties: ['Month-end close, tax filings and audit schedules'],
        wins: ['Automated bank reconciliation with Excel macros'],
      },
    ],
    education: [{ degree: 'BA, Accounting', institution: 'National University of Management', year: '2019' }],
    certifications: [{ program: 'CAT Level 2', issuer: 'ACCA', year: '2023' }],
  },
  {
    id: 'seed-resume-rithy',
    ownerId: 'seed-user-rithy',
    applicantName: 'Rithy Chea',
    headline: 'Full-Stack Developer',
    category: 'Information Technology & Software',
    workType: 'REMOTE',
    location: 'Phnom Penh',
    yearsExperience: 5,
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Prisma', 'AWS', 'REST APIs', 'Testing'],
    languages: ['Khmer', 'English'],
    summary:
      'Full-stack TypeScript developer shipping production SaaS and marketplace apps. Comfortable owning features end to end, from schema design to deployment and monitoring.',
    salaryMin: 1500,
    salaryMax: 2400,
    availability: 'Immediately',
    highlights: ['Scaled a marketplace to 40k monthly users', 'Cut API p95 latency by 55%'],
    tools: 'TypeScript, React, Node.js, Fastify, PostgreSQL, Prisma, AWS, Docker',
    published: true,
    approval: 'APPROVED',
    status: 'OPEN_TO_WORK',
    experiences: [
      {
        title: 'Senior Software Engineer',
        company: 'Tonle Product Studio',
        period: '2022 – Present',
        duties: ['Lead web platform delivery for fintech and logistics clients'],
        wins: ['Migrated a monolith to modular services with zero downtime'],
      },
    ],
    education: [
      { degree: 'BSc, Computer Science', institution: 'Royal University of Phnom Penh', year: '2018' },
    ],
    certifications: [
      { program: 'AWS Certified Developer – Associate', issuer: 'Amazon Web Services', year: '2023' },
    ],
  },
  {
    id: 'seed-resume-sreypov',
    ownerId: 'seed-user-sreypov',
    applicantName: 'Sreypov Meas',
    headline: 'Hotel Operations Supervisor',
    category: 'Hotel, Tourism & Travel',
    workType: 'FULL_TIME',
    location: 'Siem Reap',
    yearsExperience: 3,
    skills: [
      'Front office',
      'Guest relations',
      'PMS Opera',
      'Team scheduling',
      'Upselling',
      'Service recovery',
    ],
    languages: ['Khmer', 'English', 'Mandarin'],
    summary:
      'Front office supervisor with 3 years in boutique resorts. Strong in guest experience, complaint recovery and upselling across rooms, tours and F&B.',
    salaryMin: 450,
    salaryMax: 700,
    availability: '2 weeks notice',
    highlights: ['Guest satisfaction 4.8/5', 'Upsell revenue +22%'],
    tools: 'Opera PMS, Excel, WhatsApp Business',
    published: true,
    approval: 'APPROVED',
    status: 'AVAILABLE',
    experiences: [
      {
        title: 'Front Office Supervisor',
        company: 'Angkor Boutique Resort',
        period: '2022 – Present',
        duties: ['Supervise front desk shifts and guest relations'],
        wins: ['Introduced a tour upsell script that lifted ancillary revenue'],
      },
    ],
    education: [{ degree: 'BA, Tourism Management', institution: 'Build Bright University', year: '2020' }],
    certifications: [],
  },
  {
    id: 'seed-resume-vannak',
    ownerId: 'seed-user-vannak',
    applicantName: 'Vannak Lim',
    headline: 'Logistics & Warehouse Manager',
    category: 'Logistics, Transport & Supply Chain',
    workType: 'FULL_TIME',
    location: 'Sihanoukville',
    yearsExperience: 7,
    skills: [
      'Warehouse operations',
      'Fleet planning',
      'Inventory control',
      'Customs clearance',
      'WMS',
      'Team leadership',
    ],
    languages: ['Khmer', 'English'],
    summary:
      'Logistics manager running a 6,000 sqm warehouse and a 25-truck fleet at Sihanoukville port. Experienced with customs documents, cold chain and WMS rollouts.',
    salaryMin: 1100,
    salaryMax: 1600,
    availability: '1 month notice',
    highlights: ['Cut picking time by 30%', 'Managed 25-vehicle fleet'],
    tools: 'WMS, SAP, Excel, Telematics',
    published: true,
    approval: 'APPROVED',
    status: 'AVAILABLE',
    experiences: [
      {
        title: 'Warehouse & Logistics Manager',
        company: 'Coastal Freight Cambodia',
        period: '2018 – Present',
        duties: ['Own warehouse P&L, fleet planning and customs coordination'],
        wins: ['Opened a second warehouse on time and under budget'],
      },
    ],
    education: [{ degree: 'BA, Logistics & Supply Chain', institution: 'Norton University', year: '2015' }],
    certifications: [{ program: 'Certified Supply Chain Professional', issuer: 'ASCM', year: '2021' }],
  },
  {
    id: 'seed-resume-chantha',
    ownerId: 'seed-user-chantha',
    applicantName: 'Chantha Keo',
    headline: 'Graphic Designer',
    category: 'Design, Media & Creative',
    workType: 'FREELANCE',
    location: 'Phnom Penh',
    yearsExperience: 2,
    skills: [
      'Adobe Illustrator',
      'Photoshop',
      'Figma',
      'Brand identity',
      'Social media design',
      'Khmer typography',
    ],
    languages: ['Khmer', 'English'],
    summary:
      'Freelance graphic designer focused on brand identity, social content and Khmer typography. Portfolio covers cafés, NGOs and tech startups.',
    salaryMin: 400,
    salaryMax: 750,
    availability: 'Immediately',
    highlights: ['Designed 20+ brand identities', 'Khmer type system for a fintech app'],
    tools: 'Illustrator, Photoshop, Figma, After Effects',
    published: true,
    approval: 'APPROVED',
    status: 'OPEN_TO_WORK',
    experiences: [
      {
        title: 'Freelance Graphic Designer',
        company: 'Independent',
        period: '2023 – Present',
        duties: ['Brand identity, social kits and packaging for SMEs'],
        wins: ['Repeat work from 80% of clients'],
      },
    ],
    education: [{ degree: 'BA, Design', institution: 'Royal University of Fine Arts', year: '2022' }],
    certifications: [],
  },
  {
    id: 'seed-resume-nita',
    ownerId: 'seed-user-nita',
    applicantName: 'Nita Eng',
    headline: 'Customer Service Team Lead',
    category: 'Customer Service & Call Center',
    workType: 'FULL_TIME',
    location: 'Phnom Penh',
    yearsExperience: 5,
    skills: ['Customer support', 'CRM', 'Escalation handling', 'Training', 'Quality assurance'],
    languages: ['Khmer', 'English'],
    summary:
      'Customer service lead with 5 years in banking support. Coaches a team of 12, owns QA scorecards and handles escalated complaints.',
    salaryMin: 650,
    salaryMax: 900,
    availability: '1 month notice',
    highlights: ['CSAT 92%', 'Reduced average handle time by 19%'],
    tools: 'Salesforce, Zendesk, Excel',
    published: false,
    approval: 'PENDING',
    status: 'AVAILABLE',
    experiences: [
      {
        title: 'Customer Service Team Lead',
        company: 'Mekong Finance',
        period: '2021 – Present',
        duties: ['Coach agents, run QA and resolve escalations'],
        wins: ['Launched a coaching programme for new hires'],
      },
    ],
    education: [{ degree: 'BA, English', institution: 'Institute of Foreign Languages', year: '2018' }],
    certifications: [],
  },
];

type SeedJob = {
  id: string;
  employerId: string;
  title: string;
  khmerTitle?: string;
  category: string;
  type: 'FULL_TIME' | 'PART_TIME' | 'FREELANCE' | 'CONTRACT' | 'INTERNSHIP';
  salaryMin: number;
  salaryMax: number;
  location: string;
  schedule: string;
  description: string;
  requirements: string[];
  benefits: string[];
  status: 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'EXPIRED' | 'CLOSED';
  publishedDaysAgo?: number;
  views?: number;
  posts?: number;
};

const jobs: SeedJob[] = [
  {
    id: 'seed-job-site-engineer',
    employerId: 'seed-user-vet',
    title: 'Site Engineer',
    khmerTitle: 'វិស្វករដ្ឋាន',
    category: 'Construction & Real Estate',
    type: 'FULL_TIME',
    salaryMin: 800,
    salaryMax: 1300,
    location: 'Phnom Penh',
    schedule: 'Mon–Sat, 7:30–17:00',
    description:
      'Supervise residential construction works across two active sites in Phnom Penh. Coordinate subcontractors, check drawings, run pre-pour inspections and keep daily progress records.',
    requirements: ['BEng Civil Engineering', '3+ years site supervision', 'AutoCAD', 'Khmer and English'],
    benefits: ['Yearly Bonus', 'NSSF Registered', 'Health Insurance', 'Transport Allowance'],
    status: 'PUBLISHED',
    publishedDaysAgo: 3,
    views: 214,
    posts: 2,
  },
  {
    id: 'seed-job-project-manager',
    employerId: 'seed-user-vet',
    title: 'Construction Project Manager',
    category: 'Construction & Real Estate',
    type: 'FULL_TIME',
    salaryMin: 1500,
    salaryMax: 2400,
    location: 'Phnom Penh',
    schedule: 'Mon–Sat, 8:00–17:30',
    description:
      'Lead commercial build projects from tender to handover. Own budgets, schedules, consultant coordination and monthly client reporting.',
    requirements: [
      '7+ years construction delivery',
      'Project management certification preferred',
      'Contract and cost control',
    ],
    benefits: ['Yearly Bonus', 'Seniority Payment', 'Health Insurance', 'Performance Bonus'],
    status: 'PUBLISHED',
    publishedDaysAgo: 8,
    views: 143,
    posts: 1,
  },
  {
    id: 'seed-job-sales-exec',
    employerId: 'seed-user-vet',
    title: 'Sales Executive (Construction Materials)',
    category: 'Marketing & Sales',
    type: 'FULL_TIME',
    salaryMin: 450,
    salaryMax: 900,
    location: 'Phnom Penh',
    schedule: 'Mon–Sat, 8:00–17:00',
    description:
      'Grow contractor and developer accounts for cement, steel and finishing materials. Manage quotations, site visits and collection follow-up.',
    requirements: ['2+ years B2B sales', 'Construction materials knowledge', 'Driving licence'],
    benefits: ['Competitive Salary', 'Phone Allowance', 'Performance Bonus', 'Career Advancement'],
    status: 'PUBLISHED',
    publishedDaysAgo: 11,
    views: 302,
    posts: 3,
  },
  {
    id: 'seed-job-marketing-manager',
    employerId: 'seed-user-angkor',
    title: 'Digital Marketing Manager',
    khmerTitle: 'អ្នកគ្រប់គ្រងទីផ្សារឌីជីថល',
    category: 'Marketing & Sales',
    type: 'FULL_TIME',
    salaryMin: 1200,
    salaryMax: 2000,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri, 9:00–18:00 (hybrid)',
    description:
      'Own acquisition and brand marketing for a portfolio of fintech and logistics products. Lead performance, content and lifecycle marketing with a small in-house team and agency partners.',
    requirements: [
      '6+ years digital marketing',
      'B2C acquisition experience',
      'Analytics and experimentation',
      'Team leadership',
    ],
    benefits: [
      'Health Insurance',
      'Paid Annual Leave',
      'Professional Training Provided',
      'Performance Bonus',
    ],
    status: 'PUBLISHED',
    publishedDaysAgo: 4,
    views: 418,
    posts: 1,
  },
  {
    id: 'seed-job-fullstack',
    employerId: 'seed-user-angkor',
    title: 'Senior Full-Stack Developer',
    category: 'Information Technology & Software',
    type: 'FULL_TIME',
    salaryMin: 1600,
    salaryMax: 2600,
    location: 'Remote',
    schedule: 'Flexible, overlap 4 hours with Phnom Penh',
    description:
      'Build and ship product features across React, Node.js and PostgreSQL. Own services end to end, improve reliability and mentor mid-level engineers.',
    requirements: ['5+ years TypeScript', 'React and Node.js', 'SQL and API design', 'Testing and CI/CD'],
    benefits: [
      'Professional Training Provided',
      'Health Insurance',
      'Paid Annual Leave',
      'Competitive Salary',
    ],
    status: 'PUBLISHED',
    publishedDaysAgo: 2,
    views: 521,
    posts: 2,
  },
  {
    id: 'seed-job-qa',
    employerId: 'seed-user-angkor',
    title: 'QA Engineer',
    category: 'Information Technology & Software',
    type: 'FULL_TIME',
    salaryMin: 800,
    salaryMax: 1300,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri, 9:00–18:00',
    description:
      'Own test strategy for web and mobile releases. Build Playwright suites, triage defects and work with product to define acceptance criteria.',
    requirements: ['2+ years QA', 'Playwright or Cypress', 'API testing', 'Clear bug reports'],
    benefits: ['Health Insurance', 'Professional Training Provided', 'Free Lunch'],
    status: 'PUBLISHED',
    publishedDaysAgo: 9,
    views: 167,
    posts: 1,
  },
  {
    id: 'seed-job-designer',
    employerId: 'seed-user-angkor',
    title: 'Product Designer',
    category: 'Design, Media & Creative',
    type: 'FULL_TIME',
    salaryMin: 700,
    salaryMax: 1200,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri, 9:00–18:00',
    description:
      'Design flows and interfaces for consumer fintech products. Partner with engineering, run usability tests and maintain the design system.',
    requirements: ['3+ years product design', 'Figma', 'Design systems', 'Portfolio required'],
    benefits: ['Health Insurance', 'Paid Annual Leave', 'Career Advancement'],
    status: 'PUBLISHED',
    publishedDaysAgo: 14,
    views: 238,
    posts: 1,
  },
  {
    id: 'seed-job-hotel-manager',
    employerId: 'seed-user-mekong',
    title: 'Hotel Operations Manager',
    category: 'Hotel, Tourism & Travel',
    type: 'FULL_TIME',
    salaryMin: 1000,
    salaryMax: 1600,
    location: 'Siem Reap',
    schedule: '5.5 days, shift based',
    description:
      'Run daily operations for a 64-key boutique resort: front office, housekeeping, F&B coordination and guest experience. Own P&L with the general manager.',
    requirements: [
      '5+ years hotel operations',
      'PMS and revenue management',
      'English and Khmer',
      'Leadership',
    ],
    benefits: ['Accommodation Support', 'Free Lunch', 'Health Insurance', 'Performance Bonus'],
    status: 'PUBLISHED',
    publishedDaysAgo: 6,
    views: 189,
    posts: 1,
  },
  {
    id: 'seed-job-front-desk',
    employerId: 'seed-user-mekong',
    title: 'Front Desk Supervisor',
    category: 'Hotel, Tourism & Travel',
    type: 'FULL_TIME',
    salaryMin: 350,
    salaryMax: 550,
    location: 'Siem Reap',
    schedule: 'Shift based, 6 days',
    description:
      'Supervise front desk shifts, handle VIP arrivals and support the team with guest requests, billing and tour bookings.',
    requirements: ['2+ years front office', 'Opera PMS', 'English (Mandarin a plus)'],
    benefits: ['Free Lunch', 'Accommodation Support', 'Service charge share'],
    status: 'PUBLISHED',
    publishedDaysAgo: 17,
    views: 96,
    posts: 2,
  },
  {
    id: 'seed-job-accountant',
    employerId: 'seed-user-ppfinance',
    title: 'Senior Accountant',
    category: 'Accounting & Audit',
    type: 'FULL_TIME',
    salaryMin: 700,
    salaryMax: 1100,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri, 8:00–17:00',
    description:
      'Own month-end close, tax filings and audit support for the lending business. Review junior work and improve reconciliation controls.',
    requirements: ['4+ years accounting', 'Tax and VAT experience', 'Advanced Excel', 'Accounting degree'],
    benefits: ['Yearly Bonus', 'NSSF Registered', 'Health Insurance', 'Professional Training Provided'],
    status: 'PUBLISHED',
    publishedDaysAgo: 5,
    views: 271,
    posts: 1,
  },
  {
    id: 'seed-job-credit',
    employerId: 'seed-user-ppfinance',
    title: 'Credit Analyst',
    category: 'Banking, Finance & Microfinance',
    type: 'FULL_TIME',
    salaryMin: 600,
    salaryMax: 1000,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri, 8:00–17:00',
    description:
      'Assess SME loan applications, prepare credit memos and monitor portfolio quality. Work with branch teams on documentation and covenants.',
    requirements: [
      '2+ years credit analysis',
      'Financial statement analysis',
      'Excel modelling',
      'English reporting',
    ],
    benefits: ['Yearly Bonus', 'Health Insurance', 'Career Advancement'],
    status: 'PUBLISHED',
    publishedDaysAgo: 21,
    views: 134,
    posts: 2,
  },
  {
    id: 'seed-job-logistics',
    employerId: 'seed-user-mekong',
    title: 'Logistics Coordinator',
    category: 'Logistics, Transport & Supply Chain',
    type: 'FULL_TIME',
    salaryMin: 500,
    salaryMax: 800,
    location: 'Sihanoukville',
    schedule: 'Mon–Sat, 8:00–17:00',
    description:
      'Coordinate incoming supplies and guest deliveries between Sihanoukville and Siem Reap properties. Track shipments, customs paperwork and stock transfers.',
    requirements: ['2+ years logistics', 'Excel', 'Customs documentation', 'Khmer and English'],
    benefits: ['Transport Allowance', 'Free Lunch', 'Health Insurance'],
    status: 'PUBLISHED',
    publishedDaysAgo: 12,
    views: 87,
    posts: 1,
  },
  {
    id: 'seed-job-draft',
    employerId: 'seed-user-vet',
    title: 'Procurement Officer',
    category: 'Import, Export & Trading',
    type: 'FULL_TIME',
    salaryMin: 500,
    salaryMax: 800,
    location: 'Phnom Penh',
    schedule: 'Mon–Sat, 8:00–17:00',
    description:
      'Draft role: source construction materials, compare supplier quotes and maintain purchase orders. Not yet published while the JD is being reviewed.',
    requirements: ['2+ years procurement', 'Supplier negotiation', 'Excel'],
    benefits: ['Yearly Bonus', 'NSSF Registered'],
    status: 'DRAFT',
  },
  {
    id: 'seed-job-expired',
    employerId: 'seed-user-angkor',
    title: 'Junior Developer (closed)',
    category: 'Information Technology & Software',
    type: 'FULL_TIME',
    salaryMin: 400,
    salaryMax: 700,
    location: 'Phnom Penh',
    schedule: 'Mon–Fri',
    description:
      'This posting has already expired and is kept for dashboard history. It should not accept applications.',
    requirements: ['1+ year JavaScript', 'React basics'],
    benefits: ['Health Insurance'],
    status: 'EXPIRED',
    publishedDaysAgo: 50,
    views: 64,
  },
];

type SeedApplication = {
  id: string;
  jobId: string;
  seekerId: string;
  resumeId: string | null;
  stage: 'APPLIED' | 'SKILL_SCREENED' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED' | 'WITHDRAWN';
  coverLetter: string;
  matchScore: number;
};

const applications: SeedApplication[] = [
  {
    id: 'seed-app-dara-site',
    jobId: 'seed-job-site-engineer',
    seekerId: 'seed-user-dara',
    resumeId: 'seed-resume-dara',
    stage: 'INTERVIEW',
    coverLetter:
      'I have supervised mid-rise residential projects for six years and can start within two weeks.',
    matchScore: 92,
  },
  {
    id: 'seed-app-bopha-accountant',
    jobId: 'seed-job-accountant',
    seekerId: 'seed-user-bopha',
    resumeId: 'seed-resume-bopha',
    stage: 'APPLIED',
    coverLetter: 'I am interested in the Senior Accountant role and have strong tax and audit experience.',
    matchScore: 86,
  },
  {
    id: 'seed-app-rithy-fullstack',
    jobId: 'seed-job-fullstack',
    seekerId: 'seed-user-rithy',
    resumeId: 'seed-resume-rithy',
    stage: 'SKILL_SCREENED',
    coverLetter: 'I build TypeScript products end to end and would love to work on your logistics platform.',
    matchScore: 95,
  },
  {
    id: 'seed-app-sreypov-frontdesk',
    jobId: 'seed-job-front-desk',
    seekerId: 'seed-user-sreypov',
    resumeId: 'seed-resume-sreypov',
    stage: 'INTERVIEW',
    coverLetter: 'I have three years of front office experience in Siem Reap and speak Mandarin.',
    matchScore: 89,
  },
  {
    id: 'seed-app-vannak-logistics',
    jobId: 'seed-job-logistics',
    seekerId: 'seed-user-vannak',
    resumeId: 'seed-resume-vannak',
    stage: 'APPLIED',
    coverLetter: 'I manage a 6,000 sqm warehouse in Sihanoukville and know customs coordination well.',
    matchScore: 88,
  },
  {
    id: 'seed-app-chantha-designer',
    jobId: 'seed-job-designer',
    seekerId: 'seed-user-chantha',
    resumeId: 'seed-resume-chantha',
    stage: 'SKILL_SCREENED',
    coverLetter: 'Portfolio attached. I focus on brand systems and Khmer typography.',
    matchScore: 83,
  },
  {
    id: 'seed-app-sokha-marketing',
    jobId: 'seed-job-marketing-manager',
    seekerId: 'seed-user-sokha',
    resumeId: 'seed-resume-sokha-head',
    stage: 'OFFER',
    coverLetter:
      'I have led B2C acquisition teams in retail and agency settings and would love to discuss the role.',
    matchScore: 94,
  },
];

type SeedPurchase = {
  id: string;
  resumeId: string;
  employerId: string;
  free: boolean;
  status: 'PENDING' | 'PAID' | 'FREE' | 'REFUNDED';
  paidDaysAgo: number;
  txnId?: string;
};

const purchases: SeedPurchase[] = [
  {
    id: 'seed-purchase-vet-dara',
    resumeId: 'seed-resume-dara',
    employerId: 'seed-user-vet',
    free: true,
    status: 'FREE',
    paidDaysAgo: 2,
  },
  {
    id: 'seed-purchase-angkor-sokha',
    resumeId: 'seed-resume-sokha-head',
    employerId: 'seed-user-angkor',
    free: false,
    status: 'PAID',
    paidDaysAgo: 1,
    txnId: 'ABA-SEED-0001',
  },
  {
    id: 'seed-purchase-mekong-sokha',
    resumeId: 'seed-resume-sokha-head',
    employerId: 'seed-user-mekong',
    free: false,
    status: 'PAID',
    paidDaysAgo: 3,
    txnId: 'ACLEDA-SEED-0002',
  },
];

async function seedUsers(): Promise<void> {
  for (const user of users) {
    const password = user.role === 'ADMIN' ? 'admin123' : 'demo123';
    const passwordHash = await hash(password, ROUNDS);
    const phoneNormalized = user.phone ? normalizePhone(user.phone) : null;
    const companySlug = user.companyName ? slugify(user.companyName) : null;
    const data = {
      role: user.role,
      status: 'ACTIVE' as const,
      email: user.email,
      phone: user.phone ?? null,
      phoneNormalized,
      passwordHash,
      name: user.name,
      photoUrl: user.photoUrl ?? null,
      location: user.location ?? null,
      headline: user.headline ?? null,
      preferredWorkType: user.preferredWorkType ?? null,
      skills: user.skills ?? [],
      languages: user.languages ?? [],
      yearsExperience: user.yearsExperience ?? null,
      companyName: user.companyName ?? null,
      companySlug,
      contactName: user.contactName ?? null,
      contactTitle: user.contactTitle ?? null,
      companySector: user.companySector ?? null,
      companySize: user.companySize ?? null,
      companyAddress: user.companyAddress ?? null,
      companyWebsite: user.companyWebsite ?? null,
      companyDescription: user.companyDescription ?? null,
      companyLogoUrl: user.companyLogoUrl ?? null,
      freeResumeUnlocks: user.freeResumeUnlocks ?? 0,
      bankName: user.bankName ?? null,
      bankAccountName: user.bankAccountName ?? null,
      bankAccountNumber: user.bankAccountNumber ?? null,
    } satisfies Prisma.UserUncheckedCreateInput;

    await prisma.user.upsert({
      where: { id: user.id },
      update: data,
      create: { id: user.id, ...data },
    });
  }
}

async function seedResumes(): Promise<void> {
  for (const resume of resumes) {
    const owner = users.find((user) => user.id === resume.ownerId);
    if (!owner) throw new Error(`Missing resume owner ${resume.ownerId}`);
    const publishedAt = resume.published ? daysAgo(5) : null;
    const base = {
      ownerId: resume.ownerId,
      applicantName: resume.applicantName,
      photoUrl: owner.photoUrl ?? null,
      headline: resume.headline,
      category: resume.category,
      workType: resume.workType,
      salaryMin: resume.salaryMin,
      salaryMax: resume.salaryMax,
      salaryPeriod: 'MONTH' as const,
      salaryNegotiable: false,
      location: resume.location,
      yearsExperience: resume.yearsExperience,
      skills: resume.skills,
      languages: resume.languages,
      summary: resume.summary,
      highlights: resume.highlights,
      tools: resume.tools,
      availability: resume.availability,
      phone: owner.phone ?? null,
      email: owner.email,
      status: resume.status,
      published: resume.published,
      approval: resume.approval,
      publishedAt,
      reviewedAt: resume.approval === 'PENDING' ? null : daysAgo(4),
      reviewedById: resume.approval === 'APPROVED' ? 'seed-user-admin' : null,
      scheduledAt: resume.approval === 'PENDING' ? now : null,
    };

    await prisma.resume.upsert({
      where: { id: resume.id },
      update: base,
      create: { id: resume.id, ...base },
    });

    await prisma.resumeExperience.deleteMany({ where: { resumeId: resume.id } });
    await prisma.resumeEducation.deleteMany({ where: { resumeId: resume.id } });
    await prisma.resumeCertification.deleteMany({ where: { resumeId: resume.id } });
    await prisma.resumeExperience.createMany({
      data: resume.experiences.map((entry, index) => ({
        resumeId: resume.id,
        title: entry.title,
        company: entry.company,
        period: entry.period,
        duties: entry.duties,
        wins: entry.wins,
        sortOrder: index,
      })),
    });
    await prisma.resumeEducation.createMany({
      data: resume.education.map((entry, index) => ({
        resumeId: resume.id,
        degree: entry.degree,
        institution: entry.institution,
        year: entry.year,
        sortOrder: index,
      })),
    });
    await prisma.resumeCertification.createMany({
      data: resume.certifications.map((entry, index) => ({
        resumeId: resume.id,
        program: entry.program,
        issuer: entry.issuer,
        year: entry.year,
        sortOrder: index,
      })),
    });

    const completeness = resumeCompleteness({
      ...resume,
      name: resume.applicantName,
      experience: resume.experiences,
      education: resume.education,
      certifications: resume.certifications,
      attachmentKinds: ['CV'],
    });
    if (resume.published && completeness.pct < RESUME_MIN_COMPLETE) {
      process.stderr.write(
        `Seed resume ${resume.id} is below the completeness threshold (${completeness.pct}%)`,
      );
    }
  }
}

async function seedResumeFiles(): Promise<void> {
  if (process.env.STORAGE_DRIVER === 's3') return;
  const uploadRoot = path.resolve(REPO_ROOT, process.env.LOCAL_UPLOAD_DIR ?? 'apps/api/storage/uploads');
  for (const resume of resumes.filter((entry) => entry.published)) {
    const fileId = `seed-file-${resume.id.replace(/^seed-resume-/, '')}`;
    const storageKey = `seed/${fileId}.txt`;
    const fullPath = path.join(uploadRoot, storageKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    const content = [
      `${resume.applicantName}`,
      `${resume.headline}`,
      `${resume.location} · ${resume.yearsExperience} years experience`,
      '',
      'SUMMARY',
      resume.summary,
      '',
      'SKILLS',
      resume.skills.join(', '),
      '',
      'EXPERIENCE',
      ...resume.experiences.map(
        (entry) => `${entry.title} — ${entry.company} (${entry.period})\n${entry.duties.join('\n')}`,
      ),
      '',
      'EDUCATION',
      ...resume.education.map((entry) => `${entry.degree} — ${entry.institution} (${entry.year})`),
      '',
      'Seeded demo CV for the Clickworker ATS.',
    ].join('\n');
    await writeFile(fullPath, content, { flag: 'wx' }).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error;
    });

    const file = await prisma.fileAsset.upsert({
      where: { id: fileId },
      update: {
        originalName: `${resume.applicantName.replace(/\s+/g, '-')}-CV.txt`,
        mimeType: 'text/plain',
        size: Buffer.byteLength(content),
        kind: 'CV',
        visibility: 'PRIVATE',
      },
      create: {
        id: fileId,
        ownerId: resume.ownerId,
        storageKey,
        originalName: `${resume.applicantName.replace(/\s+/g, '-')}-CV.txt`,
        mimeType: 'text/plain',
        size: Buffer.byteLength(content),
        kind: 'CV',
        visibility: 'PRIVATE',
        provider: 'LOCAL',
      },
    });
    await prisma.resumeFile.upsert({
      where: { resumeId_fileId: { resumeId: resume.id, fileId: file.id } },
      update: {},
      create: { resumeId: resume.id, fileId: file.id, kind: 'CV', sortOrder: 0 },
    });
  }
}

async function seedJobs(): Promise<void> {
  for (const job of jobs) {
    const employer = users.find((user) => user.id === job.employerId);
    if (!employer) throw new Error(`Missing employer ${job.employerId}`);
    const publishedAt = job.publishedDaysAgo != null ? daysAgo(job.publishedDaysAgo) : null;
    const expiresAt =
      job.status === 'EXPIRED'
        ? daysAgo(20)
        : job.status === 'PUBLISHED'
          ? new Date((publishedAt ?? now).getTime() + JOB_LIFE_DAYS * DAY)
          : null;

    const data = {
      employerId: job.employerId,
      title: job.title,
      khmerTitle: job.khmerTitle ?? null,
      companyName: employer.companyName ?? employer.name,
      companyLogoUrl: employer.companyLogoUrl ?? null,
      category: job.category,
      type: job.type,
      status: job.status,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: 'USD',
      salaryPeriod: 'MONTH' as const,
      salaryNegotiable: false,
      location: job.location,
      posts: job.posts ?? 1,
      schedule: job.schedule,
      description: job.description,
      requirements: job.requirements,
      benefits: job.benefits,
      views: job.views ?? 0,
      publishedAt,
      expiresAt,
    };

    await prisma.job.upsert({
      where: { id: job.id },
      update: data,
      create: { id: job.id, ...data },
    });
  }
}

async function seedApplications(): Promise<void> {
  for (const application of applications) {
    const existing = await prisma.application.findUnique({ where: { id: application.id } });
    if (existing) continue;
    await prisma.application.create({
      data: {
        id: application.id,
        jobId: application.jobId,
        seekerId: application.seekerId,
        resumeId: application.resumeId,
        coverLetter: application.coverLetter,
        matchScore: application.matchScore,
        stage: application.stage,
        appliedAt: daysAgo(2),
        stageUpdatedAt: daysAgo(1),
      },
    });

    const job = jobs.find((entry) => entry.id === application.jobId);
    if (application.resumeId && job) {
      const scopeKey = `${job.employerId}:${application.resumeId}:${job.id}`;
      await prisma.atsCandidate.upsert({
        where: { scopeKey },
        update: { applicationId: application.id },
        create: {
          employerId: job.employerId,
          resumeId: application.resumeId,
          jobId: job.id,
          applicationId: application.id,
          stage: application.stage,
          score: application.matchScore,
          tag: 'Application',
          note: application.coverLetter,
          scopeKey,
        },
      });
    }
  }
}

async function seedPurchases(): Promise<void> {
  for (const purchase of purchases) {
    const activeKey = purchase.free
      ? `free:${purchase.employerId}:${purchase.resumeId}`
      : `paid:${purchase.employerId}:${purchase.resumeId}`;
    const existing = await prisma.purchase.findFirst({
      where: { OR: [{ id: purchase.id }, { activeKey }] },
      select: { id: true },
    });
    if (existing) continue;

    const resume = resumes.find((entry) => entry.id === purchase.resumeId);
    const employer = users.find((entry) => entry.id === purchase.employerId);
    if (!resume || !employer) throw new Error('Missing resume or employer for purchase');
    const price = calculateResumePrice(resume);
    const amountCents = purchase.free ? 0 : Math.round(price.total * 100);
    const ownerShareCents = Math.round(amountCents * OWNER_SHARE);
    const employerUser = await prisma.user.findUniqueOrThrow({ where: { id: purchase.employerId } });

    await prisma.purchase.create({
      data: {
        id: purchase.id,
        amountCents,
        listPriceCents: Math.round(price.total * 100),
        ownerShareCents,
        platformShareCents: amountCents - ownerShareCents,
        status: purchase.status,
        free: purchase.free,
        activeKey,
        paymentRef: purchase.free
          ? null
          : `CW-${purchase.resumeId.slice(-6).toUpperCase()}-${purchase.employerId.slice(-4).toUpperCase()}`,
        txnId: purchase.txnId ?? null,
        verifiedAt: daysAgo(purchase.paidDaysAgo),
        createdAt: daysAgo(purchase.paidDaysAgo),
        employer: { connect: { id: purchase.employerId } },
        resume: { connect: { id: purchase.resumeId } },
        owner: { connect: { id: resume.ownerId } },
        ...(purchase.free
          ? {}
          : {
              verifiedBy: { connect: { id: 'seed-user-admin' } },
            }),
      },
    });

    // Keep the free-unlock counter realistic for accounts created via the API.
    if (!purchase.free && employerUser.freeResumeUnlocks !== 5) {
      await prisma.user.update({ where: { id: purchase.employerId }, data: { freeResumeUnlocks: 5 } });
    }
  }
}

async function seedExtraAtsCandidates(): Promise<void> {
  const candidates = [
    {
      id: 'seed-candidate-mekong-sokha',
      employerId: 'seed-user-mekong',
      resumeId: 'seed-resume-sokha-head',
      jobId: 'seed-job-hotel-manager',
      stage: 'APPLIED' as const,
      score: 74,
      tag: 'Talent Board',
    },
  ];
  for (const candidate of candidates) {
    const existing = await prisma.atsCandidate.findUnique({ where: { id: candidate.id } });
    if (existing) continue;
    await prisma.atsCandidate.create({
      data: {
        ...candidate,
        scopeKey: `${candidate.employerId}:${candidate.resumeId}:${candidate.jobId}`,
        note: 'Selected from the talent board for hospitality leadership.',
      },
    });
  }
}

async function seedBookmarksAndSavedJobs(): Promise<void> {
  await prisma.bookmarkedResume.upsert({
    where: { userId_resumeId: { userId: 'seed-user-vet', resumeId: 'seed-resume-dara' } },
    update: {},
    create: { userId: 'seed-user-vet', resumeId: 'seed-resume-dara' },
  });
  await prisma.bookmarkedResume.upsert({
    where: { userId_resumeId: { userId: 'seed-user-angkor', resumeId: 'seed-resume-rithy' } },
    update: {},
    create: { userId: 'seed-user-angkor', resumeId: 'seed-resume-rithy' },
  });
  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId: 'seed-user-sokha', jobId: 'seed-job-marketing-manager' } },
    update: {},
    create: { userId: 'seed-user-sokha', jobId: 'seed-job-marketing-manager' },
  });
  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId: 'seed-user-rithy', jobId: 'seed-job-fullstack' } },
    update: {},
    create: { userId: 'seed-user-rithy', jobId: 'seed-job-fullstack' },
  });
}

async function seedChat(): Promise<void> {
  const threadId = 'seed-thread-angkor-sokha';
  const existing = await prisma.chatThread.findUnique({ where: { id: threadId } });
  if (existing) return;

  await prisma.chatThread.create({
    data: {
      id: threadId,
      resumeId: 'seed-resume-sokha-head',
      jobId: 'seed-job-marketing-manager',
      seekerId: 'seed-user-sokha',
      employerId: 'seed-user-angkor',
      resumeHeadline: 'Head of Marketing',
      companyName: 'Angkor Tech Solutions',
      contactName: 'Pisey Chhun',
      lastMessageAt: daysAgo(0.2),
      lastReadSeekerAt: daysAgo(0.3),
      lastReadEmployerAt: daysAgo(0.1),
      messages: {
        create: [
          {
            id: 'seed-msg-1',
            senderId: 'seed-user-angkor',
            senderRole: 'EMPLOYER',
            text: 'Hi Sokha, your background looks like a strong fit for our Digital Marketing Manager role. Are you open to a quick call this week?',
            createdAt: daysAgo(0.5),
          },
          {
            id: 'seed-msg-2',
            senderId: 'seed-user-sokha',
            senderRole: 'SEEKER',
            text: 'Hello Pisey, thank you for reaching out. I am available Thursday afternoon or Friday morning.',
            createdAt: daysAgo(0.3),
          },
          {
            id: 'seed-msg-3',
            senderId: 'seed-user-angkor',
            senderRole: 'EMPLOYER',
            text: 'Thursday at 3pm works. I will send a Google Meet link to your email.',
            createdAt: daysAgo(0.2),
          },
        ],
      },
    },
  });
}

async function seedPayout(): Promise<void> {
  const existing = await prisma.payoutRequest.findFirst({
    where: { userId: 'seed-user-sokha' },
    select: { id: true },
  });
  if (existing) return;

  const [publishedResumes, sales] = await Promise.all([
    prisma.resume.count({ where: { ownerId: 'seed-user-sokha', published: true } }),
    prisma.purchase.aggregate({
      where: { ownerId: 'seed-user-sokha', status: 'PAID' },
      _sum: { ownerShareCents: true },
    }),
  ]);
  const earnedCents = publishedResumes * 10 + (sales._sum.ownerShareCents ?? 0);
  if (earnedCents < 2500) return;

  await prisma.payoutRequest.create({
    data: {
      id: 'seed-payout-sokha',
      userId: 'seed-user-sokha',
      userName: 'Sokha Chan',
      amountCents: 2500,
      resumeCount: publishedResumes,
      status: 'PENDING',
      activeKey: 'pending:seed-user-sokha',
      bankName: 'ABA Bank',
      accountName: 'Sokha Chan',
      accountNumber: '001 234 567',
      hasKhqr: false,
      createdAt: daysAgo(0.5),
    },
  });
}

async function seedAuditLogs(): Promise<void> {
  await prisma.auditLog.upsert({
    where: { id: 'seed-audit-approved-sokha' },
    update: {},
    create: {
      id: 'seed-audit-approved-sokha',
      actorId: 'seed-user-admin',
      action: 'RESUME_APPROVED',
      entityType: 'Resume',
      entityId: 'seed-resume-sokha-head',
      metadata: { seeded: true },
      createdAt: daysAgo(4),
    },
  });
  await prisma.auditLog.upsert({
    where: { id: 'seed-audit-refund-placeholder' },
    update: {},
    create: {
      id: 'seed-audit-refund-placeholder',
      actorId: 'seed-user-admin',
      action: 'SEED_DEMO_DATA_CREATED',
      entityType: 'System',
      entityId: 'seed',
      metadata: { seed: true, version: 1 },
      createdAt: now,
    },
  });
}

async function main(): Promise<void> {
  process.stdout.write('Seeding Clickworker ATS demo data…\n');
  await seedUsers();
  await seedResumes();
  await seedResumeFiles();
  await seedJobs();
  await seedApplications();
  await seedPurchases();
  await seedExtraAtsCandidates();
  await seedBookmarksAndSavedJobs();
  await seedChat();
  await seedPayout();
  await seedAuditLogs();

  const [userCount, jobCount, resumeCount, applicationCount, purchaseCount] = await Promise.all([
    prisma.user.count(),
    prisma.job.count(),
    prisma.resume.count(),
    prisma.application.count(),
    prisma.purchase.count(),
  ]);
  process.stdout.write(
    `Seed complete: ${userCount} users, ${jobCount} jobs, ${resumeCount} resumes, ${applicationCount} applications, ${purchaseCount} purchases.\n`,
  );
  process.stdout.write('Login: sokha.chan@clickworker.com.kh / demo123 (seeker)\n');
  process.stdout.write('Login: vet.por@clickworker.com.kh / demo123 (employer)\n');
  process.stdout.write('Login: admin@clickworker.com.kh / admin123 (admin)\n');
}

main()
  .catch((error) => {
    process.stderr.write(
      `Seed failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
