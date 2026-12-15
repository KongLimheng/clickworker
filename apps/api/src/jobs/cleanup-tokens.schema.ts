import { z } from 'zod';

export const cleanupTokensPayloadSchema = z.strictObject({});
export type CleanupTokensPayload = z.infer<typeof cleanupTokensPayloadSchema>;
