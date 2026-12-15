import { UnrecoverableError, type Job } from 'bullmq';

import type { AuthService } from '../modules/auth/auth.service.js';
import { cleanupTokensPayloadSchema } from './cleanup-tokens.schema.js';

export function createCleanupTokensJob(auth: AuthService) {
  return async (job: Job): Promise<{ deletedTokens: number }> => {
    const parsed = cleanupTokensPayloadSchema.safeParse(job.data);
    if (!parsed.success) {
      throw new UnrecoverableError('Invalid payload for cleanup-tokens job');
    }
    const deletedTokens = await auth.cleanupExpiredTokens();
    return { deletedTokens };
  };
}
