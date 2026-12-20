/** Shared types for the resume builder, CV Studio and the legacy bridge. */
import type { CompletenessResult, ResumeDto, UploadDto } from '@repo/contracts';

export type CvTemplateId = 'slate' | 'navy' | 'banner';

export interface CvTemplateDefinition {
  id: CvTemplateId;
  name: string;
  description: string;
  /** Small swatch used on the template picker card. */
  swatchClass: string;
  /** Preview classes (Tailwind) for each template. */
  headerClass: string;
  nameClass: string;
  headlineClass: string;
  contactClass: string;
  sectionTitleClass: string;
  sectionRuleClass: string;
}

export interface ResumeReferenceForm {
  key: string;
  name: string;
  position: string;
  phone: string;
  email: string;
}

export interface LegacyResumeExperience {
  title?: string;
  company?: string;
  period?: string;
  location?: string;
  duties?: string;
  wins?: string;
}

export interface LegacyResumeEducation {
  degree?: string;
  institution?: string;
  year?: string;
}

export interface LegacyResumeCertification {
  program?: string;
  issuer?: string;
  year?: string;
}

export interface LegacyResumeReference {
  id?: string;
  name?: string;
  position?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface LegacyResumeAttachment {
  id: string;
  name: string;
  type?: string;
  size?: number;
  kind?: string;
  generated?: boolean;
  serverFile?: boolean;
  url?: string;
}

/** Resume fields passed from the legacy form (localStorage shape). */
export interface LegacyResumeFormData {
  id?: string;
  applicantName?: string;
  headline?: string;
  category?: string;
  workType?: string;
  salary?: string;
  location?: string;
  years?: string | number;
  skills?: string | readonly string[];
  languages?: string | readonly string[];
  summary?: string;
  background?: string;
  photo?: string;
  highlights?: string | readonly string[];
  tools?: string;
  phone?: string;
  email?: string;
  telegram?: string;
  linkedin?: string;
  availability?: string;
  experience?: readonly LegacyResumeExperience[];
  education?: readonly LegacyResumeEducation[];
  certs?: readonly LegacyResumeCertification[];
  provinces?: readonly string[];
  coverUrl?: string | null;
  references?: readonly LegacyResumeReference[];
  cvTemplate?: string;
  attachments?: readonly LegacyResumeAttachment[];
  status?: string;
  approval?: string;
  published?: boolean;
  updatedAt?: number;
  createdAt?: number;
}

/** The resume subset the legacy modal and bridge load/collect. */
export interface ResumeFormEnhancementState {
  provinces: string[];
  coverUrl: string | null;
  references: LegacyResumeReference[];
  cvTemplate: CvTemplateId;
}

export interface ResumeFormBridge {
  load(resume?: Partial<LegacyResumeFormData> | null): void;
  collect(): ResumeFormEnhancementState;
  validate(): boolean;
  getState(): ResumeFormEnhancementState;
}

export interface PendingResumeFile {
  id: string;
  name: string;
  type: string;
  size: number;
  kind: string;
  file: File;
}

export interface SaveLegacyResumeInput {
  apiId: string | null;
  legacy: LegacyResumeFormData;
  submit: boolean;
  role?: string;
  files?: readonly PendingResumeFile[];
  removeFileIds?: readonly string[];
}

export interface SaveLegacyResumeResult {
  resume: ResumeDto;
  legacy: LegacyResumeFormData & { id: string };
  completeness: CompletenessResult | null;
  submitError: string | null;
  uploadErrors: string[];
}

export interface ResumeBridge {
  isApiResumeId(value: unknown): value is string;
  saveResume(input: SaveLegacyResumeInput): Promise<SaveLegacyResumeResult>;
  uploadCover(file: File): Promise<UploadDto>;
  attachResumeFile(resumeId: string, file: File, kind?: 'CV' | 'OTHER'): Promise<UploadDto>;
  errorMessage(error: unknown): string;
}

export interface CvPreviewExperience {
  title: string;
  company: string;
  period: string;
  location: string;
  duties: string[];
  wins: string[];
}

export interface CvPreviewEducation {
  degree: string;
  institution: string;
  year: string;
}

export interface CvPreviewCertification {
  program: string;
  issuer: string;
  year: string;
}

export interface CvPreviewData {
  applicantName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  provinces: string[];
  summary: string;
  highlights: string[];
  experience: CvPreviewExperience[];
  education: CvPreviewEducation[];
  certifications: CvPreviewCertification[];
  skills: string[];
  languages: string[];
  tools: string;
  availability: string;
  references: ResumeReferenceForm[];
}

export interface ResumePdfResult {
  blob: Blob;
  skipped: boolean;
}
