import { z } from 'zod';

export const publishResumesPayloadSchema = z.strictObject({});
export type PublishResumesPayload = z.infer<typeof publishResumesPayloadSchema>;
