import type { UploadDto } from '@repo/contracts';

import type { ResumeBridge, ResumeFormBridge, ResumePdfResult } from './types';

declare global {
  interface Window {
    /** React-managed resume builder fields read and written by legacy scripts. */
    cwResumeForm?: ResumeFormBridge;
    /** Typed API actions for the resume modal and CV Studio. */
    cwResumeBridge?: ResumeBridge;
    /** Legacy jsPDF generator from attachments-cv.js, now template-aware. */
    buildResumePdf?: (resume: Record<string, unknown>, template?: string) => ResumePdfResult;
    /** Adds a CV Studio PDF to the modal's pending attachment list. */
    attachCvStudioPdf?: (file: File) => void;
    /** Records a CV file already uploaded and linked through the API. */
    addResumeFileFromServer?: (file: UploadDto) => void;
  }
}

export {};
