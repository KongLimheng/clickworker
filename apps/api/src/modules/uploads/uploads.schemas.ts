import { z } from 'zod';

import { IdSchema } from '@repo/contracts';

export const resumeFileParamsSchema = z.object({
  id: IdSchema,
  fileId: IdSchema,
});
