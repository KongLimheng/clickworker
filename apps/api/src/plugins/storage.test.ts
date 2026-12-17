import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { testConfig } from '../test/helpers/fakes.js';
import { createStorage } from './storage.js';

const hoisted = vi.hoisted(() => {
  const clientOptions: unknown[] = [];
  const send = vi.fn<(command: unknown) => Promise<Record<string, unknown>>>(async () => ({}));
  return { clientOptions, send };
});

vi.mock('@aws-sdk/client-s3', () => {
  class MockS3Client {
    constructor(options: unknown) {
      hoisted.clientOptions.push(options);
    }
    send(command: unknown): Promise<Record<string, unknown>> {
      return hoisted.send(command);
    }
  }
  class MockPutObjectCommand {
    constructor(readonly input: unknown) {}
  }
  class MockDeleteObjectCommand {
    constructor(readonly input: unknown) {}
  }
  class MockGetObjectCommand {
    constructor(readonly input: unknown) {}
  }
  return {
    S3Client: MockS3Client,
    PutObjectCommand: MockPutObjectCommand,
    DeleteObjectCommand: MockDeleteObjectCommand,
    GetObjectCommand: MockGetObjectCommand,
  };
});

const tempDirs: string[] = [];

/** Reads a Node readable stream fully into one UTF-8 string. */
function readStream(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    stream.on('error', reject);
  });
}

afterEach(async () => {
  hoisted.clientOptions.length = 0;
  hoisted.send.mockClear();
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('local storage driver', () => {
  it('saves, opens and deletes files under the configured root', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'clickworker-storage-'));
    tempDirs.push(dir);
    const storage = createStorage(testConfig({ STORAGE_DRIVER: 'local', LOCAL_UPLOAD_DIR: dir }));
    const buffer = Buffer.from('hello file');

    await storage.save({
      key: 'seeker-1/doc.txt',
      buffer,
      contentType: 'text/plain',
      originalName: 'doc.txt',
    });

    expect(storage.provider).toBe('LOCAL');
    expect(await readFile(path.join(dir, 'seeker-1/doc.txt'), 'utf8')).toBe('hello file');
    const opened = await storage.open('seeker-1/doc.txt');
    expect(await readStream(opened.stream)).toBe('hello file');

    await storage.delete('seeker-1/doc.txt');
    await expect(readFile(path.join(dir, 'seeker-1/doc.txt'), 'utf8')).rejects.toMatchObject({
      code: 'ENOENT',
    });
    // Deleting a missing file is idempotent for cleanup retries.
    await expect(storage.delete('seeker-1/doc.txt')).resolves.toBeUndefined();
  });

  it('rejects storage keys that escape the configured root', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'clickworker-storage-'));
    tempDirs.push(dir);
    const storage = createStorage(testConfig({ STORAGE_DRIVER: 'local', LOCAL_UPLOAD_DIR: dir }));

    await expect(
      storage.save({
        key: '../escape.txt',
        buffer: Buffer.from('x'),
        contentType: 'text/plain',
        originalName: 'escape.txt',
      }),
    ).rejects.toThrow('Invalid storage key');
    await expect(storage.open('/etc/passwd')).rejects.toThrow('Invalid storage key');
  });
});

describe('s3 storage driver', () => {
  const s3Config = () =>
    testConfig({
      STORAGE_DRIVER: 's3',
      S3_REGION: 'ap-southeast-1',
      S3_BUCKET: 'clickworker-bucket',
      S3_ENDPOINT: 'https://s3.example.test',
      S3_FORCE_PATH_STYLE: 'true',
      S3_ACCESS_KEY_ID: 'test-key',
      S3_SECRET_ACCESS_KEY: 'test-secret',
    });

  it('uploads and deletes objects with the configured bucket and client options', async () => {
    const storage = createStorage(s3Config());
    const body = Buffer.from('pdf bytes');

    await storage.save({
      key: 'employer-1/logo.png',
      buffer: body,
      contentType: 'image/png',
      originalName: 'logo.png',
    });
    await storage.delete('employer-1/logo.png');

    expect(storage.provider).toBe('S3');
    expect(hoisted.clientOptions[0]).toEqual({
      region: 'ap-southeast-1',
      endpoint: 'https://s3.example.test',
      forcePathStyle: true,
      credentials: { accessKeyId: 'test-key', secretAccessKey: 'test-secret' },
    });
    expect(hoisted.send).toHaveBeenCalledTimes(2);
    const putCommand = hoisted.send.mock.calls[0]?.[0];
    if (!(putCommand instanceof PutObjectCommand)) throw new Error('expected PutObjectCommand');
    expect(putCommand.input).toEqual({
      Bucket: 'clickworker-bucket',
      Key: 'employer-1/logo.png',
      Body: body,
      ContentType: 'image/png',
    });
    const deleteCommand = hoisted.send.mock.calls[1]?.[0];
    if (!(deleteCommand instanceof DeleteObjectCommand)) {
      throw new Error('expected DeleteObjectCommand');
    }
    expect(deleteCommand.input).toEqual({
      Bucket: 'clickworker-bucket',
      Key: 'employer-1/logo.png',
    });
  });

  it('streams S3 objects through the API instead of returning a redirect URL', async () => {
    const storage = createStorage(s3Config());
    hoisted.send.mockResolvedValueOnce({ Body: Readable.from([Buffer.from('pdf bytes')]) });

    const opened = await storage.open('seeker-1/cv.pdf');

    expect(await readStream(opened.stream)).toBe('pdf bytes');
    expect(hoisted.send).toHaveBeenCalledTimes(1);
    const command = hoisted.send.mock.calls[0]?.[0];
    if (!(command instanceof GetObjectCommand)) throw new Error('expected GetObjectCommand');
    expect(command.input).toEqual({ Bucket: 'clickworker-bucket', Key: 'seeker-1/cv.pdf' });
  });

  it('rejects when S3 returns no readable body', async () => {
    const storage = createStorage(s3Config());
    hoisted.send.mockResolvedValueOnce({});

    await expect(storage.open('seeker-1/cv.pdf')).rejects.toThrow('File not found in storage');
  });

  it('propagates S3 failures to the caller', async () => {
    hoisted.send.mockRejectedValueOnce(new Error('AccessDenied'));
    const storage = createStorage(s3Config());

    await expect(
      storage.save({
        key: 'seeker-1/cv.pdf',
        buffer: Buffer.from('x'),
        contentType: 'application/pdf',
        originalName: 'cv.pdf',
      }),
    ).rejects.toThrow('AccessDenied');
  });
});
