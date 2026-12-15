import { createReadStream } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';

import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { AppConfig } from '@repo/config';

export interface SaveFileInput {
  key: string;
  buffer: Buffer;
  contentType: string;
  originalName: string;
}

export interface OpenFileResult {
  /** Local disk stream. */
  stream?: Readable;
  /** S3 pre-signed redirect URL. */
  redirectUrl?: string;
}

export interface StorageDriver {
  provider: 'LOCAL' | 'S3';
  save(input: SaveFileInput): Promise<void>;
  delete(key: string): Promise<void>;
  open(key: string): Promise<OpenFileResult>;
}

class LocalStorageDriver implements StorageDriver {
  readonly provider = 'LOCAL' as const;
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolveKey(key: string): string {
    const fullPath = path.resolve(this.root, key);
    if (fullPath !== this.root && !fullPath.startsWith(`${this.root}${path.sep}`)) {
      throw new Error('Invalid storage key');
    }
    return fullPath;
  }

  async save(input: SaveFileInput): Promise<void> {
    const fullPath = this.resolveKey(input.key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.buffer, { flag: 'wx' });
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolveKey(key));
    } catch (error) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT')) {
        throw error;
      }
    }
  }

  async open(key: string): Promise<OpenFileResult> {
    return { stream: createReadStream(this.resolveKey(key)) };
  }
}

class S3StorageDriver implements StorageDriver {
  readonly provider = 'S3' as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: AppConfig) {
    if (!config.S3_REGION || !config.S3_BUCKET) throw new Error('S3 storage is not configured');
    this.bucket = config.S3_BUCKET;
    this.client = new S3Client({
      region: config.S3_REGION,
      ...(config.S3_ENDPOINT ? { endpoint: config.S3_ENDPOINT } : {}),
      ...(config.S3_FORCE_PATH_STYLE ? { forcePathStyle: true } : {}),
      ...(config.S3_ACCESS_KEY_ID && config.S3_SECRET_ACCESS_KEY
        ? {
            credentials: {
              accessKeyId: config.S3_ACCESS_KEY_ID,
              secretAccessKey: config.S3_SECRET_ACCESS_KEY,
            },
          }
        : {}),
    });
  }

  async save(input: SaveFileInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.buffer,
        ContentType: input.contentType,
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async open(key: string): Promise<OpenFileResult> {
    const redirectUrl = await getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: 300 },
    );
    return { redirectUrl };
  }
}

export function createStorage(config: AppConfig): StorageDriver {
  return config.STORAGE_DRIVER === 's3'
    ? new S3StorageDriver(config)
    : new LocalStorageDriver(config.uploadRoot);
}
