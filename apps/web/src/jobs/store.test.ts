import type { JobDto } from '@repo/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { session } from '../auth/session';
import { apiUser, authResponse } from '../test/fixtures';
import { getJobsState, setLimit, setSearchQuery, startJobs, toggleSavedFilter } from './store';

/** Builds a complete JobDto fixture for saved-job regression tests. */
function savedJob(index: number): JobDto {
  const iso = '2026-01-01T00:00:00.000Z';
  const title = index === 7 ? 'Seventh Saved Role' : `Saved Role ${index}`;
  return {
    id: `saved-job-${index}`,
    employerId: `employer-${index}`,
    title,
    khmerTitle: null,
    companyName: `Company ${index}`,
    companyLogoUrl: null,
    coverUrl: null,
    category: 'Engineering & CAD',
    type: 'FULL_TIME',
    status: 'PUBLISHED',
    salary: {
      min: 500,
      max: 800,
      currency: 'USD',
      period: 'MONTH',
      negotiable: false,
      text: '$500 – $800',
    },
    location: 'Phnom Penh',
    posts: 1,
    schedule: null,
    description: `Description for ${title}`,
    requirements: [],
    benefits: [],
    views: index,
    publishedAt: iso,
    expiresAt: '2027-01-01T00:00:00.000Z',
    createdAt: iso,
    updatedAt: iso,
    savedByMe: true,
  };
}

/** Builds a JSON Response for the mocked HTTP boundary. */
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('saved-only job view', () => {
  it('loads all saved jobs, shows 6 by default, finds the 7th by search and keeps the full total', async () => {
    const saved = Array.from({ length: 7 }, (_, index) => savedJob(index + 1));
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
      );
      if (url.pathname.endsWith('/auth/login')) return jsonResponse(authResponse(apiUser()));
      if (url.pathname.endsWith('/jobs/saved')) {
        const page = Number(url.searchParams.get('page') ?? '1');
        const limit = Number(url.searchParams.get('limit') ?? '20');
        const start = (page - 1) * limit;
        return jsonResponse({
          data: saved.slice(start, start + limit),
          meta: { page, limit, total: saved.length, totalPages: Math.ceil(saved.length / limit) },
        });
      }
      if (url.pathname.endsWith('/applications/mine')) {
        return jsonResponse({ data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 1 } });
      }
      if (url.pathname.endsWith('/jobs')) {
        return jsonResponse({ data: [], meta: { page: 1, limit: 6, total: 0, totalPages: 1 } });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: `unmocked ${url.pathname}` } }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    await session.login('sokha@example.com', 'demo123');
    startJobs();
    toggleSavedFilter();

    await vi.waitFor(
      () => {
        const state = getJobsState();
        expect(state.savedOnly).toBe(true);
        expect(state.status).toBe('ready');
        expect(state.jobs).toHaveLength(6);
      },
      { timeout: 3000 },
    );
    expect(getJobsState().total).toBe(7);
    expect(getJobsState().jobs.map((job) => job.id)).toEqual(saved.slice(0, 6).map((job) => job.id));
    const savedCall = fetchMock.mock.calls.find((call) => String(call[0]).includes('/jobs/saved'));
    expect(String(savedCall?.[0])).toContain('limit=100');
    expect(String(savedCall?.[0])).toContain('page=1');

    setSearchQuery('Seventh');
    await vi.waitFor(
      () => {
        const state = getJobsState();
        expect(state.status).toBe('ready');
        expect(state.filters.q).toBe('Seventh');
        expect(state.jobs.map((job) => job.id)).toEqual([saved[6]?.id]);
      },
      { timeout: 3000 },
    );
    expect(getJobsState().total).toBe(1);

    setSearchQuery('');
    await vi.waitFor(
      () => {
        const state = getJobsState();
        expect(state.status).toBe('ready');
        expect(state.jobs).toHaveLength(6);
        expect(state.total).toBe(7);
      },
      { timeout: 3000 },
    );

    setLimit('ALL');
    await vi.waitFor(
      () => {
        const state = getJobsState();
        expect(state.status).toBe('ready');
        expect(state.limit).toBe('ALL');
        expect(state.jobs).toHaveLength(7);
      },
      { timeout: 3000 },
    );
    expect(getJobsState().total).toBe(7);
  });
});
