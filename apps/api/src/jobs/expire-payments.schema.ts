import { z } from 'zod';

export const expirePaymentsPayloadSchema = z.strictObject({});
export type ExpirePaymentsPayload = z.infer<typeof expirePaymentsPayloadSchema>;
