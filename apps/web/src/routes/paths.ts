/** Route map and pure access helpers for public and guarded private pages. */
export type AppRole = 'SEEKER' | 'EMPLOYER' | 'ADMIN';

export const ROUTES = {
  home: '/',
  jobs: '/jobs',
  jobDetail: '/jobs/:id',
  talent: '/talent',
  pricing: '/pricing',
  howItWorks: '/how-it-works',
  about: '/about',
  portal: '/portal',
  portalApplications: '/portal/applications',
  dashboard: '/dashboard',
  ats: '/ats',
  admin: '/admin',
  login: '/login',
} as const;

/** Roles allowed to open each protected route path. */
export const PRIVATE_ROUTE_ROLES: Readonly<Record<string, readonly AppRole[]>> = {
  [ROUTES.portal]: ['SEEKER'],
  [ROUTES.portalApplications]: ['SEEKER'],
  [ROUTES.dashboard]: ['SEEKER', 'EMPLOYER', 'ADMIN'],
  [ROUTES.ats]: ['EMPLOYER'],
  [ROUTES.admin]: ['ADMIN'],
};

export type SectionKey =
  'hero' | 'jobs' | 'featured' | 'talent' | 'tech' | 'how' | 'pricing' | 'ats' | 'leadership';

function emptySections(): Record<SectionKey, boolean> {
  return {
    hero: false,
    jobs: false,
    featured: false,
    talent: false,
    tech: false,
    how: false,
    pricing: false,
    ats: false,
    leadership: false,
  };
}

/** Normalizes a pathname (leading slash, no trailing slash except root). */
export function normalizePath(pathname: string): string {
  const trimmed = String(pathname || '/').trim();
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (withSlash === '/') return '/';
  return withSlash.replace(/\/+$/, '') || '/';
}

/** Builds the public job detail path for an API job id. */
export function jobDetailPath(id: string): string {
  return `${ROUTES.jobs}/${encodeURIComponent(String(id))}`;
}

/** Reads the job id from `/jobs/:id`, or null for other paths. */
export function jobIdFromPath(pathname: string): string | null {
  const parts = normalizePath(pathname).split('/').filter(Boolean);
  if (parts.length !== 2 || parts[0] !== 'jobs') return null;
  const raw = parts[1] ?? '';
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Returns the roles required for a protected path, or null for a public path. */
export function requiredRolesForPath(pathname: string): readonly AppRole[] | null {
  return PRIVATE_ROUTE_ROLES[normalizePath(pathname)] ?? null;
}

/** True when the path is one of the guarded private routes. */
export function isPrivatePath(pathname: string): boolean {
  return requiredRolesForPath(pathname) !== null;
}

/**
 * Only allows same-origin absolute paths as post-login destinations so a
 * crafted `?next=` cannot redirect to another site or loop back to /login.
 */
export function safeNextPath(raw: string | null | undefined): string {
  const value = String(raw ?? '').trim();
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  if (/[\\\r\n]/.test(value) || value.includes('://')) return '/';
  if (
    value === ROUTES.login ||
    value.startsWith(`${ROUTES.login}?`) ||
    value.startsWith(`${ROUTES.login}/`)
  ) {
    return '/';
  }
  return value;
}

/** Reads the safe `next` destination from a query string. */
export function nextPathFromSearch(search: string): string {
  return safeNextPath(new URLSearchParams(search).get('next'));
}

/** Builds the login route with a return path. */
export function loginPath(nextPath: string): string {
  return `${ROUTES.login}?next=${encodeURIComponent(safeNextPath(nextPath))}`;
}

/** The default private landing route for a signed-in role. */
export function defaultPathForRole(role: string | null | undefined): string {
  if (role === 'SEEKER') return ROUTES.portal;
  if (role === 'EMPLOYER') return ROUTES.ats;
  if (role === 'ADMIN') return ROUTES.admin;
  return ROUTES.dashboard;
}

/** Human label for role diagnostics and headings. */
export function roleLabel(role: string | null | undefined): string {
  if (role === 'SEEKER') return 'Job Seeker';
  if (role === 'EMPLOYER') return 'Employer HR';
  if (role === 'ADMIN') return 'Admin';
  return 'Guest';
}

export interface RouteAccessInput {
  pathname: string;
  search?: string;
  status: 'loading' | 'authenticated' | 'anonymous';
  role?: string | null;
  /** Optional explicit role list; otherwise the path map decides. */
  requiredRoles?: readonly AppRole[] | null;
}

export type RouteAccess =
  | { kind: 'public' }
  | { kind: 'loading'; requiredRoles: readonly AppRole[] }
  | { kind: 'redirect-login'; to: string; requiredRoles: readonly AppRole[] }
  | { kind: 'forbidden'; requiredRoles: readonly AppRole[] }
  | { kind: 'allowed'; requiredRoles: readonly AppRole[] };

/** Pure guard decision used by RouteGuard and unit tests. */
export function resolveRouteAccess(input: RouteAccessInput): RouteAccess {
  const roles = input.requiredRoles ?? requiredRolesForPath(input.pathname);
  if (!roles) return { kind: 'public' };
  if (input.status === 'loading') return { kind: 'loading', requiredRoles: roles };
  if (input.status !== 'authenticated' || !input.role) {
    return {
      kind: 'redirect-login',
      to: loginPath(`${normalizePath(input.pathname)}${input.search ?? ''}`),
      requiredRoles: roles,
    };
  }
  if (!(roles as readonly string[]).includes(input.role)) {
    return { kind: 'forbidden', requiredRoles: roles };
  }
  return { kind: 'allowed', requiredRoles: roles };
}

/** Which landing sections are visible on each public route. */
export function visibleSectionsForPath(pathname: string): Record<SectionKey, boolean> {
  const path = normalizePath(pathname);
  const sections = emptySections();
  if (path === ROUTES.home) {
    for (const key of Object.keys(sections) as SectionKey[]) sections[key] = true;
    return sections;
  }
  if (path === ROUTES.jobs) {
    sections.jobs = true;
    return sections;
  }
  if (path === ROUTES.talent) {
    sections.talent = true;
    return sections;
  }
  if (path === ROUTES.pricing) {
    sections.pricing = true;
    return sections;
  }
  if (path === ROUTES.howItWorks) {
    sections.how = true;
    return sections;
  }
  if (path === ROUTES.about) {
    sections.leadership = true;
    return sections;
  }
  if (path === ROUTES.ats) {
    sections.ats = true;
    return sections;
  }
  return sections;
}

/** Document title for a location path. */
export function routeTitle(pathname: string): string {
  const path = normalizePath(pathname);
  if (path === ROUTES.home) return 'Smart Recruitment & Cloud ATS';
  if (path === ROUTES.jobs) return 'Jobs';
  if (jobIdFromPath(path) !== null) return 'Job details';
  if (path === ROUTES.talent) return 'Talent Board';
  if (path === ROUTES.pricing) return 'Pricing';
  if (path === ROUTES.howItWorks) return 'How It Works';
  if (path === ROUTES.about) return 'About Us';
  if (path === ROUTES.portal || path === ROUTES.portalApplications) return 'My Portal';
  if (path === ROUTES.dashboard) return 'Dashboard';
  if (path === ROUTES.ats) return 'Employer ATS Pipeline';
  if (path === ROUTES.admin) return 'Admin Dashboard';
  if (path === ROUTES.login) return 'Sign In';
  return 'Page Not Found';
}
