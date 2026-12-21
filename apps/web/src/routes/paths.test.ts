import { describe, expect, it } from 'vitest';

import {
  defaultPathForRole,
  isPrivatePath,
  jobDetailPath,
  jobIdFromPath,
  loginPath,
  nextPathFromSearch,
  normalizePath,
  requiredRolesForPath,
  resolveRouteAccess,
  ROUTES,
  routeTitle,
  safeNextPath,
  visibleSectionsForPath,
} from './paths';

describe('route path helpers', () => {
  it('normalizes paths and builds job detail routes', () => {
    expect(normalizePath('jobs/')).toBe('/jobs');
    expect(normalizePath('/jobs///')).toBe('/jobs');
    expect(normalizePath('/')).toBe('/');
    expect(jobDetailPath('seed-job-draft')).toBe('/jobs/seed-job-draft');
    expect(jobDetailPath('a b')).toBe('/jobs/a%20b');
    expect(jobIdFromPath('/jobs/seed-job-draft')).toBe('seed-job-draft');
    expect(jobIdFromPath('/jobs/a%20b')).toBe('a b');
    expect(jobIdFromPath('/jobs')).toBeNull();
    expect(jobIdFromPath('/talent/1')).toBeNull();
  });

  it('maps private routes to required roles and leaves public routes open', () => {
    expect(requiredRolesForPath('/portal')).toEqual(['SEEKER']);
    expect(requiredRolesForPath('/portal/applications')).toEqual(['SEEKER']);
    expect(requiredRolesForPath('/dashboard')).toEqual(['SEEKER', 'EMPLOYER', 'ADMIN']);
    expect(requiredRolesForPath('/ats')).toEqual(['EMPLOYER']);
    expect(requiredRolesForPath('/admin')).toEqual(['ADMIN']);
    expect(requiredRolesForPath('/jobs')).toBeNull();
    expect(requiredRolesForPath('/pricing')).toBeNull();
    expect(isPrivatePath('/ats')).toBe(true);
    expect(isPrivatePath('/talent')).toBe(false);
    expect(defaultPathForRole('SEEKER')).toBe('/portal');
    expect(defaultPathForRole('EMPLOYER')).toBe('/ats');
    expect(defaultPathForRole('ADMIN')).toBe('/admin');
  });

  it('keeps login destinations internal and encodes the return path', () => {
    expect(safeNextPath('/portal?tab=apps')).toBe('/portal?tab=apps');
    expect(safeNextPath('https://evil.example/phish')).toBe('/');
    expect(safeNextPath('//evil.example/phish')).toBe('/');
    expect(safeNextPath('/\\evil.example')).toBe('/');
    expect(safeNextPath('/login?next=/portal')).toBe('/');
    expect(safeNextPath('')).toBe('/');
    expect(loginPath('/portal/applications')).toBe('/login?next=%2Fportal%2Fapplications');
    expect(nextPathFromSearch('?next=%2Fats')).toBe('/ats');
    expect(nextPathFromSearch('?next=https%3A%2F%2Fevil.example')).toBe('/');
    expect(nextPathFromSearch('')).toBe('/');
  });

  it('resolves public, loading, login redirect, forbidden and allowed states', () => {
    expect(resolveRouteAccess({ pathname: '/jobs', status: 'anonymous', role: null })).toEqual({
      kind: 'public',
    });
    expect(resolveRouteAccess({ pathname: '/portal', status: 'loading', role: null })).toEqual({
      kind: 'loading',
      requiredRoles: ['SEEKER'],
    });
    expect(
      resolveRouteAccess({ pathname: '/portal', search: '?tab=apps', status: 'anonymous', role: null }),
    ).toEqual({
      kind: 'redirect-login',
      to: '/login?next=%2Fportal%3Ftab%3Dapps',
      requiredRoles: ['SEEKER'],
    });
    expect(resolveRouteAccess({ pathname: '/ats', status: 'authenticated', role: 'SEEKER' })).toEqual({
      kind: 'forbidden',
      requiredRoles: ['EMPLOYER'],
    });
    expect(resolveRouteAccess({ pathname: '/ats', status: 'authenticated', role: 'EMPLOYER' })).toEqual({
      kind: 'allowed',
      requiredRoles: ['EMPLOYER'],
    });
    expect(resolveRouteAccess({ pathname: '/dashboard', status: 'authenticated', role: 'ADMIN' })).toEqual({
      kind: 'allowed',
      requiredRoles: ['SEEKER', 'EMPLOYER', 'ADMIN'],
    });
    expect(resolveRouteAccess({ pathname: '/admin', status: 'authenticated', role: 'EMPLOYER' })).toEqual({
      kind: 'forbidden',
      requiredRoles: ['ADMIN'],
    });
  });

  it('selects visible sections and titles for public routes', () => {
    const home = visibleSectionsForPath(ROUTES.home);
    expect(Object.values(home).every(Boolean)).toBe(true);
    expect(visibleSectionsForPath('/jobs')).toMatchObject({ jobs: true, hero: false, talent: false });
    expect(visibleSectionsForPath('/talent')).toMatchObject({ talent: true, jobs: false });
    expect(visibleSectionsForPath('/pricing')).toMatchObject({ pricing: true, jobs: false });
    expect(visibleSectionsForPath('/how-it-works')).toMatchObject({ how: true, pricing: false });
    expect(visibleSectionsForPath('/about')).toMatchObject({ leadership: true, jobs: false });
    expect(visibleSectionsForPath('/ats')).toMatchObject({ ats: true, jobs: false });
    expect(visibleSectionsForPath('/portal')).toMatchObject({ jobs: false, ats: false });
    expect(routeTitle('/jobs')).toBe('Jobs');
    expect(routeTitle('/jobs/seed-job-draft')).toBe('Job details');
    expect(routeTitle('/portal')).toBe('My Portal');
    expect(routeTitle('/nope')).toBe('Page Not Found');
  });
});
