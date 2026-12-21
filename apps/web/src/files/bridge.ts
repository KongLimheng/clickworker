/**
 * Authenticated file downloads for the remaining legacy screens. Private CV
 * attachments cannot be loaded with a plain link because `/v1/files/:id`
 * checks the Bearer token and unlock rules on the server.
 */
import { ApiError, ApiNetworkError, api } from '../lib/api';

export interface FilesApiClient {
  files: { content(id: string): Promise<Blob> };
}

export interface FilesBridge {
  download(id: string): Promise<Blob>;
  errorMessage(error: unknown): string;
}

/** Turns a failed file download into one short message for legacy toasts. */
export function filesErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return 'Cannot reach the Clickworker server. Check your connection and try again.';
  }
  if (error instanceof ApiError) {
    if (error.code === 'FILE_LOCKED') return 'Unlock this resume to download its files.';
    if (error.code === 'UNAUTHORIZED' || error.code === 'INVALID_TOKEN') {
      return 'Please sign in again to download this file.';
    }
    return error.message || 'Could not download this file.';
  }
  return 'Could not download this file.';
}

/** Creates the legacy files bridge around an injectable API client for unit tests. */
export function createFilesBridge(client: FilesApiClient = api): FilesBridge {
  return {
    download: (id: string) => client.files.content(String(id)),
    errorMessage: filesErrorMessage,
  };
}

/** Installs window.cwFilesBridge once, before the legacy scripts start loading. */
export function installLegacyFilesBridge(client: FilesApiClient = api): void {
  if (window.cwFilesBridge) return;
  window.cwFilesBridge = createFilesBridge(client);
}
