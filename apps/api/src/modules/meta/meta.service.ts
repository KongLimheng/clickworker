import {
  APPLICATION_STAGES,
  BANKS,
  BENEFITS,
  CITIES,
  JOB_TYPES,
  SECTORS,
  WORK_TYPES,
  type MetaDto,
} from '@repo/contracts';

export function createMetaService() {
  const meta: MetaDto = {
    sectors: [...SECTORS],
    cities: [...CITIES],
    benefits: [...BENEFITS],
    jobTypes: [...JOB_TYPES],
    workTypes: [...WORK_TYPES],
    stages: [...APPLICATION_STAGES],
    banks: [...BANKS],
  };
  return {
    get(): MetaDto {
      return meta;
    },
  };
}

export type MetaService = ReturnType<typeof createMetaService>;
