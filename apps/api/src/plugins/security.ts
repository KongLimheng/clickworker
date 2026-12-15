import { createHash, randomBytes } from 'node:crypto';

import type { AppConfig } from '@repo/config';
import { USER_ROLES, type UserRole } from '@repo/contracts';
import { compare, hash } from 'bcryptjs';
import type { FastifyReply } from 'fastify';
import { jwtVerify, SignJWT } from 'jose';

import { UnauthorizedError } from '../shared/errors.js';

const ISSUER = 'clickworker-api';
const AUDIENCE = 'clickworker-web';
const REFRESH_COOKIE_PATH = '/v1/auth';

function isRole(value: string): value is UserRole {
  return USER_ROLES.some((role) => role === value);
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

/**
 * Password hashing, access tokens and refresh-cookie helpers in one injectable
 * service so unit tests never need the real environment.
 */
export function createSecurity(config: AppConfig) {
  const accessKey = new TextEncoder().encode(config.JWT_ACCESS_SECRET);
  const cookieOptions = {
    path: REFRESH_COOKIE_PATH,
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: config.COOKIE_SAME_SITE,
    ...(config.COOKIE_DOMAIN ? { domain: config.COOKIE_DOMAIN } : {}),
  };

  return {
    async hashPassword(password: string): Promise<string> {
      return hash(password, config.PASSWORD_HASH_ROUNDS);
    },

    async verifyPassword(password: string, passwordHash: string): Promise<boolean> {
      return compare(password, passwordHash);
    },

    async signAccessToken(user: { id: string; role: UserRole }): Promise<string> {
      return new SignJWT({ role: user.role })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject(user.id)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(Math.floor(Date.now() / 1000) + config.ACCESS_TOKEN_TTL_SECONDS)
        .sign(accessKey);
    },

    async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
      try {
        const { payload } = await jwtVerify(token, accessKey, {
          algorithms: ['HS256'],
          issuer: ISSUER,
          audience: AUDIENCE,
        });
        const sub = payload.sub;
        const role = payload.role;
        if (!sub || typeof role !== 'string' || !isRole(role)) {
          throw new Error('Malformed token payload');
        }
        return { sub, role };
      } catch {
        throw new UnauthorizedError('Your session has expired. Please sign in again.', 'INVALID_TOKEN');
      }
    },

    createRefreshTokenValue(): string {
      return randomBytes(48).toString('base64url');
    },

    hashRefreshToken(value: string): string {
      return createHash('sha256').update(`${config.REFRESH_TOKEN_PEPPER}:${value}`).digest('hex');
    },

    refreshTokenExpiry(): Date {
      return new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    },

    setRefreshCookie(reply: FastifyReply, rawToken: string): void {
      reply.setCookie(config.COOKIE_NAME, rawToken, {
        ...cookieOptions,
        maxAge: config.REFRESH_TOKEN_TTL_DAYS * 86_400,
      });
    },

    clearRefreshCookie(reply: FastifyReply): void {
      reply.clearCookie(config.COOKIE_NAME, cookieOptions);
    },

    extractBearerToken(authorization: string | undefined): string | null {
      if (!authorization) return null;
      const [scheme, token] = authorization.split(' ');
      if (!token || scheme?.toLowerCase() !== 'bearer') return null;
      return token.trim() || null;
    },
  };
}

export type SecurityService = ReturnType<typeof createSecurity>;
