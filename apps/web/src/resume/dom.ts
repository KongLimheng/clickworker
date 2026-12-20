/** Reads the legacy modal inputs into preview/PDF shapes for CV Studio. */
import { splitLanguages, splitLines, splitList } from './form';
import { referencesToFormRows } from './references';
import type {
  CvPreviewData,
  LegacyResumeCertification,
  LegacyResumeEducation,
  LegacyResumeExperience,
  LegacyResumeFormData,
} from './types';

function fieldValue(id: string): string {
  const element = document.getElementById(id) as
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
  return element ? element.value.trim() : '';
}

function readRows(listId: string, fields: readonly string[]): Array<Record<string, string>> {
  const list = document.getElementById(listId);
  if (!list) return [];
  return [...list.querySelectorAll<HTMLElement>('.rrow')].map((row) => {
    const values: Record<string, string> = {};
    for (const field of fields) {
      const input = row.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-f="${field}"]`);
      values[field] = input ? input.value.trim() : '';
    }
    return values;
  });
}

function rowText(row: Record<string, string> | undefined, key: string): string {
  return row?.[key] ?? '';
}

/** Snapshot used for the live CV Studio preview and the template PDF. */
export function readResumeDraftFromDom(): { preview: CvPreviewData; legacy: LegacyResumeFormData } {
  const state = window.cwResumeForm?.getState();
  const references = state?.references ?? [];
  const provinces = state?.provinces ?? [];
  const applicantName = fieldValue('rs-applicant');
  const headline = fieldValue('rs-headline');
  const email = fieldValue('rs-email');
  const phone = fieldValue('rs-phone');
  const location = fieldValue('rs-location');
  const summary = fieldValue('rs-summary');
  const tools = fieldValue('rs-tools');
  const availability = fieldValue('rs-avail');

  const experienceRows = readRows('rs-exp-list', [
    'title',
    'company',
    'period',
    'location',
    'duties',
    'wins',
  ]);
  const educationRows = readRows('rs-edu-list', ['degree', 'institution', 'year']);
  const certRows = readRows('rs-cert-list', ['program', 'issuer', 'year']);

  const experience: LegacyResumeExperience[] = experienceRows.map((row) => ({
    title: rowText(row, 'title'),
    company: rowText(row, 'company'),
    period: rowText(row, 'period'),
    location: rowText(row, 'location'),
    duties: rowText(row, 'duties'),
    wins: rowText(row, 'wins'),
  }));
  const education: LegacyResumeEducation[] = educationRows.map((row) => ({
    degree: rowText(row, 'degree'),
    institution: rowText(row, 'institution'),
    year: rowText(row, 'year'),
  }));
  const certs: LegacyResumeCertification[] = certRows.map((row) => ({
    program: rowText(row, 'program'),
    issuer: rowText(row, 'issuer'),
    year: rowText(row, 'year'),
  }));

  const highlights = splitLines(fieldValue('rs-highlights'));
  const skills = splitList(fieldValue('rs-skills'));
  const languages = splitLanguages(fieldValue('rs-langs'));

  const preview: CvPreviewData = {
    applicantName,
    headline,
    email,
    phone,
    location,
    provinces,
    summary,
    highlights,
    experience: experience
      .filter((entry) => entry.title || entry.company)
      .map((entry) => ({
        title: entry.title ?? '',
        company: entry.company ?? '',
        period: entry.period ?? '',
        location: entry.location ?? '',
        duties: splitLines(entry.duties),
        wins: splitLines(entry.wins),
      })),
    education: education
      .filter((entry) => entry.degree || entry.institution)
      .map((entry) => ({
        degree: entry.degree ?? '',
        institution: entry.institution ?? '',
        year: entry.year ?? '',
      })),
    certifications: certs
      .filter((entry) => entry.program || entry.issuer)
      .map((entry) => ({
        program: entry.program ?? '',
        issuer: entry.issuer ?? '',
        year: entry.year ?? '',
      })),
    skills,
    languages,
    tools,
    availability,
    references: referencesToFormRows(references),
  };

  const legacy: LegacyResumeFormData = {
    applicantName,
    headline,
    category: fieldValue('rs-category'),
    workType: fieldValue('rs-type'),
    salary: fieldValue('rs-salary'),
    location,
    years: fieldValue('rs-years'),
    skills: fieldValue('rs-skills'),
    languages: fieldValue('rs-langs'),
    summary,
    background: fieldValue('rs-background'),
    highlights: fieldValue('rs-highlights'),
    tools,
    phone,
    email,
    telegram: fieldValue('rs-telegram'),
    linkedin: fieldValue('rs-linkedin'),
    availability,
    experience,
    education,
    certs,
    provinces,
    coverUrl: state?.coverUrl ?? null,
    references,
    cvTemplate: state?.cvTemplate,
  };

  return { preview, legacy };
}
