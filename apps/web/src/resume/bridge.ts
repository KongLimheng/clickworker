/**
 * Typed bridge between the resume modal/legacy scripts and the resume API.
 * Handles create/update, uploads (cover images and CV files), file linking
 * and the submit-for-review step while keeping the legacy row shape in sync.
 */
import type { UploadDto } from '@repo/contracts';

import { apiErrorMessage } from '../erd/map';
import { isApiBackedResumeId } from '../erd/resume-id';
import { api, type ClickworkerApi } from '../lib/api';
import { rootStore, type RootStore } from '../state/root';
import { buildResumeApiPayload, mapResumeDtoToLegacy, ResumeFormError } from './form';
import type { ResumeBridge, SaveLegacyResumeInput, SaveLegacyResumeResult } from './types';

export type ResumeApiClient = {
  resumes: Pick<
    ClickworkerApi['resumes'],
    'create' | 'update' | 'get' | 'submit' | 'linkFile' | 'unlinkFile'
  >;
  upload: ClickworkerApi['upload'];
};

/**
 * Creates a resume bridge around an injectable API client. Passing a root
 * store mirrors save progress/errors into the resume slice for React selectors.
 */
export function createResumeBridge(client: ResumeApiClient, stateStore?: RootStore): ResumeBridge {
  async function saveResume(input: SaveLegacyResumeInput): Promise<SaveLegacyResumeResult> {
    stateStore?.getState().setResumeState({
      saving: true,
      activeDraftId: input.apiId,
      lastError: null,
    });
    try {
      const payload = buildResumeApiPayload(input.legacy);
      const apiId = isApiBackedResumeId(input.apiId) ? input.apiId : null;
      let resume: SaveLegacyResumeResult['resume'];
      let completeness: SaveLegacyResumeResult['completeness'] = null;

      if (apiId) {
        resume = (await client.resumes.update(apiId, payload)).resume;
      } else {
        const created = await client.resumes.create({ ...payload, submit: false });
        resume = created.resume;
        completeness = created.completeness;
      }

      const id = resume.id;
      const uploadErrors: string[] = [];
      let filesChanged = false;

      for (const fileId of input.removeFileIds ?? []) {
        try {
          await client.resumes.unlinkFile(id, fileId);
          filesChanged = true;
        } catch (error) {
          uploadErrors.push(apiErrorMessage(error, 'Could not remove an attached file.'));
        }
      }

      const files = input.files ?? [];
      for (let index = 0; index < files.length; index += 1) {
        const pending = files[index];
        if (!pending) continue;
        const kind = pending.kind === 'CV' ? 'CV' : 'OTHER';
        try {
          const uploaded = await client.upload(pending.file, { kind, visibility: 'PRIVATE' });
          await client.resumes.linkFile(id, {
            fileId: uploaded.id,
            kind,
            sortOrder: index,
          });
          filesChanged = true;
        } catch (error) {
          uploadErrors.push(`${pending.name}: ${apiErrorMessage(error, 'Could not upload this file.')}`);
        }
      }

      if (filesChanged) {
        try {
          resume = (await client.resumes.get(id)).resume;
        } catch {
          // The resume itself is saved; keep the response we already have.
        }
      }

      let submitError: string | null = null;
      if (input.submit && input.role?.toLowerCase() !== 'admin') {
        try {
          const submitted = await client.resumes.submit(id);
          resume = submitted.resume;
          completeness = submitted.completeness;
        } catch (error) {
          submitError = apiErrorMessage(error, 'Could not submit the resume for review.');
        }
      }

      stateStore?.getState().setResumeState({
        saving: false,
        activeDraftId: resume.id,
        lastSavedId: resume.id,
        lastError: submitError ?? uploadErrors[0] ?? null,
        updatedAt: Date.now(),
      });

      return {
        resume,
        legacy: mapResumeDtoToLegacy(resume, input.legacy),
        completeness,
        submitError,
        uploadErrors,
      };
    } catch (error) {
      stateStore?.getState().setResumeState({
        saving: false,
        lastError: error instanceof Error ? error.message : 'Could not save the resume.',
        updatedAt: Date.now(),
      });
      throw error;
    }
  }

  return {
    isApiResumeId: isApiBackedResumeId,

    saveResume,

    async uploadCover(file: File): Promise<UploadDto> {
      return client.upload(file, { kind: 'IMAGE', visibility: 'PUBLIC' });
    },

    async attachResumeFile(resumeId: string, file: File, kind: 'CV' | 'OTHER' = 'CV'): Promise<UploadDto> {
      if (!isApiBackedResumeId(resumeId)) {
        throw new ResumeFormError('Save the resume before attaching a CV to it.');
      }
      const uploaded = await client.upload(file, { kind, visibility: 'PRIVATE' });
      await client.resumes.linkFile(resumeId, { fileId: uploaded.id, kind, sortOrder: 0 });
      return uploaded;
    },

    errorMessage(error: unknown): string {
      if (error instanceof ResumeFormError) return error.message;
      return apiErrorMessage(error, 'Could not save the resume. Please try again.');
    },
  };
}

/** Installs window.cwResumeBridge once, before the legacy scripts start loading. */
export function installLegacyResumeBridge(client: ResumeApiClient = api): void {
  if (window.cwResumeBridge) return;
  window.cwResumeBridge = createResumeBridge(client, rootStore);
}
