/**
 * Bridge between the API session store and the legacy auth screen. Installs
 * window.cwAuthBridge so legacy scripts can call async auth operations, and
 * pushes mapped users into window.cwApplyAuthSession.
 */
import type { ApiUser } from '@repo/contracts';

import { api, type ProfileUpdateInput, type RegisterInput } from '../lib/api';
import { authErrorMessage } from './errors';
import { toLegacyUser, type LegacyUser } from './legacy-user';
import { session } from './session';

export type DemoRole = 'seeker' | 'employer' | 'admin';

export interface AuthResult {
  user: ApiUser;
  legacyUser: LegacyUser;
}

/** Seeded demo accounts from packages/db/prisma/seed.ts. */
const DEMO_ACCOUNTS: Record<DemoRole, { identifier: string; password: string }> = {
  seeker: { identifier: 'sokha.chan@clickworker.com.kh', password: 'demo123' },
  employer: { identifier: 'vet.por@clickworker.com.kh', password: 'demo123' },
  admin: { identifier: 'admin@clickworker.com.kh', password: 'admin123' },
};

declare global {
  interface Window {
    /** Defined by public/legacy/features/auth.js once the scripts load. */
    cwApplyAuthSession?: (user: LegacyUser | null) => void;
    cwAuthBridge?: {
      login(identifier: string, password: string): Promise<AuthResult>;
      register(payload: RegisterInput): Promise<AuthResult>;
      demoLogin(role: DemoRole): Promise<AuthResult>;
      logout(): Promise<void>;
      completeProfile(payload: ProfileUpdateInput): Promise<AuthResult>;
      uploadLogo(dataUrl: string): Promise<AuthResult>;
      errorMessage(error: unknown): string;
    };
  }
}

/** Wraps an API user as both the API and legacy-mapped shapes. */
function authResult(user: ApiUser): AuthResult {
  return { user, legacyUser: toLegacyUser(user) };
}

/** Converts the legacy registration preview (a data URL) into a File for /uploads. */
async function dataUrlToFile(dataUrl: string): Promise<File> {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(dataUrl);
  if (!match) throw new Error('Invalid logo image');
  const mimeType = match[1] ?? 'image/png';
  const payload = match[3] ?? '';
  const binary = match[2] ? atob(payload) : decodeURIComponent(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new File([bytes], 'company-logo.png', { type: mimeType });
}

/** Uploads the logo and stores its public URL on the employer profile. */
async function uploadLogo(dataUrl: string): Promise<AuthResult> {
  const uploaded = await api.upload(await dataUrlToFile(dataUrl), {
    kind: 'IMAGE',
    visibility: 'PUBLIC',
  });
  return authResult(await session.completeProfile({ companyLogoUrl: uploaded.url }));
}

let legacyReady = false;
let pending: { user: LegacyUser | null } | null = null;

/** Pushes the mapped user into the legacy UI once its scripts exist. */
function applyToLegacy(user: LegacyUser | null): void {
  const apply = window.cwApplyAuthSession;
  if (legacyReady && typeof apply === 'function') {
    apply(user);
    return;
  }
  pending = { user };
}

/** Marks legacy scripts ready and applies the latest queued session state. */
function flushPending(): void {
  legacyReady = true;
  if (!pending) return;
  const { user } = pending;
  pending = null;
  window.cwApplyAuthSession?.(user);
}

/**
 * Installs the async functions the legacy auth screen calls, mirrors session
 * changes into `currentUser`, and restores the cookie session on startup.
 * Safe to call once from main.tsx before the legacy scripts load.
 */
export function installLegacyAuthBridge(): void {
  if (window.cwAuthBridge) return;

  window.cwAuthBridge = {
    login: async (identifier, password) => authResult(await session.login(identifier, password)),
    register: async (payload) => authResult(await session.register(payload)),
    demoLogin: async (role) => {
      const account = DEMO_ACCOUNTS[role];
      return authResult(await session.login(account.identifier, account.password));
    },
    logout: () => session.logout(),
    completeProfile: async (payload) => authResult(await session.completeProfile(payload)),
    uploadLogo: (dataUrl) => uploadLogo(dataUrl),
    errorMessage: authErrorMessage,
  };

  session.subscribe((snapshot) => {
    if (snapshot.status === 'loading') return;
    applyToLegacy(snapshot.user ? toLegacyUser(snapshot.user) : null);
  });

  window.addEventListener('legacy-ready', flushPending, { once: true });
  void session.restore();
}
