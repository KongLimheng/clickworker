import {
  AdminApproveResumeRequestSchema,
  AdminAuditListQuerySchema,
  AuditLogListSchema,
  AdminJobListQuerySchema,
  AdminJobListSchema,
  AdminPurchaseListQuerySchema,
  AdminRejectResumeRequestSchema,
  AdminResumeListQuerySchema,
  AdminStatsSchema,
  AdminUpdateJobRequestSchema,
  AdminUpdateUserRequestSchema,
  AdminUserListQuerySchema,
  AdminUserListSchema,
  IdParamsSchema,
  JobResponseSchema,
  PurchaseListSchema,
  PurchaseResponseSchema,
  ResumeListSchema,
  ResumeResponseSchema,
  UserResponseSchema,
  AdminVerifyPurchaseRequestSchema,
  AdminRefundPurchaseRequestSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import type { AdminService } from './admin.service.js';

export function adminRoutes(admin: AdminService): FastifyPluginAsyncZod {
  return async (app) => {
    app.addHook('preHandler', app.authenticate);
    app.addHook('preHandler', app.authorize('ADMIN'));

    app.get('/admin/stats', { schema: { response: { 200: AdminStatsSchema } } }, async () => admin.stats());

    app.get(
      '/admin/users',
      { schema: { querystring: AdminUserListQuerySchema, response: { 200: AdminUserListSchema } } },
      async (request) => admin.listUsers(request.query),
    );

    app.patch(
      '/admin/users/:id',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminUpdateUserRequestSchema,
          response: { 200: UserResponseSchema },
        },
      },
      async (request) => {
        return admin.updateUser(
          requireActor(request).id,
          request.params.id,
          request.body,
          auditContext(request),
        );
      },
    );

    app.get(
      '/admin/jobs',
      { schema: { querystring: AdminJobListQuerySchema, response: { 200: AdminJobListSchema } } },
      async (request) => admin.listJobs(request.query),
    );

    app.patch(
      '/admin/jobs/:id',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminUpdateJobRequestSchema,
          response: { 200: JobResponseSchema },
        },
      },
      async (request) => {
        const job = await admin.updateJob(request.params.id, request.body, auditContext(request));
        return { job };
      },
    );

    app.get(
      '/admin/resumes',
      {
        schema: { querystring: AdminResumeListQuerySchema, response: { 200: ResumeListSchema } },
      },
      async (request) => admin.listResumes(request.query),
    );

    app.post(
      '/admin/resumes/:id/approve',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminApproveResumeRequestSchema,
          response: { 200: ResumeResponseSchema },
        },
      },
      async (request) => {
        const resume = await admin.approveResume(
          requireActor(request).id,
          request.params.id,
          request.body.note,
          auditContext(request),
        );
        return { resume };
      },
    );

    app.post(
      '/admin/resumes/:id/reject',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminRejectResumeRequestSchema,
          response: { 200: ResumeResponseSchema },
        },
      },
      async (request) => {
        const resume = await admin.rejectResume(
          requireActor(request).id,
          request.params.id,
          request.body.note,
          auditContext(request),
        );
        return { resume };
      },
    );

    app.get(
      '/admin/purchases',
      {
        schema: {
          querystring: AdminPurchaseListQuerySchema,
          response: { 200: PurchaseListSchema },
        },
      },
      async (request) => admin.listPurchases(request.query),
    );

    app.post(
      '/admin/purchases/:id/verify',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminVerifyPurchaseRequestSchema,
          response: { 200: PurchaseResponseSchema },
        },
      },
      async (request) => {
        const purchase = await admin.verifyPurchase(
          request.params.id,
          request.body.txnId ?? null,
          auditContext(request),
        );
        return { purchase };
      },
    );

    app.post(
      '/admin/purchases/:id/refund',
      {
        schema: {
          params: IdParamsSchema,
          body: AdminRefundPurchaseRequestSchema,
          response: { 200: PurchaseResponseSchema },
        },
      },
      async (request) => {
        const purchase = await admin.refundPurchase(
          request.params.id,
          request.body.reason,
          auditContext(request),
        );
        return { purchase };
      },
    );

    app.get(
      '/admin/audit-logs',
      {
        schema: {
          querystring: AdminAuditListQuerySchema,
          response: { 200: AuditLogListSchema },
        },
      },
      async (request) => admin.listAuditLogs(request.query),
    );
  };
}
