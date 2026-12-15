import { jsPDF } from 'jspdf';
import qrcode from 'qrcode-generator';

// Order matters: these are classic scripts that share one global scope.
const SCRIPTS = [
  'data/logo',
  'data/sectors',
  'data/demo-accounts',
  'core/storage-state',
  'data/sample-data',
  'features/company-gallery',
  'features/photo-lightbox',
  'features/auth',
  'features/job-board',
  'features/job-modal',
  'features/company-profile',
  'features/candidate-portal',
  'features/account-settings',
  'features/post-job',
  'features/ats-pipeline',
  'core/ui-helpers',
  'features/talent-board',
  'features/ai-generator',
  'features/chat',
  'features/resume-sales',
  'features/profile-modal',
  'features/resume-import',
  'features/attachments-cv',
  'features/documents',
  'features/resume-form',
  'features/company-logo',
  'bridge',
  'main',
  'features/dashboard',
  'core/sync-logos',
  'features/job-split',
];

let started: Promise<void> | undefined;

function addScript(name: string) {
  return new Promise<void>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = `${import.meta.env.BASE_URL}legacy/${name}.js`;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Could not load ${el.src}`));
    document.body.appendChild(el);
  });
}

export function loadLegacy() {
  started ??= (async () => {
    // Wait for the real load event, so each startup event below fires exactly once.
    if (document.readyState !== 'complete') {
      await new Promise((done) => window.addEventListener('load', done, { once: true }));
    }
    window.jspdf = { jsPDF };
    window.qrcode = qrcode;
    for (const name of SCRIPTS) await addScript(name);
    // The page finished loading before these scripts arrived, so fire the startup event again.
    document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
    window.dispatchEvent(new Event('load'));
    window.legacyReady = true;
    window.dispatchEvent(new Event('legacy-ready'));
  })();
  return started;
}
