/** CV Studio template catalogue and helpers. */
import type { CvPreviewData, CvTemplateDefinition, CvTemplateId } from './types';

export const CV_TEMPLATE_IDS: readonly CvTemplateId[] = ['slate', 'navy', 'banner'];

const SLATE_TEMPLATE: CvTemplateDefinition = {
  id: 'slate',
  name: 'Slate',
  description: 'Calm light header with crisp slate typography.',
  swatchClass: 'bg-gradient-to-r from-slate-100 via-slate-300 to-slate-600',
  headerClass: 'border-b border-slate-200 bg-slate-100 px-4 py-3 text-slate-900',
  nameClass: 'text-[15px] font-extrabold tracking-tight text-slate-900',
  headlineClass: 'text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-600',
  contactClass: 'text-[7.5px] text-slate-600',
  sectionTitleClass: 'text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-slate-600',
  sectionRuleClass: 'border-slate-200',
};

export const CV_TEMPLATES: readonly CvTemplateDefinition[] = [
  SLATE_TEMPLATE,
  {
    id: 'navy',
    name: 'Navy',
    description: 'Classic deep navy header with blue accents.',
    swatchClass: 'bg-gradient-to-r from-slate-950 via-blue-950 to-blue-600',
    headerClass: 'bg-slate-950 px-4 py-3 text-white',
    nameClass: 'text-[15px] font-extrabold tracking-tight text-white',
    headlineClass: 'text-[9px] font-semibold text-blue-200',
    contactClass: 'text-[7.5px] text-slate-200',
    sectionTitleClass: 'text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-blue-700',
    sectionRuleClass: 'border-blue-200',
  },
  {
    id: 'banner',
    name: 'Banner',
    description: 'Bold blue banner with a gold side stripe.',
    swatchClass: 'bg-gradient-to-r from-blue-600 via-blue-500 to-amber-300',
    headerClass: 'border-l-[5px] border-amber-300 bg-blue-600 px-4 py-3 text-white',
    nameClass: 'text-[15px] font-extrabold tracking-tight text-white',
    headlineClass: 'text-[9px] font-semibold uppercase tracking-[0.1em] text-blue-100',
    contactClass: 'text-[7.5px] text-blue-50',
    sectionTitleClass: 'text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-blue-700',
    sectionRuleClass: 'border-blue-200',
  },
];

/** Falls back to the first template for unknown or missing values. */
export function normalizeCvTemplate(value: unknown): CvTemplateId {
  return CV_TEMPLATE_IDS.includes(value as CvTemplateId) ? (value as CvTemplateId) : 'slate';
}

/** Looks up a template definition by id, falling back to Slate. */
export function getCvTemplate(value: unknown): CvTemplateDefinition {
  const id = normalizeCvTemplate(value);
  return CV_TEMPLATES.find((template) => template.id === id) ?? SLATE_TEMPLATE;
}

/** Safe file name stem for downloaded/generated CVs. */
export function cvFileStem(data: Pick<CvPreviewData, 'applicantName' | 'headline'>): string {
  const raw = String(data.applicantName || data.headline || 'Applicant')
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return raw || 'Applicant';
}

/** Builds the standard PDF file name for a CV. */
export function cvFileName(data: Pick<CvPreviewData, 'applicantName' | 'headline'>): string {
  return `${cvFileStem(data)}_CV.pdf`;
}
