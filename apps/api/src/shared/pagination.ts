export interface Pagination {
  page: number;
  limit: number;
  skip: number;
  take: number;
}

/** Converts a validated `{ page, limit }` query into Prisma skip/take values. */
export function toPagination(input: { page: number; limit: number }): Pagination {
  return {
    page: input.page,
    limit: input.limit,
    skip: (input.page - 1) * input.limit,
    take: input.limit,
  };
}

export function paginationMeta(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/** Request metadata captured for audit rows without leaking the whole request. */
export interface AuditContext {
  actorId: string | null;
  ip: string | null;
  userAgent: string | null;
  requestId: string;
}
