import type { UserRole } from '@repo/contracts';

/** The authenticated user passed from routes into services. */
export interface Actor {
  id: string;
  role: UserRole;
}
