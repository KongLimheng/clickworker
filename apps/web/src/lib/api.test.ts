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
});
