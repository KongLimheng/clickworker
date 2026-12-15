import { z } from 'zod';

export const MetaSchema = z.object({
  sectors: z.array(z.string()),
  cities: z.array(z.string()),
  benefits: z.array(z.string()),
  jobTypes: z.array(z.string()),
  workTypes: z.array(z.string()),
  stages: z.array(z.string()),
  banks: z.array(z.string()),
});

export type MetaDto = z.infer<typeof MetaSchema>;
