import {
  IdParamsSchema,
  LinkFileRequestSchema,
  UploadListQuerySchema,
  UploadListSchema,
  UploadQuerySchema,
  UploadResponseSchema,
} from '@repo/contracts';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';

import { auditContext, requireActor } from '../../plugins/request-context.js';
import { BadRequestError } from '../../shared/errors.js';
import { resumeFileParamsSchema } from './uploads.schemas.js';
import type { UploadsService } from './uploads.service.js';

export function uploadRoutes(uploads: UploadsService): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(
      '/uploads',
      {
        preHandler: [app.authenticate],
        schema: {
          querystring: UploadQuerySchema,
          response: { 201: UploadResponseSchema },
        },
      },
      async (request, reply) => {
        const actor = requireActor(request);
        const upload = await request.file();
        if (!upload) throw new BadRequestError('Attach a file using multipart/form-data', 'FILE_REQUIRED');
        const buffer = await upload.toBuffer();
        const file = await uploads.upload(
          actor,
          { filename: upload.filename, mimeType: upload.mimetype, buffer },
          request.query,
          auditContext(request),
        );
        return reply.code(201).send({ file });
      },
    );

    app.get(
      '/uploads/mine',
      {
        preHandler: [app.authenticate],
        schema: { querystring: UploadListQuerySchema, response: { 200: UploadListSchema } },
      },
      async (request) => {
        return uploads.listMine(requireActor(request), request.query, request.query);
      },
    );

    app.get(
      '/files/:id',
      {
        preHandler: [app.optionalAuth],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        const actor = request.authUser;
        const { file, opened, safeName } = await uploads.open(
          actor ? { id: actor.id, role: actor.role } : null,
          request.params.id,
        );
        if (opened.redirectUrl) {
          return reply.redirect(opened.redirectUrl, 302);
        }
        if (!opened.stream) {
          throw new BadRequestError('File not found in storage', 'FILE_MISSING');
        }
        reply
          .type(file.mimeType)
          .header('Content-Length', String(file.size))
          .header('Content-Disposition', `inline; filename="${safeName}"`)
          .header(
            'Cache-Control',
            file.visibility === 'PUBLIC' ? 'public, max-age=300' : 'private, max-age=60',
          );
        return reply.send(opened.stream);
      },
    );

    app.post(
      '/resumes/:id/files',
      {
        preHandler: [app.authenticate],
        schema: {
          params: IdParamsSchema,
          body: LinkFileRequestSchema,
          response: { 200: UploadResponseSchema, 201: UploadResponseSchema },
        },
      },
      async (request, reply) => {
        const result = await uploads.linkFile(requireActor(request), request.params.id, request.body);
        return reply.code(result.created ? 201 : 200).send({ file: result.file });
      },
    );

    app.delete(
      '/resumes/:id/files/:fileId',
      {
        preHandler: [app.authenticate],
        schema: { params: resumeFileParamsSchema },
      },
      async (request, reply) => {
        await uploads.unlinkFile(requireActor(request), request.params.id, request.params.fileId);
        return reply.code(204).send();
      },
    );

    app.delete(
      '/uploads/:id',
      {
        preHandler: [app.authenticate],
        schema: { params: IdParamsSchema },
      },
      async (request, reply) => {
        await uploads.remove(requireActor(request), request.params.id, auditContext(request));
        return reply.code(204).send();
      },
    );
  };
}
