import { formatSalary, type SalaryDto } from '@repo/contracts';

export type SalaryPeriodValue = SalaryDto['period'];

export function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function salaryDto(source: {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriodValue;
  salaryNegotiable: boolean;
}): SalaryDto {
  return {
    min: source.salaryMin,
    max: source.salaryMax,
    currency: source.salaryCurrency,
    period: source.salaryPeriod,
    negotiable: source.salaryNegotiable,
    text: formatSalary({
      min: source.salaryMin,
      max: source.salaryMax,
      currency: source.salaryCurrency,
      period: source.salaryPeriod,
      negotiable: source.salaryNegotiable,
    }),
  };
}

/** Public, absolute URL for a stored file. */
export function fileUrl(publicBaseUrl: string, fileId: string): string {
  return `${publicBaseUrl.replace(/\/+$/, '')}/v1/files/${fileId}`;
}
