import { randomUUID } from 'node:crypto';

import type { AppConfig } from '@repo/config';
import type { FileKind, FileVisibility, UploadDto } from '@repo/contracts';
import type { Logger } from '@repo/logger';

import { BadRequestError, ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { paginationMeta, toPagination, type AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { StorageDriver } from '../../plugins/storage.js';
import type { FileRecord, UploadsRepository } from './uploads.repository.js';
import { serializeUpload } from './uploads.serializer.js';

const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'text/plain': '.txt',
  'image/png': '.png',
  'image/jpeg': '.jpg',
};

const DEFAULT_KIND: Record<string, FileKind> = {
  'application/pdf': 'CV',
  'application/msword': 'CV',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'CV',
  'text/plain': 'CV',
  'image/png': 'IMAGE',
  'image/jpeg': 'IMAGE',
};

const MAX_ATTACHMENTS_PER_RESUME = 10;
const MAX_CV_FILES_PER_RESUME = 5;

const CV_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

function safeDownloadName(name: string): string {
  return name.replace(/[\r\n"\\]/g, '_').slice(0, 200);
}

export interface UploadsServiceDeps {
  repo: UploadsRepository;
  resumes: ResumesService;
  purchases: PurchasesService;
  audit: AuditService;
  storage: StorageDriver;
  config: AppConfig;
  logger: Logger;
  /** Resolves the payout owner for a file used as a payout receipt, if any. */
  payoutOwnerForFile: (fileId: string) => Promise<string | null>;
}

export interface UploadInputQuery {
  kind?: FileKind;
  visibility: FileVisibility;
  resumeId?: string;
  generated: boolean;
}

export interface MultipartUpload {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export function createUploadsService({
  repo,
  resumes,
  purchases,
  audit,
  storage,
  config,
  logger,
  payoutOwnerForFile,
}: UploadsServiceDeps) {
  const publicBaseUrl = config.API_PUBLIC_URL;

  function serialize(file: FileRecord): UploadDto {
    return serializeUpload(file, publicBaseUrl);
  }

  async function requireFile(id: string): Promise<FileRecord> {
    const file = await repo.findById(id);
    if (!file) throw new NotFoundError('Upload not found');
    return file;
  }

  return {
    serialize,

    async upload(
      actor: Actor,
      file: MultipartUpload,
      query: UploadInputQuery,
      context: AuditContext,
    ): Promise<UploadDto> {
      const extension = MIME_EXTENSIONS[file.mimeType];
      if (!extension) {
        throw new ValidationError(
          'Only PDF, Word (.doc/.docx), text, PNG and JPEG files are allowed',
          'UNSUPPORTED_FILE_TYPE',
          { allowed: Object.keys(MIME_EXTENSIONS) },
        );
      }
      if (file.buffer.length === 0) {
        throw new BadRequestError('The uploaded file is empty', 'EMPTY_FILE');
      }

      const kind = query.kind ?? DEFAULT_KIND[file.mimeType] ?? 'OTHER';

      if (query.resumeId) {
        const resume = await resumes.getOwnership(query.resumeId);
        if (resume.ownerId !== actor.id) {
          throw new ForbiddenError('You can only attach files to your own resume');
        }
        const [existingCount, cvCount] = await Promise.all([
          resumes.countAttachments(resume.id),
          resumes.countAttachments(resume.id, 'CV'),
        ]);
        if (existingCount >= MAX_ATTACHMENTS_PER_RESUME) {
          throw new ValidationError('A resume can hold at most 10 attachments', 'TOO_MANY_ATTACHMENTS');
        }
        if (kind === 'CV' && cvCount >= MAX_CV_FILES_PER_RESUME) {
          throw new ValidationError('A resume can hold at most 5 CV files', 'TOO_MANY_CV_FILES');
        }
      }

      const storageKey = `${actor.id}/${randomUUID()}${extension}`;
      await storage.save({
        key: storageKey,
        buffer: file.buffer,
        contentType: file.mimeType,
        originalName: file.filename,
      });

      let created: FileRecord | null = null;
      try {
        created = await repo.create({
          ownerId: actor.id,
          storageKey,
          originalName: file.filename.slice(0, 255) || `upload${extension}`,
          mimeType: file.mimeType,
          size: file.buffer.length,
          kind,
          visibility: query.visibility,
          provider: storage.provider,
        });

        if (query.resumeId) {
          await resumes.linkFile(query.resumeId, {
            fileId: created.id,
            kind,
            generated: query.generated,
          });
        }

        await audit.record({
          action: 'FILE_UPLOADED',
          entityType: 'FileAsset',
          entityId: created.id,
          metadata: { mimeType: file.mimeType, size: file.buffer.length, resumeId: query.resumeId ?? null },
          context,
        });

        return serialize(created);
      } catch (error) {
        if (created) await repo.delete(created.id).catch(() => undefined);
        await storage.delete(storageKey).catch(() => undefined);
        throw error;
      }
    },

    async listMine(
      actor: Actor,
      filters: { kind?: FileKind },
      page: { page: number; limit: number },
    ): Promise<{ data: UploadDto[]; meta: ReturnType<typeof paginationMeta> }> {
      const { total, files } = await repo.listMine(actor.id, filters, toPagination(page));
      return {
        data: files.map(serialize),
        meta: paginationMeta(total, page.page, page.limit),
      };
    },

    async open(actor: Actor | null, id: string) {
      const file = await requireFile(id);
      let allowed = file.visibility === 'PUBLIC';
      if (!allowed && actor) {
        if (actor.role === 'ADMIN' || file.ownerId === actor.id) {
          allowed = true;
        } else if ((await payoutOwnerForFile(file.id)) === actor.id) {
          allowed = true;
        } else {
          const resumeIds = await resumes.resumeIdsForFile(file.id);
          if (resumeIds.length > 0) {
            if (actor.role === 'SEEKER') {
              allowed = await resumes.ownsAnyResume(resumeIds, actor.id);
            } else if (actor.role === 'EMPLOYER') {
              allowed = await purchases.hasAnyActiveUnlock(actor.id, resumeIds);
            }
          }
        }
      }
      if (!allowed) {
        throw new ForbiddenError('Unlock this resume to download its files', 'FILE_LOCKED');
      }
      const opened = await storage.open(file.storageKey);
      return { file, opened, safeName: safeDownloadName(file.originalName) };
    },

    async linkFile(
      actor: Actor,
      resumeId: string,
      input: { fileId: string; kind: FileKind; sortOrder: number },
    ): Promise<{ file: UploadDto; created: boolean }> {
      const resume = await resumes.getOwnership(resumeId);
      if (resume.ownerId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You can only attach files to your own resume');
      }
      const file = await requireFile(input.fileId);
      if (file.ownerId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You can only attach files you uploaded');
      }

      const alreadyLinked = await resumes.findAttachmentLink(resumeId, file.id);
      if (alreadyLinked) return { file: serialize(file), created: false };

      const [existingCount, cvCount] = await Promise.all([
        resumes.countAttachments(resumeId),
        resumes.countAttachments(resumeId, 'CV'),
      ]);
      if (existingCount >= MAX_ATTACHMENTS_PER_RESUME) {
        throw new ValidationError('A resume can hold at most 10 attachments', 'TOO_MANY_ATTACHMENTS');
      }
      if (input.kind === 'CV' && cvCount >= MAX_CV_FILES_PER_RESUME) {
        throw new ValidationError('A resume can hold at most 5 CV files', 'TOO_MANY_CV_FILES');
      }

      await resumes.linkFile(resumeId, {
        fileId: file.id,
        kind: input.kind,
        sortOrder: input.sortOrder,
        generated: false,
      });
      return { file: serialize(file), created: true };
    },

    async unlinkFile(actor: Actor, resumeId: string, fileId: string): Promise<void> {
      const resume = await resumes.getOwnership(resumeId);
      if (resume.ownerId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You can only edit your own resume');
      }
      await resumes.unlinkFile(resumeId, fileId);
    },

    async remove(actor: Actor, id: string, context: AuditContext): Promise<void> {
      const file = await requireFile(id);
      if (file.ownerId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenError('You can only delete files you uploaded');
      }
      await repo.delete(id);
      await storage.delete(file.storageKey).catch((error: unknown) => {
        logger.warn({ err: error, fileId: id }, 'could not delete stored file');
      });
      await audit.record({
        action: 'FILE_DELETED',
        entityType: 'FileAsset',
        entityId: id,
        context,
      });
    },

    async exists(id: string): Promise<boolean> {
      return Boolean(await repo.findById(id));
    },

    /** Checks that a file can be attached as an application CV by its owner. */
    async assertApplicationCv(ownerId: string, fileId: string): Promise<void> {
      const file = await requireFile(fileId);
      if (file.ownerId !== ownerId) {
        throw new ForbiddenError(
          'You can only attach your own CV file to an application',
          'FILE_OWNER_REQUIRED',
        );
      }
      if (!CV_MIME_TYPES.has(file.mimeType)) {
        throw new ValidationError('Application CV must be a PDF, Word or text file', 'UNSUPPORTED_CV_TYPE');
      }
      if (file.size <= 0 || file.size > config.MAX_UPLOAD_MB * 1024 * 1024) {
        throw new ValidationError(
          `Application CV must be between 1 byte and ${config.MAX_UPLOAD_MB} MB`,
          'CV_SIZE_INVALID',
        );
      }
    },
  };
}

export type UploadsService = ReturnType<typeof createUploadsService>;
