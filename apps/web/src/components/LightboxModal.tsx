import { useEffect, useState, useSyncExternalStore } from 'react';

import {
  clampLightboxIndex,
  closePhotoLightbox,
  COMPANY_PHOTOS,
  createFallbackDataUri,
  getLightboxState,
  stepLightbox,
  subscribeLightbox,
} from '../ui/gallery';

export default function LightboxModal() {
  const state = useSyncExternalStore(subscribeLightbox, getLightboxState, getLightboxState);
  const index = clampLightboxIndex(state.index);
  const item = COMPANY_PHOTOS[index];
  const [fallbackFor, setFallbackFor] = useState<{ src: string; dataUri: string } | null>(null);

  useEffect(() => {
    if (!state.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePhotoLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.open]);

  const imgSrc = item && fallbackFor?.src === item.src ? fallbackFor.dataUri : (item?.src ?? undefined);

  return (
    <div
      id="lightbox-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      aria-hidden={!state.open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closePhotoLightbox();
      }}
      className={`fixed inset-0 z-50 ${state.open ? 'flex' : 'hidden'} items-center justify-center bg-slate-950/90 backdrop-blur-xs p-4`}
    >
      <div className="max-w-4xl w-full bg-cwNavy rounded-3xl overflow-hidden border border-slate-700 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 text-white gap-3">
          <div className="min-w-0">
            <div id="lightbox-title" className="font-display font-bold text-sm sm:text-base truncate">
              {item ? item.title : 'Clickworker Office'}
            </div>
            <div id="lightbox-sub" className="text-xs text-slate-400 truncate">
              {item ? item.sub : 'Clickworker Co., Ltd.'}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span id="lightbox-counter" className="text-xs font-bold text-slate-400 mr-1">
              {`${index + 1} / ${COMPANY_PHOTOS.length}`}
            </span>
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
              title="Previous Photo"
              aria-label="Previous Photo"
            >
              <i className="fa-solid fa-chevron-left text-xs" />
            </button>
            <button
              type="button"
              onClick={() => stepLightbox(1)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
              title="Next Photo"
              aria-label="Next Photo"
            >
              <i className="fa-solid fa-chevron-right text-xs" />
            </button>
            <button
              type="button"
              onClick={closePhotoLightbox}
              className="w-9 h-9 rounded-xl bg-cwRed hover:bg-cwRedDark flex items-center justify-center text-white transition"
              title="Close"
              aria-label="Close"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        </div>
        <div className="bg-black flex items-center justify-center max-h-[75vh] overflow-hidden">
          <img
            id="lightbox-img"
            src={imgSrc}
            alt={item ? `${item.title} — ${item.sub}` : 'Enlarged Clickworker company photo'}
            onError={() => {
              if (!item || fallbackFor?.src === item.src) return;
              const dataUri = createFallbackDataUri(item.title, item.accent);
              if (dataUri) setFallbackFor({ src: item.src, dataUri });
            }}
            className="max-h-[75vh] w-auto object-contain"
          />
        </div>
      </div>
    </div>
  );
}
