/**
 * Company gallery photos, canvas fallback generator, lightbox state, and
 * legacy globals. Replaces legacy public/legacy/features/company-gallery.js
 * and public/legacy/features/photo-lightbox.js while keeping window globals
 * available for any remaining classic scripts.
 */
export interface GalleryPhoto {
  key: string;
  src: string;
  title: string;
  sub: string;
  category: string;
  accent: string;
  pos: '' | 'top' | 'center';
}

export interface GalleryTab {
  value: string;
  label: string;
  count: number;
}

export interface LightboxState {
  open: boolean;
  index: number;
}

export const PHOTO_SRC: Readonly<Record<string, string>> = {
  meeting_library: 'assets/photos/meeting-library.jpg',
  mezzanine_lounge: 'assets/photos/mezzanine-lounge.jpg',
  mezzanine_seating: 'assets/photos/mezzanine-seating.jpg',
  staircase_lounge: 'assets/photos/staircase-lounge.jpg',
  team_portrait: 'assets/photos/team-portrait.jpg',
  desk_workstation: 'assets/photos/desk-workstation.jpg',
  desk_work: 'assets/photos/desk-work.jpg',
  team_review: 'assets/photos/team-review.jpg',
  smart_hub: 'assets/photos/smart-hub.jpg',
};

export const COMPANY_PHOTOS: readonly GalleryPhoto[] = [
  {
    key: 'meeting_library',
    src: PHOTO_SRC.meeting_library,
    title: 'Meeting & Library Table Space',
    sub: 'Wood table, patchwork chairs & bookshelves • #ClickWorker',
    category: 'Workspace & Library',
    accent: '#0066CC',
    pos: '',
  },
  {
    key: 'mezzanine_lounge',
    src: PHOTO_SRC.mezzanine_lounge,
    title: 'Mezzanine Lounge & Courtyard View',
    sub: 'Sectional sofa, lounge chairs & balcony railing',
    category: 'Lounges & Stairs',
    accent: '#0F172A',
    pos: '',
  },
  {
    key: 'mezzanine_seating',
    src: PHOTO_SRC.mezzanine_seating,
    title: 'Upper Mezzanine Seating Area',
    sub: 'White round tables, patchwork chairs & wall organizer',
    category: 'Lounges & Stairs',
    accent: '#0066CC',
    pos: '',
  },
  {
    key: 'staircase_lounge',
    src: PHOTO_SRC.staircase_lounge,
    title: 'Staircase & Indoor Greenery Lounge',
    sub: 'Dark steel stairs, pothos plant & comfortable sofa',
    category: 'Lounges & Stairs',
    accent: '#059669',
    pos: '',
  },
  {
    key: 'team_portrait',
    src: PHOTO_SRC.team_portrait,
    title: 'Co-Founders & Team Portrait in Office',
    sub: 'Two team members in white & red polos beside bookshelf',
    category: 'Team & Leadership',
    accent: '#E60000',
    pos: 'top',
  },
  {
    key: 'desk_workstation',
    src: PHOTO_SRC.desk_workstation,
    title: 'Recruitment Team Workstation',
    sub: 'Dual-monitor desk beside the geometric steel window partition',
    category: 'Team at Work',
    accent: '#0066CC',
    pos: 'top',
  },
  {
    key: 'desk_work',
    src: PHOTO_SRC.desk_work,
    title: 'Focused Desk Work Session',
    sub: 'Team working on laptops beside the team photo wall',
    category: 'Team at Work',
    accent: '#059669',
    pos: 'center',
  },
  {
    key: 'team_review',
    src: PHOTO_SRC.team_review,
    title: 'Candidate Review & Team Check-in',
    sub: 'Colleagues gathered around the main desk to review work',
    category: 'Team at Work',
    accent: '#E60000',
    pos: 'top',
  },
  {
    key: 'smart_hub',
    src: PHOTO_SRC.smart_hub,
    title: 'Clickworker Smart Recruitment Hub',
    sub: 'AI-generated concept illustration • Smart Recruitment & Cloud ATS',
    category: 'Team & Leadership',
    accent: '#0F172A',
    pos: 'center',
  },
];

const CATEGORY_ORDER = [
  'Workspace & Library',
  'Lounges & Stairs',
  'Team & Leadership',
  'Team at Work',
] as const;

export const GALLERY_TABS: readonly GalleryTab[] = [
  { value: 'ALL', label: 'All Photos', count: COMPANY_PHOTOS.length },
  ...CATEGORY_ORDER.map((category) => ({
    value: category,
    label: category,
    count: COMPANY_PHOTOS.filter((photo) => photo.category === category).length,
  })),
];

/** Filters gallery photos by tab value; 'ALL' returns every photo. */
export function filterGalleryPhotos(tab: string): readonly GalleryPhoto[] {
  if (tab === 'ALL') return COMPANY_PHOTOS;
  return COMPANY_PHOTOS.filter((photo) => photo.category === tab);
}

/** Finds a photo's global index by source path, or -1 if absent. */
export function findPhotoIndexBySrc(src: string | null): number {
  if (!src) return -1;
  return COMPANY_PHOTOS.findIndex((photo) => photo.src === src);
}

/** Matches legacy bounds check: out-of-range indices reset to 0. */
export function clampLightboxIndex(index: number, count = COMPANY_PHOTOS.length): number {
  if (count <= 0 || !Number.isFinite(index) || index < 0 || index >= count) return 0;
  return Math.trunc(index);
}

/** Wraps lightbox navigation cleanly in either direction. */
export function stepLightboxIndex(current: number, direction: number, count = COMPANY_PHOTOS.length): number {
  if (count <= 0) return 0;
  return (((current + direction) % count) + count) % count;
}

/** Generates a branded canvas PNG fallback when an office photo fails to load. */
export function createFallbackDataUri(label: string, accentHex = '#0066CC'): string {
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const grad = ctx.createLinearGradient(0, 0, 800, 600);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, accentHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 600);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(680, 120, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E60000';
    ctx.fillRect(60, 190, 150, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('#CLICKWORKER', 74, 213);

    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('Clickworker Co., Ltd.', 60, 275);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '22px sans-serif';
    ctx.fillText(label.slice(0, 56), 60, 325);

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/** Attaches a one-shot image error handler that swaps in a canvas fallback. */
export function attachImageFallback(
  imgEl: HTMLImageElement | null,
  label = 'Clickworker Office',
  accentHex = '#0066CC',
): void {
  if (!imgEl) return;
  const onImgError = () => {
    imgEl.removeEventListener('error', onImgError);
    const fallbackUrl = createFallbackDataUri(label || 'Clickworker Office', accentHex);
    if (fallbackUrl) {
      imgEl.src = fallbackUrl;
    }
  };
  imgEl.addEventListener('error', onImgError);
}

let activeGalleryTab = 'ALL';
const galleryTabListeners = new Set<() => void>();

export function getGalleryTab(): string {
  return activeGalleryTab;
}

export function subscribeGalleryTab(listener: () => void): () => void {
  galleryTabListeners.add(listener);
  return () => {
    galleryTabListeners.delete(listener);
  };
}

export function setGalleryTab(tab: string): void {
  const next = GALLERY_TABS.some((item) => item.value === tab) ? tab : 'ALL';
  if (next === activeGalleryTab) return;
  activeGalleryTab = next;
  for (const listener of galleryTabListeners) listener();
}

let lightboxState: LightboxState = { open: false, index: 0 };
const lightboxListeners = new Set<() => void>();

function emitLightbox(): void {
  for (const listener of lightboxListeners) listener();
}

export function getLightboxState(): LightboxState {
  return lightboxState;
}

export function subscribeLightbox(listener: () => void): () => void {
  lightboxListeners.add(listener);
  return () => {
    lightboxListeners.delete(listener);
  };
}

export function openPhotoLightbox(index: number): void {
  lightboxState = { open: true, index: clampLightboxIndex(index) };
  emitLightbox();
}

export function stepLightbox(direction: number): void {
  lightboxState = {
    open: true,
    index: stepLightboxIndex(lightboxState.index, direction),
  };
  emitLightbox();
}

export function closePhotoLightbox(): void {
  if (!lightboxState.open) return;
  lightboxState = { ...lightboxState, open: false };
  emitLightbox();
}

/** Compatibility no-op: React owns #company-gallery-grid rendering. */
export function renderCompanyGallery(): void {}

/** Installs legacy gallery and lightbox globals before classic scripts load. */
export function installLegacyGalleryHelpers(): void {
  if (typeof window === 'undefined') return;
  window.PHOTO_SRC = PHOTO_SRC;
  window.companyPhotos = [...COMPANY_PHOTOS];
  window.attachImageFallback = attachImageFallback;
  window.setGalleryTab = setGalleryTab;
  window.renderCompanyGallery = renderCompanyGallery;
  window.openPhotoLightbox = openPhotoLightbox;
  window.stepLightbox = stepLightbox;
  window.closePhotoLightbox = closePhotoLightbox;
}
