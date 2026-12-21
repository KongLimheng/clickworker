/** Pure helpers for the richer company card shown inside the job modal. */
import type { CompanyDto, JobDto } from '@repo/contracts';

import { companyFromJob } from './format';

export interface CompanyCardFact {
  key: string;
  icon: string;
  label: string;
  value: string;
  href?: string | null;
}

export interface CompanyCardModel {
  company: CompanyDto;
  name: string;
  logoUrl: string | null;
  tags: string[];
  about: string;
  aboutIsFallback: boolean;
  facts: CompanyCardFact[];
  websiteHref: string | null;
  hasCompanyDetails: boolean;
}

/** Turns a stored website string into a safe https link when it looks like a domain. */
export function websiteHref(website: string | null | undefined): string | null {
  const trimmed = String(website ?? '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return /^(https?:\/\/)[\w-]+(\.[\w-]+)+([^\s"'<>]*)?$/i.test(candidate) ? candidate : null;
}

function normalizedName(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Finds the directory row whose company name matches the job's company name. */
export function pickCompanyMatch(
  companies: readonly CompanyDto[] | null | undefined,
  companyName: string,
): CompanyDto | null {
  const target = normalizedName(companyName);
  if (!target) return null;
  return (companies ?? []).find((company) => normalizedName(company.name) === target) ?? null;
}

function uniqueValues(values: ReadonlyArray<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const text = String(value ?? '').trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
  }
  return result;
}

/**
 * Builds the company card from the companies API row, falling back to the
 * job's own company/category/location/schedule fields when the directory has
 * no data or the request fails.
 */
export function companyCardModel(company: CompanyDto | null | undefined, job: JobDto): CompanyCardModel {
  const source = company ?? companyFromJob(job, job.posts);
  const name = source.name.trim() || job.companyName;
  const logoUrl = source.logoUrl ?? job.companyLogoUrl ?? null;
  const sector = source.sector?.trim() || job.category;
  const address = source.address?.trim() || job.location;
  const tags = uniqueValues([sector, source.size, job.location]);
  const about =
    source.description?.trim() || `${name} is hiring for ${job.category} roles in ${job.location}.`;
  const website = source.website?.trim() || null;
  const siteHref = websiteHref(website);

  const facts: CompanyCardFact[] = [
    { key: 'sector', icon: 'fa-layer-group', label: 'Sector', value: sector },
  ];
  if (source.size?.trim()) {
    facts.push({ key: 'size', icon: 'fa-users', label: 'Company size', value: source.size.trim() });
  }
  if (website) {
    facts.push({
      key: 'website',
      icon: 'fa-globe',
      label: 'Website',
      value: website,
      href: siteHref,
    });
  }
  facts.push({ key: 'address', icon: 'fa-location-dot', label: 'Address', value: address });
  if (job.location.trim()) {
    facts.push({
      key: 'location',
      icon: 'fa-location-dot',
      label: 'Location',
      value: job.location.trim(),
    });
  }
  facts.push({
    key: 'posts',
    icon: 'fa-briefcase',
    label: 'Open positions',
    value: `${job.posts} position${job.posts === 1 ? '' : 's'} hiring now`,
  });
  if (job.schedule?.trim()) {
    facts.push({
      key: 'schedule',
      icon: 'fa-clock',
      label: 'Schedule',
      value: job.schedule.trim(),
    });
  }

  return {
    company: source,
    name,
    logoUrl,
    tags,
    about,
    aboutIsFallback: !source.description?.trim(),
    facts,
    websiteHref: siteHref,
    hasCompanyDetails: Boolean(company),
  };
}
