import type { UploadDto } from '@repo/contracts';
import type { FileAsset } from '@repo/db';

import { fileUrl } from '../../shared/serializers.js';

export function serializeUpload(file: FileAsset, publicBaseUrl: string): UploadDto {
  return {
    id: file.id,
    name: file.originalName,
    mimeType: file.mimeType,
    size: file.size,
    visibility: file.visibility,
    kind: file.kind,
    url: fileUrl(publicBaseUrl, file.id),
    createdAt: file.createdAt.toISOString(),
  };
}
