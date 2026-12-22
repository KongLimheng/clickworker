import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  attachImageFallback,
  clampLightboxIndex,
  closePhotoLightbox,
  COMPANY_PHOTOS,
  createFallbackDataUri,
  filterGalleryPhotos,
  findPhotoIndexBySrc,
  GALLERY_TABS,
  getGalleryTab,
  getLightboxState,
  installLegacyGalleryHelpers,
  openPhotoLightbox,
  PHOTO_SRC,
  setGalleryTab,
  stepLightbox,
  stepLightboxIndex,
  subscribeGalleryTab,
  subscribeLightbox,
} from './gallery';

afterEach(() => {
  vi.unstubAllGlobals();
  closePhotoLightbox();
  setGalleryTab('ALL');
});

describe('gallery data and filtering', () => {
  it('defines matching tab counts for all 9 company photos', () => {
    expect(COMPANY_PHOTOS).toHaveLength(9);
    expect(GALLERY_TABS.map((tab) => [tab.value, tab.count])).toEqual([
      ['ALL', 9],
      ['Workspace & Library', 1],
      ['Lounges & Stairs', 3],
      ['Team & Leadership', 2],
      ['Team at Work', 3],
    ]);
  });

  it('points every PHOTO_SRC entry at a real asset under public/', () => {
    const publicDir = path.resolve(import.meta.dirname, '../../public');
    for (const [key, src] of Object.entries(PHOTO_SRC)) {
      const fullPath = path.join(publicDir, src);
      expect(fs.existsSync(fullPath), `${key} -> ${src} missing`).toBe(true);
    }
  });

  it('filters photos by category and returns all photos for ALL', () => {
    expect(filterGalleryPhotos('ALL')).toHaveLength(9);
    expect(filterGalleryPhotos('Lounges & Stairs').map((p) => p.key)).toEqual([
      'mezzanine_lounge',
      'mezzanine_seating',
      'staircase_lounge',
    ]);
    expect(filterGalleryPhotos('Unknown Category')).toEqual([]);
  });

  it('finds a photo index by src path', () => {
    expect(findPhotoIndexBySrc(PHOTO_SRC.team_portrait)).toBe(4);
    expect(findPhotoIndexBySrc('assets/photos/missing.jpg')).toBe(-1);
    expect(findPhotoIndexBySrc(null)).toBe(-1);
  });

  it('tracks active gallery tab and falls back to ALL for unknown values', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeGalleryTab(listener);

    setGalleryTab('Team at Work');
    expect(getGalleryTab()).toBe('Team at Work');
    expect(listener).toHaveBeenCalledTimes(1);

    setGalleryTab('Invalid');
    expect(getGalleryTab()).toBe('ALL');
    expect(listener).toHaveBeenCalledTimes(2);

    setGalleryTab('ALL');
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});

describe('lightbox indexing and state', () => {
  it('clamps out-of-range indices to 0', () => {
    expect(clampLightboxIndex(-1)).toBe(0);
    expect(clampLightboxIndex(9)).toBe(0);
    expect(clampLightboxIndex(Number.NaN)).toBe(0);
    expect(clampLightboxIndex(3)).toBe(3);
  });

  it('wraps step navigation in both directions', () => {
    expect(stepLightboxIndex(0, -1, 9)).toBe(8);
    expect(stepLightboxIndex(8, 1, 9)).toBe(0);
    expect(stepLightboxIndex(2, 1, 9)).toBe(3);
    expect(stepLightboxIndex(0, 1, 0)).toBe(0);
  });

  it('opens, steps, closes and notifies subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLightbox(listener);

    openPhotoLightbox(2);
    expect(getLightboxState()).toEqual({ open: true, index: 2 });

    stepLightbox(-1);
    expect(getLightboxState()).toEqual({ open: true, index: 1 });

    openPhotoLightbox(99);
    expect(getLightboxState()).toEqual({ open: true, index: 0 });

    stepLightbox(-1);
    expect(getLightboxState()).toEqual({ open: true, index: 8 });

    closePhotoLightbox();
    expect(getLightboxState()).toEqual({ open: false, index: 8 });
    expect(listener).toHaveBeenCalledTimes(5);

    closePhotoLightbox();
    expect(listener).toHaveBeenCalledTimes(5);
    unsubscribe();
  });
});

describe('image fallback and legacy globals', () => {
  it('returns an empty string when document is unavailable', () => {
    vi.stubGlobal('document', undefined);
    expect(createFallbackDataUri('Office')).toBe('');
  });

  it('builds a data URI via canvas and swaps img src once on error', () => {
    const ctx = {
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      font: '',
      fillText: vi.fn(),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL: vi.fn(() => 'data:image/png;base64,abc'),
    };
    vi.stubGlobal('document', { createElement: vi.fn(() => canvas) });

    let errorHandler: (() => void) | undefined;
    const imgEl = {
      src: 'assets/photos/broken.jpg',
      addEventListener: vi.fn((event: string, handler: () => void) => {
        if (event === 'error') errorHandler = handler;
      }),
      removeEventListener: vi.fn(),
    } as unknown as HTMLImageElement;

    attachImageFallback(imgEl, 'Meeting Space', '#0066CC');
    expect(errorHandler).toBeDefined();
    errorHandler?.();

    expect(imgEl.removeEventListener).toHaveBeenCalledWith('error', errorHandler);
    expect(imgEl.src).toBe('data:image/png;base64,abc');
  });

  it('installs legacy gallery and lightbox globals on window', () => {
    const win: Record<string, unknown> = {};
    vi.stubGlobal('window', win);

    installLegacyGalleryHelpers();

    expect(win.PHOTO_SRC).toBe(PHOTO_SRC);
    expect(win.companyPhotos).toEqual(COMPANY_PHOTOS);
    expect(win.attachImageFallback).toBe(attachImageFallback);
    expect(win.setGalleryTab).toBe(setGalleryTab);
    expect(win.openPhotoLightbox).toBe(openPhotoLightbox);
    expect(win.stepLightbox).toBe(stepLightbox);
    expect(win.closePhotoLightbox).toBe(closePhotoLightbox);
  });
});
