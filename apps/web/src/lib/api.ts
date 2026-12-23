/**
 * Typed client for the Clickworker /v1 API. Every response is validated with
 * the shared @repo/contracts schema and every 401 can trigger one refresh.
 */
import {
  ApplicationListSchema,
  ApplicationResponseSchema,
  type ApplicationStageRequestSchema,
  type ApplyRequestSchema,
  AtsCandidateListSchema,
  type AtsCandidateListQuerySchema,
  AtsCandidateResponseSchema,
  AuthResponseSchema,
  type ChangePasswordRequestSchema,
  ChatMessageListSchema,
  ChatMessageResponseSchema,
  ChatThreadListSchema,
  type ChatThreadListQuerySchema,
  ChatThreadResponseSchema,
  ChatUnreadSchema,
  CompanyListSchema,
  CompanyResponseSchema,
  type CompanyListQuerySchema,
  type CreateAtsCandidateRequestSchema,
  type CreateChatThreadRequestSchema,
  type CreateJobRequestSchema,
  type CreateResumeRequestSchema,
  EarningsResponseSchema,
  type EmployerProfileUpdateSchema,
  ErrorResponseSchema,
  FreePurchaseResponseSchema,
  type JobApplicationsQuerySchema,
  JobApplicationsResponseSchema,
  type JobListQuerySchema,
  JobListSchema,
  type LinkFileRequestSchema,
  JobResponseSchema,
  KhqrPurchaseResponseSchema,
  MetaSchema,
  type MyApplicationsQuerySchema,
  type MyJobsQuerySchema,
  type MyResumesQuerySchema,
  type PaginationQuerySchema,
  type PayoutListQuerySchema,
  PayoutListSchema,
  PayoutRequestResponseSchema,
  type PurchaseListQuerySchema,
  PurchaseListSchema,
  PurchaseResponseSchema,
  PublicUserResponseSchema,
  type RegisterRequestSchema,
  type RequestPayoutRequestSchema,
  type ResumeListQuerySchema,
  ResumeListSchema,
  ResumeQuoteResponseSchema,
  ResumeResponseSchema,
  ResumeWithCompletenessSchema,
  type SeekerProfileUpdateSchema,
  BookmarkListSchema,
  type BookmarkListQuerySchema,
  BookmarkStatusSchema,
  SelectionListSchema,
  SelectionResponseSchema,
  type SendChatMessageRequestSchema,
  type UpdateAtsCandidateRequestSchema,
  type UpdateJobRequestSchema,
  type UpdateResumeRequestSchema,
  type UpdateSelectionRequestSchema,
  type UploadListQuerySchema,
  type UploadQuerySchema,
  UploadListSchema,
  UploadResponseSchema,
  UserResponseSchema,
  type ApiErrorBody,
  AdminStatsSchema,
  type AdminUserListQuerySchema,
  AdminUserListSchema,
  type AdminUpdateUserRequestSchema,
  type AdminJobListQuerySchema,
  AdminJobListSchema,
  type AdminUpdateJobRequestSchema,
  type AdminResumeListQuerySchema,
  type AdminPurchaseListQuerySchema,
  type AdminAuditListQuerySchema,
  AuditLogListSchema,
  type ApiUser,
  type AuthResponse,
  type UploadDto,
} from '@repo/contracts';
import { z } from 'zod';

import { webEnv } from './env';

/** A 401 from these endpoints means "bad credentials", not "refresh and retry". */
const NO_REFRESH_PATHS = new Set(['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']);

/** HTTP failure carrying the standard API error envelope fields. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.error.message ?? `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.error.code ?? 'REQUEST_FAILED';
    this.details = body?.error.details;
    this.requestId = body?.error.requestId;
  }
}

/** The server answered, but not with the shape the shared contracts promise. */
/** Raised when an API response does not match its shared contract schema. */
export class ApiContractError extends Error {
  constructor(
    readonly path: string,
    readonly zodError: z.ZodError,
  ) {
    super(`Unexpected response from ${path}`);
    this.name = 'ApiContractError';
  }
}

/** The browser could not reach the API at all (offline, DNS, CORS, server down). */
/** Raised when fetch fails before an HTTP response is received. */
export class ApiNetworkError extends Error {
  constructor(cause: unknown) {
    super('Could not reach the Clickworker API', { cause });
    this.name = 'ApiNetworkError';
  }
}

export type JobFilters = Partial<z.output<typeof JobListQuerySchema>>;
export type ResumeFilters = Partial<z.output<typeof ResumeListQuerySchema>>;
export type RegisterInput = z.input<typeof RegisterRequestSchema>;
export type ProfileUpdateInput =
  z.input<typeof SeekerProfileUpdateSchema> | z.input<typeof EmployerProfileUpdateSchema>;
export type UploadOptions = Pick<z.input<typeof UploadQuerySchema>, 'kind' | 'visibility' | 'resumeId'>;

function queryString(params?: object): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

/** Turns an unknown JSON body into the standard error envelope when possible. */
function toApiErrorBody(body: unknown): ApiErrorBody | null {
  const parsed = ErrorResponseSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

/**
 * Typed, schema-validated client for the Clickworker API. Every response is
 * parsed with the matching @repo/contracts schema, so a backend change fails
 * here instead of leaking an unexpected shape into a screen.
 *
 * Access tokens live in memory only. When a request returns 401, the client
 * asks the registered refresh handler for a new token once and retries.
 */
export class ClickworkerApi {
  readonly baseUrl: string;
  private accessToken: string | null = null;
  private refreshHandler: (() => Promise<string | null>) | null = null;
  private refreshInFlight: Promise<string | null> | null = null;

  constructor(baseUrl: string = webEnv.apiUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  setRefreshHandler(handler: (() => Promise<string | null>) | null): void {
    this.refreshHandler = handler;
  }

  /** Runs at most one refresh at a time; concurrent 401s share the same promise. */
  private refreshAccessToken(): Promise<string | null> {
    const handler = this.refreshHandler;
    if (!handler) return Promise.resolve(null);
    this.refreshInFlight ??= handler().finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  private async send(path: string, init: RequestInit, allowRefresh = true): Promise<Response> {
    const headers = new Headers(init.headers);
    // FormData must keep the browser-generated multipart boundary.
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        credentials: 'include',
      });
    } catch (error) {
      throw new ApiNetworkError(error);
    }

    const route = path.split('?')[0] ?? path;
    if (response.status === 401 && allowRefresh && this.refreshHandler && !NO_REFRESH_PATHS.has(route)) {
      const token = await this.refreshAccessToken();
      if (token) {
        this.accessToken = token;
        return this.send(path, init, false);
      }
    }

    return response;
  }

  private async request<T>(schema: z.ZodType<T>, path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.send(path, init);

    if (response.status === 204) {
      const empty = schema.safeParse(undefined);
      if (!empty.success) throw new ApiContractError(path, empty.error);
      return empty.data;
    }

    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, toApiErrorBody(body));

    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new ApiContractError(path, parsed.error);
    return parsed.data;
  }

  get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    return this.request(schema, path);
  }

  post<T>(
    path: string,
    schema: z.ZodType<T>,
    payload?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    return this.request(schema, path, {
      method: 'POST',
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      ...(headers ? { headers } : {}),
    });
  }

  /**
   * Fetches a protected file body with the current access token (with one
   * refresh retry on 401) so private CVs and receipts work without public URLs.
   */
  async downloadBlob(path: string): Promise<Blob> {
    const response = await this.send(path, { method: 'GET' });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      throw new ApiError(response.status, toApiErrorBody(body));
    }
    return response.blob();
  }

  patch<T>(path: string, schema: z.ZodType<T>, payload: unknown): Promise<T> {
    return this.request(schema, path, { method: 'PATCH', body: JSON.stringify(payload) });
  }

  delete<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    return this.request(schema, path, { method: 'DELETE' });
  }

  /**
   * Uploads one file as multipart/form-data and returns the stored file DTO.
   * The access token is attached by send(); the browser sets Content-Type.
   */
  async upload(file: File, options: UploadOptions = {}): Promise<UploadDto> {
    const form = new FormData();
    form.append('file', file);
    const response = await this.send(`/uploads${queryString(options)}`, {
      method: 'POST',
      body: form,
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, toApiErrorBody(body));
    const parsed = UploadResponseSchema.safeParse(body);
    if (!parsed.success) throw new ApiContractError('/uploads', parsed.error);
    return parsed.data.file;
  }

  readonly auth = {
    register: (payload: RegisterInput): Promise<AuthResponse> =>
      this.post('/auth/register', AuthResponseSchema, payload),
    login: (identifier: string, password: string): Promise<AuthResponse> =>
      this.post('/auth/login', AuthResponseSchema, { identifier, password }),
    refresh: (): Promise<AuthResponse> => this.post('/auth/refresh', AuthResponseSchema),
    logout: (): Promise<void> => this.post('/auth/logout', z.void()),
    me: (): Promise<{ user: ApiUser }> => this.get('/auth/me', UserResponseSchema),
    changePassword: (payload: z.input<typeof ChangePasswordRequestSchema>) =>
      this.post('/auth/change-password', z.void(), payload),
  };

  readonly users = {
    me: (): Promise<{ user: ApiUser }> => this.get('/users/me', UserResponseSchema),
    updateMe: (payload: ProfileUpdateInput): Promise<{ user: ApiUser }> =>
      this.patch('/users/me', UserResponseSchema, payload),
    getPublic: (id: string) =>
      this.get(`/users/${encodeURIComponent(id)}/public`, PublicUserResponseSchema),
  };

  readonly meta = (): Promise<z.output<typeof MetaSchema>> => this.get('/meta', MetaSchema);

  readonly jobs = {
    list: (filters?: JobFilters) => this.get(`/jobs${queryString(filters)}`, JobListSchema),
    get: (id: string) => this.get(`/jobs/${id}`, JobResponseSchema),
    mine: (filters?: Partial<z.output<typeof MyJobsQuerySchema>>) =>
      this.get(`/jobs/mine${queryString(filters)}`, JobListSchema),
    create: (payload: z.input<typeof CreateJobRequestSchema>) =>
      this.post('/jobs', JobResponseSchema, payload),
    update: (id: string, payload: z.input<typeof UpdateJobRequestSchema>) =>
      this.patch(`/jobs/${id}`, JobResponseSchema, payload),
    publish: (id: string) => this.post(`/jobs/${id}/publish`, JobResponseSchema),
    unpublish: (id: string) => this.post(`/jobs/${id}/unpublish`, JobResponseSchema),
    renew: (id: string) => this.post(`/jobs/${id}/renew`, JobResponseSchema),
    remove: (id: string) => this.delete(`/jobs/${id}`, z.void()),
    save: (id: string) => this.post(`/jobs/${id}/save`, z.void()),
    unsave: (id: string) => this.delete(`/jobs/${id}/save`, z.void()),
    saved: (filters?: Partial<z.output<typeof PaginationQuerySchema>>) =>
      this.get(`/jobs/saved${queryString(filters)}`, JobListSchema),
    apply: (id: string, payload: z.input<typeof ApplyRequestSchema>) =>
      this.post(`/jobs/${id}/apply`, ApplicationResponseSchema, payload),
    applications: (id: string, filters?: Partial<z.output<typeof JobApplicationsQuerySchema>>) =>
      this.get(`/jobs/${id}/applications${queryString(filters)}`, JobApplicationsResponseSchema),
  };

  readonly companies = {
    list: (filters?: Partial<z.output<typeof CompanyListQuerySchema>>) =>
      this.get(`/companies${queryString(filters)}`, CompanyListSchema),
    get: (slug: string) => this.get(`/companies/${encodeURIComponent(slug)}`, CompanyResponseSchema),
  };

  readonly bookmarks = {
    list: (filters?: Partial<z.output<typeof BookmarkListQuerySchema>>) =>
      this.get(`/bookmarks${queryString(filters)}`, BookmarkListSchema),
    status: (id: string) =>
      this.get(`/resumes/${encodeURIComponent(id)}/bookmark`, BookmarkStatusSchema),
  };

  readonly uploads = {
    listMine: (filters?: Partial<z.output<typeof UploadListQuerySchema>>) =>
      this.get(`/uploads/mine${queryString(filters)}`, UploadListSchema),
    delete: (id: string) =>
      this.delete(`/uploads/${encodeURIComponent(id)}`, z.void()),
  };

  readonly resumes = {
    list: (filters?: ResumeFilters) => this.get(`/resumes${queryString(filters)}`, ResumeListSchema),
    get: (id: string) => this.get(`/resumes/${id}`, ResumeResponseSchema),
    mine: (filters?: Partial<z.output<typeof MyResumesQuerySchema>>) =>
      this.get(`/resumes/mine${queryString(filters)}`, ResumeListSchema),
    create: (payload: z.input<typeof CreateResumeRequestSchema>) =>
      this.post('/resumes', ResumeWithCompletenessSchema, payload),
    update: (id: string, payload: z.input<typeof UpdateResumeRequestSchema>) =>
      this.patch(`/resumes/${id}`, ResumeResponseSchema, payload),
    submit: (id: string) => this.post(`/resumes/${id}/submit`, ResumeWithCompletenessSchema),
    remove: (id: string) => this.delete(`/resumes/${id}`, z.void()),
    quote: (id: string) => this.get(`/resumes/${id}/quote`, ResumeQuoteResponseSchema),
    bookmark: (id: string) => this.post(`/resumes/${id}/bookmark`, z.void()),
    unbookmark: (id: string) => this.delete(`/resumes/${id}/bookmark`, z.void()),
    linkFile: (id: string, payload: z.input<typeof LinkFileRequestSchema>) =>
      this.post(`/resumes/${id}/files`, UploadResponseSchema, payload),
    unlinkFile: (id: string, fileId: string) =>
      this.delete(`/resumes/${id}/files/${encodeURIComponent(fileId)}`, z.void()),
  };

  readonly applications = {
    mine: (filters?: Partial<z.output<typeof MyApplicationsQuerySchema>>) =>
      this.get(`/applications/mine${queryString(filters)}`, ApplicationListSchema),
    get: (id: string) => this.get(`/applications/${id}`, ApplicationResponseSchema),
    setStage: (id: string, payload: z.input<typeof ApplicationStageRequestSchema>) =>
      this.patch(`/applications/${id}/stage`, ApplicationResponseSchema, payload),
    withdraw: (id: string) => this.post(`/applications/${id}/withdraw`, ApplicationResponseSchema),
  };

  readonly ats = {
    candidates: (filters?: Partial<z.output<typeof AtsCandidateListQuerySchema>>) =>
      this.get(`/ats/candidates${queryString(filters)}`, AtsCandidateListSchema),
    add: (payload: z.input<typeof CreateAtsCandidateRequestSchema>) =>
      this.post('/ats/candidates', AtsCandidateResponseSchema, payload),
    update: (id: string, payload: z.input<typeof UpdateAtsCandidateRequestSchema>) =>
      this.patch(`/ats/candidates/${id}`, AtsCandidateResponseSchema, payload),
    remove: (id: string) => this.delete(`/ats/candidates/${id}`, z.void()),
  };

  readonly chat = {
    threads: (filters?: Partial<z.output<typeof ChatThreadListQuerySchema>>) =>
      this.get(`/chat/threads${queryString(filters)}`, ChatThreadListSchema),
    start: (payload: z.input<typeof CreateChatThreadRequestSchema>) =>
      this.post('/chat/threads', ChatThreadResponseSchema, payload),
    messages: (threadId: string, filters?: Partial<z.output<typeof PaginationQuerySchema>>) =>
      this.get(`/chat/threads/${threadId}/messages${queryString(filters)}`, ChatMessageListSchema),
    send: (threadId: string, payload: z.input<typeof SendChatMessageRequestSchema>) =>
      this.post(`/chat/threads/${threadId}/messages`, ChatMessageResponseSchema, payload),
    read: (threadId: string) => this.post(`/chat/threads/${threadId}/read`, ChatThreadResponseSchema),
    unreadCount: () => this.get('/chat/unread-count', ChatUnreadSchema),
  };

  readonly purchases = {
    free: (resumeId: string, idempotencyKey?: string) =>
      this.post(
        '/purchases/free',
        FreePurchaseResponseSchema,
        { resumeId },
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      ),
    khqr: (resumeId: string, idempotencyKey?: string) =>
      this.post(
        '/purchases/khqr',
        KhqrPurchaseResponseSchema,
        { resumeId },
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      ),
    confirm: (id: string, txnId: string) =>
      this.post(`/purchases/${id}/confirm`, PurchaseResponseSchema, { txnId }),
    get: (id: string) => this.get(`/purchases/${id}`, PurchaseResponseSchema),
    cancel: (id: string) => this.delete(`/purchases/${id}`, z.void()),
    mine: (filters?: Partial<z.output<typeof PurchaseListQuerySchema>>) =>
      this.get(`/purchases${queryString(filters)}`, PurchaseListSchema),
  };

  readonly selections = {
    list: () => this.get('/selections', SelectionListSchema),
    create: (resumeId: string) => this.post('/selections', SelectionResponseSchema, { resumeId }),
    update: (id: string, payload: z.input<typeof UpdateSelectionRequestSchema>) =>
      this.patch(`/selections/${id}`, SelectionResponseSchema, payload),
    remove: (id: string) => this.delete(`/selections/${id}`, z.void()),
  };

  readonly payouts = {
    earnings: () => this.get('/payouts/earnings', EarningsResponseSchema),
    mine: (filters?: Partial<z.output<typeof PayoutListQuerySchema>>) =>
      this.get(`/payouts/mine${queryString(filters)}`, PayoutListSchema),
    request: (payload: z.input<typeof RequestPayoutRequestSchema>, idempotencyKey?: string) =>
      this.post(
        '/payouts',
        PayoutRequestResponseSchema,
        payload,
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      ),
    cancel: (id: string) => this.delete(`/payouts/${id}`, z.void()),
  };

  readonly admin = {
    stats: () => this.get('/admin/stats', AdminStatsSchema),
    listUsers: (filters?: Partial<z.output<typeof AdminUserListQuerySchema>>) =>
      this.get(`/admin/users${queryString(filters)}`, AdminUserListSchema),
    updateUser: (id: string, payload: z.input<typeof AdminUpdateUserRequestSchema>) =>
      this.patch(`/admin/users/${id}`, UserResponseSchema, payload),
    listJobs: (filters?: Partial<z.output<typeof AdminJobListQuerySchema>>) =>
      this.get(`/admin/jobs${queryString(filters)}`, AdminJobListSchema),
    updateJob: (id: string, payload: z.input<typeof AdminUpdateJobRequestSchema>) =>
      this.patch(`/admin/jobs/${id}`, JobResponseSchema, payload),
    listResumes: (filters?: Partial<z.output<typeof AdminResumeListQuerySchema>>) =>
      this.get(`/admin/resumes${queryString(filters)}`, ResumeListSchema),
    approveResume: (id: string, note = '') =>
      this.post(`/admin/resumes/${id}/approve`, ResumeResponseSchema, { note }),
    rejectResume: (id: string, note: string) =>
      this.post(`/admin/resumes/${id}/reject`, ResumeResponseSchema, { note }),
    listPurchases: (filters?: Partial<z.output<typeof AdminPurchaseListQuerySchema>>) =>
      this.get(`/admin/purchases${queryString(filters)}`, PurchaseListSchema),
    verifyPurchase: (id: string, txnId?: string) =>
      this.post(`/admin/purchases/${id}/verify`, PurchaseResponseSchema, { txnId }),
    refundPurchase: (id: string, reason: string) =>
      this.post(`/admin/purchases/${id}/refund`, PurchaseResponseSchema, { reason }),
    listAuditLogs: (filters?: Partial<z.output<typeof AdminAuditListQuerySchema>>) =>
      this.get(`/admin/audit-logs${queryString(filters)}`, AuditLogListSchema),
  };

  readonly files = {
    /** Downloads a file body through the authenticated API (public or private with access). */
    content: (id: string): Promise<Blob> => this.downloadBlob(`/files/${encodeURIComponent(id)}`),
  };
}

export const api = new ClickworkerApi();
