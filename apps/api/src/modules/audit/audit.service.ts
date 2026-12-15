import type { Logger } from '@repo/logger';

import type { AuditContext } from '../../shared/pagination.js';
import type { AuditListFilters, AuditMetadata, AuditRepository } from './audit.repository.js';

export interface AuditRecordInput {
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: AuditMetadata;
  context: AuditContext;
  /** Overrides the actor from the request (registration and login). */
  actorId?: string | null;
}

export function createAuditService(repo: AuditRepository, logger: Logger) {
  return {
    /**
     * Best-effort audit trail: losing an audit row must never fail the business
     * request, but the failure stays visible in the API log.
     */
    async record(input: AuditRecordInput): Promise<void> {
      try {
        await repo.create({
          actorId: input.actorId === undefined ? input.context.actorId : input.actorId,
          action: input.action,
          entityType: input.entityType ?? null,
          entityId: input.entityId ?? null,
          ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
          ip: input.context.ip,
          userAgent: input.context.userAgent,
          requestId: input.context.requestId,
        });
      } catch (error) {
        logger.warn({ err: error, action: input.action }, 'could not write audit log');
      }
    },

    async list(filters: AuditListFilters, pagination: Parameters<AuditRepository['list']>[1]) {
      return repo.list(filters, pagination);
    },
  };
}

export type AuditService = ReturnType<typeof createAuditService>;
