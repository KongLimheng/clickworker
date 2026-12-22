/** Legacy UI helper globals installed by the typed ui modules. */
export {};

declare global {
  interface Window {
    toggleMobileMenu?: () => void;
    PHOTO_SRC?: Readonly<Record<string, string>>;
    attachImageFallback?: (imgEl: HTMLImageElement | null, label?: string, accentHex?: string) => void;
    setGalleryTab?: (tab: string) => void;
    renderCompanyGallery?: () => void;
    stepLightbox?: (direction: number) => void;
    closePhotoLightbox?: () => void;
  }
}
