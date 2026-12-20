import { Readable } from 'node:stream';

import type { AppConfig } from '@repo/config';
import type { FileKind, FileVisibility } from '@repo/contracts';
import { createLogger } from '@repo/logger';
import { describe, expect, it, vi } from 'vitest';

import type { StorageDriver } from '../../plugins/storage.js';
import type { Actor } from '../../shared/types.js';
import { auditContext, fake, testConfig } from '../../test/helpers/fakes.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import { createUploadsService } from './uploads.service.js';
import type { FileRecord, UploadsRepository } from './uploads.repository.js';

const seeker: Actor = { id: 'seeker-1', role: 'SEEKER' };
const employer: Actor = { id: 'employer-1', role: 'EMPLOYER' };

type ResumeOwnership = Awaited<ReturnType<ResumesService['getOwnership']>>;
type LinkResult = Awaited<ReturnType<ResumesService['linkFile']>>;

/** Builds a FileAsset row with sensible defaults for upload tests. */
function fileRecord(overrides: Partial<FileRecord> = {}): FileRecord {
  const base: FileRecord = {
    id: 'file-1',
    ownerId: seeker.id,
    storageKey: 'seeker-1/stored.pdf',
    originalName: 'cv.pdf',
    mimeType: 'application/pdf',
    size: 4,
    kind: 'CV',
    visibility: 'PRIVATE',
    provider: 'LOCAL',
    checksum: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  return { ...base, ...overrides };
}

interface SetupOptions {
  file?: FileRecord;
  visibility?: FileVisibility;
  kind?: FileKind;
  ownerId?: string;
  payoutOwnerId?: string | null;
  resumeIds?: string[];
  linkError?: Error;
  storageDeleteError?: Error;
  storageSaveError?: Error;
}

/** Wires the uploads service with fake repository/resume/purchase/audit deps. */
function setup(options: SetupOptions = {}) {
  const create = vi.fn<UploadsRepository['create']>(async () => options.file ?? fileRecord());
  const findById = vi.fn<UploadsRepository['findById']>(async () => options.file ?? fileRecord());
  const deleteRecord = vi.fn<UploadsRepository['delete']>(async () => undefined);
  const repo = fake<UploadsRepository>({ create, findById, delete: deleteRecord });

  const getOwnership = vi.fn<ResumesService['getOwnership']>(async () =>
    fake<ResumeOwnership>({ id: 'resume-1', ownerId: options.ownerId ?? seeker.id, status: 'AVAILABLE' }),
  );
  const countAttachments = vi.fn<ResumesService['countAttachments']>(async () => 0);
  const linkFile = vi.fn<ResumesService['linkFile']>(async () => {
    if (options.linkError) throw options.linkError;
    return fake<LinkResult>({ id: 'link-1' });
  });
  const unlinkFile = vi.fn<ResumesService['unlinkFile']>(async () => undefined);
  const findAttachmentLink = vi.fn<ResumesService['findAttachmentLink']>(async () => null);
  const resumeIdsForFile = vi.fn<ResumesService['resumeIdsForFile']>(
    async () => options.resumeIds ?? ['resume-1'],
  );
  const ownsAnyResume = vi.fn<ResumesService['ownsAnyResume']>(async () => true);
  const resumes = fake<ResumesService>({
    getOwnership,
    countAttachments,
    linkFile,
    unlinkFile,
    findAttachmentLink,
    resumeIdsForFile,
    ownsAnyResume,
  });

  const hasAnyActiveUnlock = vi.fn<PurchasesService['hasAnyActiveUnlock']>(async () => false);
  const purchases = fake<PurchasesService>({ hasAnyActiveUnlock });

  const record = vi.fn<AuditService['record']>(async () => undefined);
  const audit = fake<AuditService>({ record });

  const save = vi.fn<StorageDriver['save']>(async () => {
    if (options.storageSaveError) throw options.storageSaveError;
  });
  const removeStored = vi.fn<StorageDriver['delete']>(async () => {
    if (options.storageDeleteError) throw options.storageDeleteError;
  });
  const open = vi.fn<StorageDriver['open']>(async () => ({ stream: Readable.from(['data']) }));
  const storage = fake<StorageDriver>({
    provider: 'LOCAL',
    save,
    delete: removeStored,
    open,
  });

  const config: AppConfig = testConfig({ API_PUBLIC_URL: 'http://api.test' });
  const logger = createLogger({ level: 'silent', env: 'test', pretty: false });
  const payoutOwnerForFile = vi.fn(async () => options.payoutOwnerId ?? null);
  const service = createUploadsService({
    repo,
    resumes,
    purchases,
    audit,
    storage,
    config,
    logger,
    payoutOwnerForFile,
  });

  return {
    service,
    create,
    findById,
    deleteRecord,
    getOwnership,
    countAttachments,
    linkFile,
    findAttachmentLink,
    hasAnyActiveUnlock,
    payoutOwnerForFile,
    record,
    save,
    removeStored,
    open,
  };
}

describe('uploads service', () => {
  it('stores a valid file, creates its record, links it to a resume and audits', async () => {
    const { service, create, linkFile, record, save, countAttachments } = setup();
    const buffer = Buffer.from('pdf!');

    const result = await service.upload(
      seeker,
      { filename: 'cv.pdf', mimeType: 'application/pdf', buffer },
      { visibility: 'PRIVATE', resumeId: 'resume-1', generated: false },
      auditContext(),
    );

    const storageKey = save.mock.calls[0]?.[0].key;
    expect(storageKey).toMatch(/^seeker-1\/[0-9a-f-]+\.pdf$/);
    expect(save).toHaveBeenCalledWith({
      key: storageKey,
      buffer,
      contentType: 'application/pdf',
      originalName: 'cv.pdf',
    });
    expect(countAttachments).toHaveBeenCalledWith('resume-1');
    expect(countAttachments).toHaveBeenCalledWith('resume-1', 'CV');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: seeker.id,
        storageKey,
        originalName: 'cv.pdf',
        mimeType: 'application/pdf',
        size: 4,
        kind: 'CV',
        visibility: 'PRIVATE',
        provider: 'LOCAL',
      }),
    );
    expect(linkFile).toHaveBeenCalledWith('resume-1', {
      fileId: 'file-1',
      kind: 'CV',
      generated: false,
    });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'FILE_UPLOADED', entityId: 'file-1' }),
    );
    expect(result).toMatchObject({
      id: 'file-1',
      name: 'cv.pdf',
      mimeType: 'application/pdf',
      size: 4,
      kind: 'CV',
      visibility: 'PRIVATE',
      url: 'http://api.test/v1/files/file-1',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('rejects unsupported MIME types and empty files before touching storage', async () => {
    const { service, save, create } = setup();

    await expect(
      service.upload(
        seeker,
        { filename: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('x') },
        { visibility: 'PRIVATE', generated: false },
        auditContext(),
      ),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_FILE_TYPE', statusCode: 400 });

    await expect(
      service.upload(
        seeker,
        { filename: 'empty.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) },
        { visibility: 'PRIVATE', generated: false },
        auditContext(),
      ),
    ).rejects.toMatchObject({ code: 'EMPTY_FILE', statusCode: 400 });

    expect(save).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('cleans up the stored file and database row when linking to a resume fails', async () => {
    const { service, create, deleteRecord, linkFile, record, save, removeStored } = setup({
      linkError: new Error('resume link failed'),
    });

    await expect(
      service.upload(
        seeker,
        { filename: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('pdf!') },
        { visibility: 'PRIVATE', resumeId: 'resume-1', generated: false },
        auditContext(),
      ),
    ).rejects.toThrow('resume link failed');

    const storageKey = save.mock.calls[0]?.[0].key;
    expect(create).toHaveBeenCalledTimes(1);
    expect(deleteRecord).toHaveBeenCalledWith('file-1');
    expect(removeStored).toHaveBeenCalledWith(storageKey);
    expect(linkFile).toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it('does not create a record when saving to storage fails', async () => {
    const { service, create, removeStored } = setup({ storageSaveError: new Error('disk full') });

    await expect(
      service.upload(
        seeker,
        { filename: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('pdf!') },
        { visibility: 'PRIVATE', generated: false },
        auditContext(),
      ),
    ).rejects.toThrow('disk full');

    expect(create).not.toHaveBeenCalled();
    expect(removeStored).not.toHaveBeenCalled();
  });

  it('allows owners, admins and unlocked employers to open private linked files', async () => {
    const privateFile = fileRecord({ visibility: 'PRIVATE' });
    const owner = setup({ file: privateFile });
    const employerSetup = setup({ file: privateFile });
    employerSetup.hasAnyActiveUnlock.mockResolvedValueOnce(true);

    await expect(owner.service.open(seeker, 'file-1')).resolves.toMatchObject({
      safeName: 'cv.pdf',
    });
    await expect(employerSetup.service.open(employer, 'file-1')).resolves.toMatchObject({
      safeName: 'cv.pdf',
    });
    expect(employerSetup.hasAnyActiveUnlock).toHaveBeenCalledWith(employer.id, ['resume-1']);
  });

  it('allows the payout owner to open a private receipt uploaded by someone else', async () => {
    const privateFile = fileRecord({ visibility: 'PRIVATE', ownerId: 'admin-1' });
    const ownerSetup = setup({ file: privateFile, payoutOwnerId: seeker.id });
    const otherSetup = setup({ file: privateFile, payoutOwnerId: 'seeker-2', resumeIds: [] });

    await expect(ownerSetup.service.open(seeker, 'file-1')).resolves.toMatchObject({
      safeName: 'cv.pdf',
    });
    expect(ownerSetup.payoutOwnerForFile).toHaveBeenCalledWith('file-1');

    await expect(otherSetup.service.open(seeker, 'file-1')).rejects.toMatchObject({
      code: 'FILE_LOCKED',
      statusCode: 403,
    });
  });

  it('rejects employers opening a private file without an unlock and allows public files', async () => {
    const privateSetup = setup({ file: fileRecord({ visibility: 'PRIVATE' }) });
    const publicSetup = setup({ file: fileRecord({ visibility: 'PUBLIC' }) });

    await expect(privateSetup.service.open(employer, 'file-1')).rejects.toMatchObject({
      code: 'FILE_LOCKED',
      statusCode: 403,
    });
    await expect(publicSetup.service.open(null, 'file-1')).resolves.toMatchObject({
      safeName: 'cv.pdf',
    });
    expect(publicSetup.hasAnyActiveUnlock).not.toHaveBeenCalled();
  });

  it('deletes the database row even if storage cleanup fails and still audits', async () => {
    const { service, deleteRecord, removeStored, record } = setup({
      storageDeleteError: new Error('S3 timeout'),
    });

    await service.remove(seeker, 'file-1', auditContext());

    expect(deleteRecord).toHaveBeenCalledWith('file-1');
    expect(removeStored).toHaveBeenCalledWith('seeker-1/stored.pdf');
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'FILE_DELETED', entityId: 'file-1' }),
    );
  });

  it('returns created=false when the file is already linked to the resume', async () => {
    const { service, findAttachmentLink, linkFile } = setup();
    findAttachmentLink.mockResolvedValueOnce(fake<LinkResult>({ id: 'link-existing' }));

    const result = await service.linkFile(seeker, 'resume-1', {
      fileId: 'file-1',
      kind: 'CV',
      sortOrder: 0,
    });

    expect(result.created).toBe(false);
    expect(linkFile).not.toHaveBeenCalled();
  });

  it('validates application CV ownership, MIME type and size', async () => {
    const owned = setup({ file: fileRecord() });
    await expect(owned.service.assertApplicationCv(seeker.id, 'file-1')).resolves.toBeUndefined();

    const other = setup({ file: fileRecord({ ownerId: 'someone-else' }) });
    await expect(other.service.assertApplicationCv(seeker.id, 'file-1')).rejects.toMatchObject({
      code: 'FILE_OWNER_REQUIRED',
      statusCode: 403,
    });

    const image = setup({ file: fileRecord({ mimeType: 'image/png' }) });
    await expect(image.service.assertApplicationCv(seeker.id, 'file-1')).rejects.toMatchObject({
      code: 'UNSUPPORTED_CV_TYPE',
      statusCode: 400,
    });

    const oversized = setup({ file: fileRecord({ size: 30 * 1024 * 1024 + 1 }) });
    await expect(oversized.service.assertApplicationCv(seeker.id, 'file-1')).rejects.toMatchObject({
      code: 'CV_SIZE_INVALID',
      statusCode: 400,
    });
  });
});
