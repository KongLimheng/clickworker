import type { AuditLog, DatabaseClient, Prisma, Role } from '@repo/db';

import type { Pagination } from '../../shared/pagination.js';

export type AuditMetadata = Prisma.InputJsonValue;

export interface AuditCreateInput {
  actorId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata?: Prisma.InputJsonValue;
  ip: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export interface AuditListFilters {
  action?: string;
  actorId?: string;
  entityType?: string;
  entityId?: string;
  from?: Date;
  to?: Date;
}

export type AuditLogRecord = AuditLog & {
  actor: { id: string; name: string | null; email: string | null; role: Role } | null;
};

export function createAuditRepository(db: DatabaseClient) {
  return {
    async create(input: AuditCreateInput): Promise<void> {
      await db.auditLog.create({ data: input });
    },

    async list(
      filters: AuditListFilters,
      pagination: Pagination,
    ): Promise<{ total: number; logs: AuditLogRecord[] }> {
      const where: Prisma.AuditLogWhereInput = {
        ...(filters.action ? { action: { contains: filters.action, mode: 'insensitive' } } : {}),
        ...(filters.actorId ? { actorId: filters.actorId } : {}),
        ...(filters.entityType ? { entityType: filters.entityType } : {}),
        ...(filters.entityId ? { entityId: filters.entityId } : {}),
        ...(filters.from || filters.to
          ? {
              createdAt: {
                ...(filters.from ? { gte: filters.from } : {}),
                ...(filters.to ? { lte: filters.to } : {}),
              },
            }
          : {}),
      };

      const [total, logs] = await Promise.all([
        db.auditLog.count({ where }),
        db.auditLog.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          include: { actor: { select: { id: true, name: true, email: true, role: true } } },
        }),
      ]);
      return { total, logs };
    },
  };
}

export type AuditRepository = ReturnType<typeof createAuditRepository>;
