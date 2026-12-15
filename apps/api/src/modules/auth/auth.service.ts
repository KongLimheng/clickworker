import type { AppConfig } from '@repo/config';
import type { Logger } from '@repo/logger';
import { normalizePhone, slugify } from '@repo/contracts';
import type { z } from 'zod';
import type { ChangePasswordRequestSchema, LoginRequestSchema, RegisterRequestSchema } from '@repo/contracts';

import { ConflictError, ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import type { SecurityService } from '../../plugins/security.js';
import type { AuditService } from '../audit/audit.service.js';
import type { UsersService } from '../users/users.service.js';
import type { AuthRepository, AuthUserEntity as User } from './auth.repository.js';

export interface AuthRequestMeta {
  ip: string | null;
  userAgent: string | null;
  requestId: string;
  actorId: string | null;
}

export interface SessionResult {
  user: User;
  accessToken: string;
  rawRefreshToken: string;
  expiresIn: number;
}

export interface AuthServiceDeps {
  repo: AuthRepository;
  users: UsersService;
  security: SecurityService;
  audit: AuditService;
  config: AppConfig;
  logger: Logger;
}

export function createAuthService({ repo, users, security, audit, config, logger }: AuthServiceDeps) {
  let dummyHash: string | null = null;

  async function dummyPasswordHash(): Promise<string> {
    if (!dummyHash) dummyHash = await security.hashPassword('not-a-real-password');
    return dummyHash;
  }

  async function issueSession(user: User, meta: AuthRequestMeta): Promise<SessionResult> {
    const rawRefreshToken = security.createRefreshTokenValue();
    await repo.createRefreshToken({
      userId: user.id,
      tokenHash: security.hashRefreshToken(rawRefreshToken),
      expiresAt: security.refreshTokenExpiry(),
      userAgent: meta.userAgent?.slice(0, 500) ?? null,
      ip: meta.ip,
    });
    const accessToken = await security.signAccessToken({ id: user.id, role: user.role });
    logger.debug({ userId: user.id, requestId: meta.requestId }, 'session issued');
    return {
      user,
      accessToken,
      rawRefreshToken,
      expiresIn: config.ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  function auditContext(meta: AuthRequestMeta) {
    return {
      actorId: meta.actorId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    };
  }

  return {
    async register(
      input: z.infer<typeof RegisterRequestSchema>,
      meta: AuthRequestMeta,
    ): Promise<SessionResult> {
      const phoneNormalized = input.phone ? normalizePhone(input.phone) : null;

      const existing = await users.findByEmailOrPhone(input.email ?? null, phoneNormalized);
      if (existing) {
        throw new ConflictError(
          'An account with that email or phone number already exists',
          'ACCOUNT_EXISTS',
        );
      }

      let companySlug: string | null = null;
      if (input.role === 'EMPLOYER' && input.companyName) {
        const baseSlug = slugify(input.companyName) || `company-${Date.now().toString(36)}`;
        const taken = await users.findByCompanySlug(baseSlug);
        if (taken) {
          throw new ConflictError(
            'A company with this name already exists. Use the existing employer account or add a branch name.',
            'COMPANY_EXISTS',
          );
        }
        companySlug = baseSlug;
      }

      const user = await users.createUser({
        role: input.role,
        email: input.email ?? null,
        phone: input.phone ?? null,
        phoneNormalized,
        passwordHash: await security.hashPassword(input.password),
        name: input.name ?? input.contactName ?? null,
        companyName: input.companyName ?? null,
        companySlug,
        contactName: input.contactName ?? null,
        contactTitle: input.contactTitle ?? null,
        companySector: input.companySector ?? null,
        companySize: input.companySize ?? null,
        freeResumeUnlocks: input.role === 'EMPLOYER' ? config.FREE_EMPLOYER_RESUMES : 0,
      });

      const session = await issueSession(user, meta);
      await audit.record({
        action: 'AUTH_REGISTER',
        entityType: 'User',
        entityId: user.id,
        metadata: { role: user.role },
        context: auditContext(meta),
        actorId: user.id,
      });
      return session;
    },

    async login(input: z.infer<typeof LoginRequestSchema>, meta: AuthRequestMeta): Promise<SessionResult> {
      const identifier = input.identifier.trim();
      const isEmail = identifier.includes('@');
      const user = isEmail
        ? await users.findUserByEmail(identifier.toLowerCase())
        : await users.findUserByPhoneNormalized(normalizePhone(identifier));

      if (!user) {
        await security.verifyPassword(input.password, await dummyPasswordHash());
        throw new UnauthorizedError('Email/phone or password is incorrect', 'INVALID_CREDENTIALS');
      }

      const passwordOk = await security.verifyPassword(input.password, user.passwordHash);
      if (!passwordOk) {
        throw new UnauthorizedError('Email/phone or password is incorrect', 'INVALID_CREDENTIALS');
      }
      if (user.status === 'SUSPENDED') {
        throw new ForbiddenError(
          'This account is suspended. Contact the administrator.',
          'ACCOUNT_SUSPENDED',
        );
      }

      await users.markLogin(user.id);
      const session = await issueSession({ ...user, lastLoginAt: new Date() }, meta);
      await audit.record({
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        metadata: { role: user.role },
        context: auditContext(meta),
        actorId: user.id,
      });
      return session;
    },

    async refresh(rawRefreshToken: string | undefined, meta: AuthRequestMeta): Promise<SessionResult> {
      if (!rawRefreshToken) {
        throw new UnauthorizedError('No refresh session', 'NO_REFRESH_SESSION');
      }

      const stored = await repo.findRefreshToken(security.hashRefreshToken(rawRefreshToken));
      if (!stored) {
        throw new UnauthorizedError(
          'Your session has expired. Please sign in again.',
          'INVALID_REFRESH_TOKEN',
        );
      }
      if (stored.revokedAt || stored.expiresAt.getTime() <= Date.now()) {
        await repo.deleteRefreshTokenById(stored.id);
        throw new UnauthorizedError(
          'Your session has expired. Please sign in again.',
          'INVALID_REFRESH_TOKEN',
        );
      }
      if (stored.user.status === 'SUSPENDED') {
        await repo.deleteAllForUser(stored.userId);
        throw new ForbiddenError(
          'This account is suspended. Contact the administrator.',
          'ACCOUNT_SUSPENDED',
        );
      }

      const rawRefreshTokenNext = security.createRefreshTokenValue();
      await repo.rotateRefreshToken(stored.id, {
        userId: stored.userId,
        tokenHash: security.hashRefreshToken(rawRefreshTokenNext),
        expiresAt: security.refreshTokenExpiry(),
        userAgent: meta.userAgent?.slice(0, 500) ?? null,
        ip: meta.ip,
      });
      const accessToken = await security.signAccessToken({
        id: stored.user.id,
        role: stored.user.role,
      });
      return {
        user: stored.user,
        accessToken,
        rawRefreshToken: rawRefreshTokenNext,
        expiresIn: config.ACCESS_TOKEN_TTL_SECONDS,
      };
    },

    async logout(rawRefreshToken: string | undefined, meta: AuthRequestMeta): Promise<void> {
      if (rawRefreshToken) {
        await repo.deleteRefreshTokenByHash(security.hashRefreshToken(rawRefreshToken));
      }
      if (meta.actorId) {
        await audit.record({
          action: 'AUTH_LOGOUT',
          entityType: 'User',
          entityId: meta.actorId,
          context: auditContext(meta),
        });
      }
    },

    async me(userId: string): Promise<User> {
      return users.getById(userId);
    },

    async changePassword(
      userId: string,
      input: z.infer<typeof ChangePasswordRequestSchema>,
      meta: AuthRequestMeta,
    ): Promise<void> {
      const user = await users.getById(userId);
      const ok = await security.verifyPassword(input.currentPassword, user.passwordHash);
      if (!ok) {
        throw new UnauthorizedError('Your current password is incorrect', 'INVALID_CURRENT_PASSWORD');
      }
      await users.updatePassword(user.id, await security.hashPassword(input.newPassword));
      await repo.deleteAllForUser(user.id);
      await audit.record({
        action: 'PASSWORD_CHANGED',
        entityType: 'User',
        entityId: user.id,
        context: auditContext(meta),
      });
    },

    async revokeAllSessions(
      userId: string,
      tx?: Parameters<AuthRepository['deleteAllForUser']>[1],
    ): Promise<void> {
      await repo.deleteAllForUser(userId, tx);
    },

    async cleanupExpiredTokens(now = new Date()): Promise<number> {
      return repo.deleteExpiredOrRevoked(now);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
