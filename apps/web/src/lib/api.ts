import type {
  ApiErrorBody,
  ApiUser,
  ApplicationDto,
  AtsCandidateDto,
  AuthResponse,
  ChatMessageDto,
  ChatThreadDto,
  EarningsSummary,
  JobDto,
  MetaDto,
  Paginated,
  PayoutDto,
  PurchaseDto,
  ResumeDto,
} from '@repo/contracts';

const DEFAULT_BASE_URL = 'http://localhost:4000/v1';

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

export interface JobFilters {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
  type?: string;
  location?: string;
  minSalary?: number;
  maxSalary?: number;
  sort?: 'newest' | 'salary' | 'popular';
}

export interface ResumeFilters {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
  workType?: string;
  location?: string;
  minExperience?: number;
  sort?: 'newest' | 'salary' | 'experience';
}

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

/**
 * Typed client for the new API. The current screens still use the legacy
 * localStorage bridge, so this is a drop-in scaffold for the migration step:
 *
 *   api.setAccessToken(token);
 *   const jobs = await api.jobs.list({ category: 'Accounting & Audit' });
 */
export class ClickworkerApi {
  readonly baseUrl: string;
  private accessToken: string | null = null;

  constructor(baseUrl: string = import.meta.env.VITE_API_URL ?? DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (response.status === 204) return undefined as T;
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, body as ApiErrorBody | null);
    return body as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  post<T>(path: string, payload?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
  }

  patch<T>(path: string, payload: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PATCH', body: JSON.stringify(payload) });
  }

  delete<T = void>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }

  async upload(
    file: File,
    options: { kind?: string; visibility?: 'PUBLIC' | 'PRIVATE'; resumeId?: string } = {},
  ) {
    const form = new FormData();
    form.append('file', file);
    const headers = new Headers();
    if (this.accessToken) headers.set('Authorization', `Bearer ${this.accessToken}`);
    const response = await fetch(
      `${this.baseUrl}/uploads${queryString({ kind: options.kind, visibility: options.visibility, resumeId: options.resumeId })}`,
      { method: 'POST', body: form, headers, credentials: 'include' },
    );
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, body as ApiErrorBody | null);
    return body as { file: { id: string; url: string; name: string; mimeType: string; size: number } };
  }

  readonly auth = {
    register: (payload: {
      role: 'SEEKER' | 'EMPLOYER';
      name?: string;
      email?: string;
      phone?: string;
      password: string;
      companyName?: string;
      contactName?: string;
    }) => this.post<AuthResponse>('/auth/register', payload),
    login: (identifier: string, password: string) =>
      this.post<AuthResponse>('/auth/login', { identifier, password }),
    refresh: () => this.post<AuthResponse>('/auth/refresh'),
    logout: () => this.post<void>('/auth/logout'),
    me: () => this.get<{ user: ApiUser }>('/auth/me'),
  };

  readonly meta = () => this.get<MetaDto>('/meta');

  readonly jobs = {
    list: (filters?: JobFilters) => this.get<Paginated<JobDto>>(`/jobs${queryString(filters)}`),
    get: (id: string) => this.get<{ job: JobDto }>(`/jobs/${id}`),
    mine: (filters?: { page?: number; limit?: number; status?: string; q?: string }) =>
      this.get<Paginated<JobDto>>(`/jobs/mine${queryString(filters)}`),
    create: (payload: Record<string, unknown>) => this.post<{ job: JobDto }>('/jobs', payload),
    update: (id: string, payload: Record<string, unknown>) =>
      this.patch<{ job: JobDto }>(`/jobs/${id}`, payload),
    publish: (id: string) => this.post<{ job: JobDto }>(`/jobs/${id}/publish`),
    unpublish: (id: string) => this.post<{ job: JobDto }>(`/jobs/${id}/unpublish`),
    renew: (id: string) => this.post<{ job: JobDto }>(`/jobs/${id}/renew`),
    save: (id: string) => this.post<void>(`/jobs/${id}/save`),
    unsave: (id: string) => this.delete(`/jobs/${id}/save`),
    saved: (filters?: { page?: number; limit?: number }) =>
      this.get<Paginated<JobDto>>(`/jobs/saved${queryString(filters)}`),
    apply: (id: string, payload: { resumeId?: string; coverLetter?: string; expectedSalary?: number }) =>
      this.post<{ application: ApplicationDto }>(`/jobs/${id}/apply`, payload),
    applications: (id: string, filters?: { page?: number; limit?: number; stage?: string }) =>
      this.get<Paginated<ApplicationDto> & { job: { id: string; title: string; companyName: string } }>(
        `/jobs/${id}/applications${queryString(filters)}`,
      ),
  };

  readonly resumes = {
    list: (filters?: ResumeFilters) => this.get<Paginated<ResumeDto>>(`/resumes${queryString(filters)}`),
    get: (id: string) => this.get<{ resume: ResumeDto }>(`/resumes/${id}`),
    mine: (filters?: { page?: number; limit?: number; status?: string; approval?: string }) =>
      this.get<Paginated<ResumeDto>>(`/resumes/mine${queryString(filters)}`),
    create: (payload: Record<string, unknown>) => this.post<{ resume: ResumeDto }>('/resumes', payload),
    update: (id: string, payload: Record<string, unknown>) =>
      this.patch<{ resume: ResumeDto }>(`/resumes/${id}`, payload),
    submit: (id: string) => this.post<{ resume: ResumeDto }>(`/resumes/${id}/submit`),
    remove: (id: string) => this.delete(`/resumes/${id}`),
    quote: (id: string) =>
      this.get<{ quote: { total: number; freeUnlocksLeft: number; hasPurchased: boolean } }>(
        `/resumes/${id}/quote`,
      ),
    bookmark: (id: string) => this.post<void>(`/resumes/${id}/bookmark`),
    unbookmark: (id: string) => this.delete(`/resumes/${id}/bookmark`),
  };

  readonly applications = {
    mine: (filters?: { page?: number; limit?: number; stage?: string }) =>
      this.get<Paginated<ApplicationDto>>(`/applications/mine${queryString(filters)}`),
    get: (id: string) => this.get<{ application: ApplicationDto }>(`/applications/${id}`),
    setStage: (id: string, stage: string, extra?: { employerNote?: string; rejectionReason?: string }) =>
      this.patch<{ application: ApplicationDto }>(`/applications/${id}/stage`, { stage, ...extra }),
    withdraw: (id: string) => this.post<{ application: ApplicationDto }>(`/applications/${id}/withdraw`),
  };

  readonly ats = {
    candidates: (filters?: { page?: number; limit?: number; stage?: string; jobId?: string; q?: string }) =>
      this.get<Paginated<AtsCandidateDto> & { meta: { stageCounts: Record<string, number> } }>(
        `/ats/candidates${queryString(filters)}`,
      ),
    add: (payload: {
      resumeId: string;
      jobId?: string;
      stage?: string;
      score?: number;
      tag?: string;
      note?: string;
    }) => this.post<{ candidate: AtsCandidateDto }>('/ats/candidates', payload),
    update: (id: string, payload: Record<string, unknown>) =>
      this.patch<{ candidate: AtsCandidateDto }>(`/ats/candidates/${id}`, payload),
    remove: (id: string) => this.delete(`/ats/candidates/${id}`),
  };

  readonly chat = {
    threads: () => this.get<Paginated<ChatThreadDto>>('/chat/threads'),
    start: (payload: { resumeId: string; jobId?: string; message?: string }) =>
      this.post<{ thread: ChatThreadDto }>('/chat/threads', payload),
    messages: (threadId: string, filters?: { page?: number; limit?: number }) =>
      this.get<Paginated<ChatMessageDto>>(`/chat/threads/${threadId}/messages${queryString(filters)}`),
    send: (threadId: string, text: string) =>
      this.post<{ message: ChatMessageDto }>(`/chat/threads/${threadId}/messages`, { text }),
    read: (threadId: string) => this.post<{ thread: ChatThreadDto }>(`/chat/threads/${threadId}/read`),
    unreadCount: () => this.get<{ unread: number; threads: number }>('/chat/unread-count'),
  };

  readonly purchases = {
    free: (resumeId: string) =>
      this.post<{ purchase: PurchaseDto; freeUnlocksLeft: number }>('/purchases/free', { resumeId }),
    khqr: (resumeId: string) =>
      this.post<{
        purchase: PurchaseDto;
        payment: { reference: string; amount: number; instructions: string[] };
      }>('/purchases/khqr', { resumeId }),
    confirm: (id: string, txnId: string) =>
      this.post<{ purchase: PurchaseDto }>(`/purchases/${id}/confirm`, { txnId }),
    cancel: (id: string) => this.delete(`/purchases/${id}`),
    mine: () => this.get<Paginated<PurchaseDto>>('/purchases'),
  };

  readonly payouts = {
    earnings: () => this.get<{ earnings: EarningsSummary }>('/payouts/earnings'),
    mine: () => this.get<Paginated<PayoutDto>>('/payouts/mine'),
    request: (payload: {
      amount: number;
      bankName?: string;
      accountName?: string;
      accountNumber?: string;
      khqrUrl?: string;
    }) => this.post<{ payout: PayoutDto; earnings: EarningsSummary }>('/payouts', payload),
    cancel: (id: string) => this.delete(`/payouts/${id}`),
  };
}

export const api = new ClickworkerApi();
