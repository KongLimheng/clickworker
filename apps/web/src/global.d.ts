import type { jsPDF } from 'jspdf';
import type qrcode from 'qrcode-generator';

declare global {
  interface CompanyPhoto {
    key?: string;
    src: string;
    title: string;
    sub: string;
    category: string;
    accent: string;
    pos?: string;
  }
  interface Window {
    jspdf: { jsPDF: typeof jsPDF };
    qrcode: typeof qrcode;
    companyPhotos?: CompanyPhoto[];
    legacyReady?: boolean;
    openPhotoLightbox: (index: number) => void;
  }
}
