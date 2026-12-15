import { Prisma } from '@repo/db';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors, isResponseSerializationError } from 'fastify-type-provider-zod';

import type { AppInstance } from '../types/app-instance.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  formatZodIssues,
  NotFoundError,
  PayloadTooLargeError,
  ValidationError,
} from '../shared/errors.js';

function isMultipartError(error: unknown): error is { code: string } {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false;
  return typeof error.code === 'string' && error.code.startsWith('FST_');
}

function isBodyLimitError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = 'code' in error ? error.code : undefined;
  const statusCode = 'statusCode' in error ? error.statusCode : undefined;
  return code === 'FST_ERR_CTP_BODY_TOO_LARGE' || statusCode === 413;
}

function toAppError(error: Error): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.join(', ')
        : String(error.meta?.target ?? '');
      return new ConflictError(
        `A record with this ${target || 'value'} already exists`,
        'UNIQUE_CONSTRAINT',
        {
          fields: error.meta?.target,
        },
      );
    }
    if (error.code === 'P2025') return new NotFoundError('The requested record was not found');
    if (error.code === 'P2003') {
      return new ConflictError('This record is still referenced by other data', 'FOREIGN_KEY_CONSTRAINT');
    }
    return new AppError(500, 'DATABASE_ERROR', 'Database request failed', undefined, false);
  }

  if (isResponseSerializationError(error)) {
    return new AppError(
      500,
      'RESPONSE_SERIALIZATION_ERROR',
      'Response did not match its schema',
      {
        issues: formatZodIssues(error.cause.issues),
      },
      false,
    );
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    return new ValidationError('Request validation failed', 'VALIDATION_ERROR', {
      issues: error.validation.map((issue) => ({
        path: issue.instancePath.replace(/^\//, '').replaceAll('/', '.'),
        message: issue.message,
        code: issue.keyword,
      })),
    });
  }

  if (isMultipartError(error)) {
    return error.code === 'FST_REQ_FILE_TOO_LARGE'
      ? new PayloadTooLargeError('The uploaded file exceeds the configured limit')
      : new BadRequestError('The upload could not be processed', 'UPLOAD_ERROR');
  }

  if (isBodyLimitError(error)) {
    return new AppError(413, 'BODY_TOO_LARGE', 'Request body is too large');
  }

  const statusCode = 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : null;
  if (statusCode && statusCode < 500) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : 'BAD_REQUEST';
    return new AppError(statusCode, code, error.message);
  }

  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong', undefined, false);
}

function errorBody(error: AppError, requestId: string) {
  return {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
      requestId,
    },
  };
}

export function registerErrorHandler(app: AppInstance): void {
  app.setErrorHandler((error: FastifyError | AppError, request: FastifyRequest, reply: FastifyReply) => {
    const appError = toAppError(error);

    if (appError.statusCode >= 500) {
      request.log.error({ err: error, requestId: request.id }, 'request failed');
    } else if (appError.statusCode === 422) {
      request.log.debug({ err: error, requestId: request.id }, 'request validation failed');
    }

    void reply
      .code(appError.statusCode)
      .type('application/json; charset=utf-8')
      .send(errorBody(appError, request.id));
  });

  app.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    void reply.code(404).send({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: `Route ${request.method} ${request.url} was not found`,
        requestId: request.id,
      },
    });
  });
}
