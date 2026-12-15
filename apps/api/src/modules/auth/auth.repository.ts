import type { DatabaseClient, Prisma, RefreshToken, User } from '@repo/db';

export type AuthUserEntity = User;
export type StoredRefreshToken = RefreshToken & { user: User };

export function createAuthRepository(db: DatabaseClient) {
  return {
    async findRefreshToken(tokenHash: string): Promise<StoredRefreshToken | null> {
      return db.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
    },

    async createRefreshToken(
      data: Prisma.RefreshTokenUncheckedCreateInput,
      tx?: Prisma.TransactionClient,
    ): Promise<RefreshToken> {
      return (tx ?? db).refreshToken.create({ data });
    },

    async deleteRefreshTokenByHash(tokenHash: string): Promise<void> {
      await db.refreshToken.deleteMany({ where: { tokenHash } });
    },

    async deleteRefreshTokenById(id: string): Promise<void> {
      await db.refreshToken.deleteMany({ where: { id } });
    },

    async deleteAllForUser(userId: string, tx?: Prisma.TransactionClient): Promise<void> {
      await (tx ?? db).refreshToken.deleteMany({ where: { userId } });
    },

    /** Single-use rotation: the presented token is replaced atomically. */
    async rotateRefreshToken(
      currentId: string,
      next: Prisma.RefreshTokenUncheckedCreateInput,
    ): Promise<RefreshToken> {
      return db.$transaction(async (tx) => {
        await tx.refreshToken.deleteMany({ where: { id: currentId } });
        return tx.refreshToken.create({ data: next });
      });
    },

    async deleteExpiredOrRevoked(now = new Date()): Promise<number> {
      const result = await db.refreshToken.deleteMany({
        where: { OR: [{ expiresAt: { lte: now } }, { revokedAt: { not: null } }] },
      });
      return result.count;
    },
  };
}

export type AuthRepository = ReturnType<typeof createAuthRepository>;
