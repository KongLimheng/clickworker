import { z } from 'zod';

import { SelectionStatusSchema } from '../common/enums.schema.js';
import { IdSchema, IsoDateSchema } from '../common/ids.schema.js';

/** Employer shortlist entry for a resume (selections), unique per employer + resume. */
export const SelectionSchema = z
  .object({
    id: z.string(),
    resumeId: IdSchema,
    employerId: IdSchema,
    status: SelectionStatusSchema,
    createdAt: IsoDateSchema,
    updatedAt: IsoDateSchema,
  })
  .meta({ description: 'Employer selection record for a resume.' });

export type SelectionDto = z.infer<typeof SelectionSchema>;

export const SelectionResponseSchema = z.object({ selection: SelectionSchema });

export const SelectionListSchema = z.object({ selections: z.array(SelectionSchema) });

export const SelectionResumeParamsSchema = z.object({ resumeId: IdSchema });

export const CreateSelectionRequestSchema = z.strictObject({ resumeId: IdSchema });

export const UpdateSelectionRequestSchema = z.strictObject({ status: SelectionStatusSchema });
