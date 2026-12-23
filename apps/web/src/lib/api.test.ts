import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiContractError, ApiError, ApiNetworkError, ClickworkerApi } from './api';
import { chatMessageDto, chatThreadDto, resumeDto } from '../test/fixtures';

/** HTTP-boundary tests for the schema-validated ClickworkerApi client. */
const BASE_URL = 'http://api.test/v1';

/** Builds a JSON Response for fetch mocks. */
function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const EMPTY_META = {
  sectors: [],
  cities: [],
  benefits: [],
  jobTypes: [],
  workTypes: [],
  stages: [],
  banks: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ClickworkerApi', () => {
  it('parses responses with the shared contract schema and builds query strings', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const list = { data: [], meta: { page: 2, limit: 10, total: 0, totalPages: 1 } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list));
    const api = new ClickworkerApi(BASE_URL);

    const result = await api.jobs.list({
      page: 2,
      limit: 10,
      category: 'Engineering & CAD',
      q: '',
    });

    expect(result).toEqual(list);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${BASE_URL}/jobs?page=2&limit=10&category=Engineering+%26+CAD`,
    );
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe('include');
  });

  it('throws ApiError with the server code, details and request id', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Email/phone or password is incorrect',
            details: { field: 'password' },
            requestId: 'req-123',
          },
        },
        401,
      ),
    );
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.auth.login('sokha@example.com', 'wrong')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'INVALID_CREDENTIALS',
      details: { field: 'password' },
      requestId: 'req-123',
    });
  });

  it('fails with ApiContractError when the response does not match the schema', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(jsonResponse({ jobs: 'not-a-list' }));
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.jobs.list()).rejects.toBeInstanceOf(ApiContractError);
  });

  it('returns undefined for 204 responses', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.auth.logout()).resolves.toBeUndefined();
  });

  it('refreshes once on 401 and retries with the new access token', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Access token expired' } }, 401),
      )
      .mockResolvedValueOnce(
        jsonResponse({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } }),
      );
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('old-token');
    const refresh = vi.fn(async () => 'new-token');
    api.setRefreshHandler(refresh);

    await api.jobs.list();

    expect(refresh).toHaveBeenCalledTimes(1);
    const firstHeaders = fetchMock.mock.calls[0]?.[1]?.headers;
    const retryHeaders = fetchMock.mock.calls[1]?.[1]?.headers;
    if (!(firstHeaders instanceof Headers) || !(retryHeaders instanceof Headers)) {
      throw new Error('expected Headers instances');
    }
    expect(firstHeaders.get('Authorization')).toBe('Bearer old-token');
    expect(retryHeaders.get('Authorization')).toBe('Bearer new-token');
  });

  it('shares one refresh request between concurrent 401 responses', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const unauthorized = () =>
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Access token expired' } }, 401);
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(jsonResponse(EMPTY_META))
      .mockResolvedValueOnce(jsonResponse(EMPTY_META));
    const api = new ClickworkerApi(BASE_URL);
    const refresh = vi.fn(async () => {
      await Promise.resolve();
      return 'new-token';
    });
    api.setRefreshHandler(refresh);

    const [first, second] = await Promise.all([api.meta(), api.meta()]);

    expect(first).toEqual(EMPTY_META);
    expect(second).toEqual(EMPTY_META);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('does not try to refresh when login itself returns 401', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong password' } }, 401),
    );
    const api = new ClickworkerApi(BASE_URL);
    const refresh = vi.fn(async () => 'never');
    api.setRefreshHandler(refresh);

    await expect(api.auth.login('sokha@example.com', 'wrong')).rejects.toBeInstanceOf(ApiError);

    expect(refresh).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('wraps network failures in ApiNetworkError', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.meta()).rejects.toBeInstanceOf(ApiNetworkError);
  });

  it('sends Idempotency-Key on critical writes such as free unlocks', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const purchase = {
      id: 'purchase-1',
      resumeId: 'resume-1',
      resumeHeadline: 'Civil Engineer',
      employerId: 'employer-1',
      companyName: 'VET Por Construction',
      amount: 0,
      listPrice: 4.5,
      ownerShare: 0,
      platformShare: 0,
      status: 'FREE',
      free: true,
      paymentId: null,
      paymentStatus: null,
      paymentExpiresAt: null,
      paymentRef: null,
      txnId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      paidAt: '2026-01-01T00:00:00.000Z',
      refundedAt: null,
    };
    fetchMock.mockResolvedValueOnce(jsonResponse({ purchase, freeUnlocksLeft: 4 }, 201));
    const api = new ClickworkerApi(BASE_URL);

    await api.purchases.free('resume-1', 'idem-key-1');

    const init = fetchMock.mock.calls[0]?.[1];
    if (!(init?.headers instanceof Headers)) throw new Error('expected Headers instance');
    expect(init.headers.get('Idempotency-Key')).toBe('idem-key-1');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(BASE_URL + '/purchases/free');
  });

  it('lists companies with filters and fetches a company by encoded slug', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const company = {
      id: 'emp-1',
      name: 'Angkor Tech Solutions',
      slug: 'angkor-tech',
      logoUrl: null,
      sector: 'Information Technology & Software',
      size: '11-50 Employees',
      address: 'Phnom Penh',
      website: 'https://angkor-tech.example',
      description: 'Product engineering team',
      contactName: 'Dara Sok',
      contactTitle: 'HR Lead',
      openJobs: 2,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const list = { data: [company], meta: { page: 1, limit: 5, total: 1, totalPages: 1 } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list)).mockResolvedValueOnce(jsonResponse({ company }));
    const api = new ClickworkerApi(BASE_URL);

    const listed = await api.companies.list({ q: 'Angkor Tech', page: 1, limit: 5 });
    const found = await api.companies.get(company.slug);

    expect(listed).toEqual(list);
    expect(found).toEqual({ company });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/companies?q=Angkor+Tech&page=1&limit=5`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/companies/angkor-tech`);
  });

  it('closes/removes an employer job with DELETE and accepts a 204 response', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.jobs.remove('job-42')).resolves.toBeUndefined();

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/jobs/job-42`);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('DELETE');
  });

  it('lists public resumes for the featured talents carousel with paging params', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const resume = resumeDto();
    const list = { data: [resume], meta: { page: 1, limit: 9, total: 1, totalPages: 1 } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list));
    const api = new ClickworkerApi(BASE_URL);

    const result = await api.resumes.list({ limit: 9, page: 1 });

    expect(result).toEqual(list);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/resumes?limit=9&page=1`);
  });

  it('searches chat threads with GET /chat/threads?q= and parses the page', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const thread = chatThreadDto();
    const list = { data: [thread], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list));
    const api = new ClickworkerApi(BASE_URL);

    const result = await api.chat.threads({ q: 'marketing', limit: 10, page: 1 });

    expect(result).toEqual(list);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/chat/threads?q=marketing&limit=10&page=1`);
  });

  it('loads chat messages and posts a reply through the chat endpoints', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const message = chatMessageDto();
    const thread = chatThreadDto();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          data: [message],
          meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
          thread: {
            id: thread.id,
            resumeHeadline: thread.resumeHeadline,
            companyName: thread.companyName,
            contactName: thread.contactName,
            seekerId: thread.seekerId,
            employerId: thread.employerId,
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ message }, 201))
      .mockResolvedValueOnce(jsonResponse({ thread }));
    const api = new ClickworkerApi(BASE_URL);

    const page = await api.chat.messages('thread-1', { limit: 100, page: 1 });
    const sent = await api.chat.send('thread-1', { text: message.text });
    const read = await api.chat.read('thread-1');

    expect(page.data[0]?.id).toBe('msg-1');
    expect(sent.message.id).toBe('msg-1');
    expect(read.thread.id).toBe('thread-1');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/chat/threads/thread-1/messages?limit=100&page=1`);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${BASE_URL}/chat/threads/thread-1/read`);
  });

  it('uploads multipart form data with the bearer token and no JSON content type', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const uploaded = {
      id: 'file-1',
      name: 'logo.png',
      mimeType: 'image/png',
      size: 5,
      visibility: 'PUBLIC',
      kind: 'IMAGE',
      url: 'http://api.test/v1/files/file-1',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse({ file: uploaded }, 201));
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('upload-token');
    const file = new File(['hello'], 'logo.png', { type: 'image/png' });

    const result = await api.upload(file, { kind: 'IMAGE', visibility: 'PUBLIC' });

    expect(result).toEqual(uploaded);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/uploads?kind=IMAGE&visibility=PUBLIC`);
    const init = fetchMock.mock.calls[0]?.[1];
    if (!(init?.headers instanceof Headers)) throw new Error('expected Headers instance');
    expect(init.headers.get('Authorization')).toBe('Bearer upload-token');
    expect(init.headers.get('Content-Type')).toBeNull();
    expect(init.body).toBeInstanceOf(FormData);
  });

  it('downloads private file blobs with the bearer token and surfaces lock errors', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const blob = new Blob(['cv-bytes'], { type: 'application/pdf' });
    fetchMock.mockResolvedValueOnce(new Response(blob, { status: 200 }));
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { error: { code: 'FILE_LOCKED', message: 'Unlock this resume to download its files' } },
        403,
      ),
    );
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('file-token');

    const downloaded = await api.files.content('file-1');

    expect(downloaded).toBeInstanceOf(Blob);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/files/file-1`);
    const init = fetchMock.mock.calls[0]?.[1];
    if (!(init?.headers instanceof Headers)) throw new Error('expected Headers instance');
    expect(init.headers.get('Authorization')).toBe('Bearer file-token');

    await expect(api.files.content('file-2')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'FILE_LOCKED',
    });
  });

  it('lists, creates, updates and removes employer selections', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const selection = {
      id: 'sel-1',
      resumeId: 'resume-1',
      employerId: 'employer-1',
      status: 'SELECTED',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ selections: [selection] }))
      .mockResolvedValueOnce(jsonResponse({ selection }, 201))
      .mockResolvedValueOnce(jsonResponse({ selection: { ...selection, status: 'HIRED' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = new ClickworkerApi(BASE_URL);

    const listed = await api.selections.list();
    const created = await api.selections.create('resume-1');
    const hired = await api.selections.update('sel-1', { status: 'HIRED' });
    await expect(api.selections.remove('sel-1')).resolves.toBeUndefined();

    expect(listed).toEqual({ selections: [selection] });
    expect(created).toEqual({ selection });
    expect(hired.selection.status).toBe('HIRED');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/selections`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/selections`);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe(JSON.stringify({ resumeId: 'resume-1' }));
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${BASE_URL}/selections/sel-1`);
    expect(fetchMock.mock.calls[2]?.[1]?.method).toBe('PATCH');
    expect(fetchMock.mock.calls[2]?.[1]?.body).toBe(JSON.stringify({ status: 'HIRED' }));
    expect(fetchMock.mock.calls[3]?.[0]).toBe(`${BASE_URL}/selections/sel-1`);
    expect(fetchMock.mock.calls[3]?.[1]?.method).toBe('DELETE');
  });

  it('parses payment status/expiry on KHQR, confirm and purchase reads', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const purchase = {
      id: 'purchase-1',
      resumeId: 'resume-1',
      resumeHeadline: 'Civil Engineer',
      employerId: 'employer-1',
      companyName: 'VET Por Construction',
      amount: 4.5,
      listPrice: 4.5,
      ownerShare: 3.15,
      platformShare: 1.35,
      status: 'PENDING',
      free: false,
      paymentId: 'payment-1',
      paymentStatus: 'PENDING',
      paymentExpiresAt: '2026-01-02T00:00:00.000Z',
      paymentRef: 'CW-REF-1',
      txnId: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      paidAt: null,
      refundedAt: null,
    };
    const instructions = {
      reference: 'CW-REF-1',
      paymentId: 'payment-1',
      status: 'PENDING',
      expiresAt: '2026-01-02T00:00:00.000Z',
      amount: 4.5,
      currency: 'USD',
      checkoutUrl: null,
      khqrImageUrl: null,
      instructions: ['Scan the KHQR and confirm with the transaction ID.'],
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ purchase, payment: instructions, message: 'Scan to pay' }, 201))
      .mockResolvedValueOnce(jsonResponse({ purchase }))
      .mockResolvedValueOnce(
        jsonResponse({
          purchase: { ...purchase, status: 'PAID', paymentStatus: 'PAID', txnId: 'TXN-1234' },
        }),
      );
    const api = new ClickworkerApi(BASE_URL);

    const khqr = await api.purchases.khqr('resume-1', 'idem-1');
    const reopened = await api.purchases.get('purchase-1');
    const confirmed = await api.purchases.confirm('purchase-1', 'TXN-1234');

    expect(khqr.payment.paymentId).toBe('payment-1');
    expect(khqr.payment.status).toBe('PENDING');
    expect(khqr.payment.expiresAt).toBe('2026-01-02T00:00:00.000Z');
    expect(khqr.purchase.paymentId).toBe('payment-1');
    expect(khqr.purchase.paymentStatus).toBe('PENDING');
    expect(reopened.purchase.paymentExpiresAt).toBe('2026-01-02T00:00:00.000Z');
    expect(confirmed.purchase.paymentStatus).toBe('PAID');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/purchases/khqr`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/purchases/purchase-1`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${BASE_URL}/purchases/purchase-1/confirm`);
    expect(fetchMock.mock.calls[2]?.[1]?.body).toBe(JSON.stringify({ txnId: 'TXN-1234' }));
  });

  it('surfaces PAYMENT_EXPIRED and SELECTION_UNLOCK_REQUIRED error codes', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'PAYMENT_EXPIRED', message: 'This payment has expired' } }, 409),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          { error: { code: 'SELECTION_UNLOCK_REQUIRED', message: 'Unlock this resume first' } },
          403,
        ),
      );
    const api = new ClickworkerApi(BASE_URL);

    await expect(api.purchases.confirm('purchase-1', 'TXN-1234')).rejects.toMatchObject({
      status: 409,
      code: 'PAYMENT_EXPIRED',
    });
    await expect(api.selections.create('resume-1')).rejects.toMatchObject({
      status: 403,
      code: 'SELECTION_UNLOCK_REQUIRED',
    });
  });

  it('changes a password via POST /auth/change-password', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('token');

    await expect(api.auth.changePassword({ currentPassword: 'old', newPassword: 'new' })).resolves.toBeUndefined();

    const init = fetchMock.mock.calls[0]?.[1];
    if (!(init?.headers instanceof Headers)) throw new Error('expected Headers instance');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/auth/change-password`);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ currentPassword: 'old', newPassword: 'new' }));
  });

  it('gets a public user profile via GET /users/:id/public', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const user = { id: 'u-1', role: 'EMPLOYER', companyName: 'Acme', companySlug: 'acme' };
    fetchMock.mockResolvedValueOnce(jsonResponse({ user }));
    const api = new ClickworkerApi(BASE_URL);

    const result = await api.users.getPublic('u-1');

    expect(result).toEqual({ user });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/users/u-1/public`);
  });

  it('lists employer bookmarks and reads a bookmark status', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const list = { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } };
    const status = { bookmarked: true, unlocked: true, quote: { total: 4.5, priceCents: 450, breakdown: [], freeUnlocksLeft: 4, hasPurchased: false, pendingPayment: false } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list)).mockResolvedValueOnce(jsonResponse(status));
    const api = new ClickworkerApi(BASE_URL);

    const listed = await api.bookmarks.list({ q: 'x', page: 1, limit: 10 });
    const stat = await api.bookmarks.status('resume-1');

    expect(listed).toEqual(list);
    expect(stat).toEqual(status);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/bookmarks?q=x&page=1&limit=10`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/resumes/resume-1/bookmark`);
  });

  it('lists employer uploads and deletes an upload', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const list = { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } };
    fetchMock.mockResolvedValueOnce(jsonResponse(list)).mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('token');

    const listed = await api.uploads.listMine({ kind: 'CV', page: 1, limit: 10 });
    await expect(api.uploads.delete('file-1')).resolves.toBeUndefined();

    expect(listed).toEqual(list);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/uploads/mine?kind=CV&page=1&limit=10`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/uploads/file-1`);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('DELETE');
  });

  it('calls admin endpoints', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const stats = {
      users: { total: 1, seekers: 1, employers: 0, suspended: 0, admins: 0 },
      jobs: { total: 2, live: 1, expired: 0, drafts: 1 },
      resumes: { published: 3, pendingApproval: 0, rejected: 0 },
      applications: { total: 0, hired: 0 },
      revenue: { gross: 0, ownerShare: 0, platformShare: 0, paidPurchases: 0 },
      payouts: { pendingCount: 0, pendingAmount: 0, paidAmount: 0 },
      purchases: { pendingVerification: 0 },
      stages: [],
      generatedAt: '2026-01-01T00:00:00.000Z',
    };
    const user = {
      id: 'u-1',
      role: 'EMPLOYER',
      status: 'ACTIVE',
      email: null,
      phone: null,
      name: null,
      photoUrl: null,
      telegram: null,
      linkedin: null,
      location: null,
      headline: null,
      preferredWorkType: null,
      skills: [],
      languages: [],
      yearsExperience: null,
      companyName: 'Acme',
      companySlug: 'acme',
      companyLogoUrl: null,
      contactName: null,
      contactTitle: null,
      companySector: null,
      companySize: null,
      companyAddress: null,
      companyWebsite: null,
      companyDescription: null,
      freeResumeUnlocks: 0,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      counts: { jobs: 0, resumes: 0, applications: 0 },
    };
    const purchase = {
      id: 'p-1', resumeId: 'r-1', resumeHeadline: 'Test Resume', employerId: 'e-1',
      companyName: 'Acme', amount: 4.5, listPrice: 4.5, ownerShare: 3.15, platformShare: 1.35,
      status: 'PAID', free: false, paymentId: 'payment-1', paymentStatus: 'PAID',
      paymentExpiresAt: null, paymentRef: null, txnId: 'TXN-1',
      createdAt: '2026-01-01T00:00:00.000Z', paidAt: '2026-01-01T00:00:00.000Z', refundedAt: null,
    };
    const job = {
      id: 'j-1', employerId: 'e-1', title: 'Job', khmerTitle: null, companyName: 'Acme',
      companyLogoUrl: null, coverUrl: null, category: 'Engineering & CAD', type: 'FULL_TIME',
      status: 'PUBLISHED', salary: { min: 500, max: 800, currency: 'USD', period: 'MONTH', negotiable: false, text: '$500 – $800' },
      location: 'Phnom Penh', posts: 1, schedule: 'Mon-Fri', description: 'desc', requirements: [], benefits: [],
      views: 0, publishedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const resume = {
      id: 'r-1', ownerId: 'u-1', applicantName: 'Test', photoUrl: null, headline: 'Test Resume',
      khmerHeadline: null, category: 'Engineering & CAD', workType: 'FULL_TIME',
      salary: { min: 500, max: 800, currency: 'USD', period: 'MONTH', negotiable: false, text: '$500 – $800' },
      location: 'Phnom Penh', provinces: ['Phnom Penh'], coverUrl: null, yearsExperience: 2,
      skills: [], languages: [], summary: 'desc', background: null, highlights: [], tools: null,
      availability: 'Available immediately', status: 'AVAILABLE', published: true, approval: 'APPROVED',
      reviewNote: null, experience: [], education: [], certifications: [], references: [],
      attachmentCount: 0, contactLocked: false, price: 0,
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse(stats))
      .mockResolvedValueOnce(jsonResponse({ data: [user], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } }))
      .mockResolvedValueOnce(jsonResponse({ user }))
      .mockResolvedValueOnce(jsonResponse({ user }))
      .mockResolvedValueOnce(jsonResponse({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }))
      .mockResolvedValueOnce(jsonResponse({ job }))
      .mockResolvedValueOnce(jsonResponse({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }))
      .mockResolvedValueOnce(jsonResponse({ resume }))
      .mockResolvedValueOnce(jsonResponse({ resume }))
      .mockResolvedValueOnce(jsonResponse({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }))
      .mockResolvedValueOnce(jsonResponse({ purchase }))
      .mockResolvedValueOnce(jsonResponse({ purchase }))
      .mockResolvedValueOnce(jsonResponse({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }))
    const api = new ClickworkerApi(BASE_URL);
    api.setAccessToken('admin-token');

    const s = await api.admin.stats();
    const users = await api.admin.listUsers({ page: 1, limit: 10 });
    await api.admin.updateUser('u-1', { status: 'ACTIVE', role: 'EMPLOYER' });
    const updated = await api.admin.updateUser('u-1', { status: 'ACTIVE', role: 'EMPLOYER' });
    const jobs = await api.admin.listJobs({ page: 1, limit: 10 });
    await api.admin.updateJob('j-1', { status: 'PUBLISHED' });
    const resumes = await api.admin.listResumes({ page: 1, limit: 10 });
    const approved = await api.admin.approveResume('r-1', 'looks good');
    const rejected = await api.admin.rejectResume('r-2', 'needs work');
    const purchases = await api.admin.listPurchases({ page: 1, limit: 10 });
    const verified = await api.admin.verifyPurchase('p-1', 'TXN-1');
    const refunded = await api.admin.refundPurchase('p-2', 'duplicate');
    const audits = await api.admin.listAuditLogs({ page: 1, limit: 10 });

    expect(s).toEqual(stats);
    expect(users).toEqual({ data: [user], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    expect(updated).toEqual({ user: expect.objectContaining({ id: 'u-1' }) });
    expect(jobs).toEqual({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    expect(resumes).toEqual({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    expect(approved).toEqual({ resume });
    expect(rejected).toEqual({ resume });
    expect(purchases).toEqual({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    expect(verified).toEqual({ purchase });
    expect(refunded).toEqual({ purchase });
    expect(audits).toEqual({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${BASE_URL}/admin/stats`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${BASE_URL}/admin/users?page=1&limit=10`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${BASE_URL}/admin/users/u-1`);
    expect(fetchMock.mock.calls[2]?.[1]?.method).toBe('PATCH');
    expect(fetchMock.mock.calls[2]?.[1]?.body).toBe(JSON.stringify({ status: 'ACTIVE', role: 'EMPLOYER' }));
    expect(fetchMock.mock.calls[4]?.[0]).toBe(`${BASE_URL}/admin/jobs?page=1&limit=10`);
    expect(fetchMock.mock.calls[5]?.[0]).toBe(`${BASE_URL}/admin/jobs/j-1`);
    expect(fetchMock.mock.calls[5]?.[1]?.method).toBe('PATCH');
    expect(fetchMock.mock.calls[5]?.[1]?.body).toBe(JSON.stringify({ status: 'PUBLISHED' }));
    expect(fetchMock.mock.calls[6]?.[0]).toBe(`${BASE_URL}/admin/resumes?page=1&limit=10`);
    expect(fetchMock.mock.calls[7]?.[0]).toBe(`${BASE_URL}/admin/resumes/r-1/approve`);
    expect(fetchMock.mock.calls[7]?.[1]?.body).toBe(JSON.stringify({ note: 'looks good' }));
    expect(fetchMock.mock.calls[8]?.[0]).toBe(`${BASE_URL}/admin/resumes/r-2/reject`);
    expect(fetchMock.mock.calls[8]?.[1]?.body).toBe(JSON.stringify({ note: 'needs work' }));
    expect(fetchMock.mock.calls[9]?.[0]).toBe(`${BASE_URL}/admin/purchases?page=1&limit=10`);
    expect(fetchMock.mock.calls[10]?.[0]).toBe(`${BASE_URL}/admin/purchases/p-1/verify`);
    expect(fetchMock.mock.calls[10]?.[1]?.body).toBe(JSON.stringify({ txnId: 'TXN-1' }));
    expect(fetchMock.mock.calls[11]?.[0]).toBe(`${BASE_URL}/admin/purchases/p-2/refund`);
    expect(fetchMock.mock.calls[11]?.[1]?.body).toBe(JSON.stringify({ reason: 'duplicate' }));
    expect(fetchMock.mock.calls[12]?.[0]).toBe(`${BASE_URL}/admin/audit-logs?page=1&limit=10`);
  });
});
