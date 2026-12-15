import { z } from 'zod';

export const expireJobsPayloadSchema = z.strictObject({});
export type ExpireJobsPayload = z.infer<typeof expireJobsPayloadSchema>;
