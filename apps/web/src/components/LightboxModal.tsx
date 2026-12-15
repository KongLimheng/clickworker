import { inline } from '../legacy/inline';

export default function LightboxModal() {
  return (
    <div
      id="lightbox-modal"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/90 backdrop-blur-xs p-4"
    >
      <div className="max-w-4xl w-full bg-cwNavy rounded-3xl overflow-hidden border border-slate-700 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 text-white gap-3">
          <div className="min-w-0">
            <div id="lightbox-title" className="font-display font-bold text-sm sm:text-base truncate">
              Clickworker Office
            </div>
            <div id="lightbox-sub" className="text-xs text-slate-400 truncate">
              Clickworker Co., Ltd.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span id="lightbox-counter" className="text-xs font-bold text-slate-400 mr-1">
              1 / 11
            </span>
            <button
              type="button"
              onClick={inline('stepLightbox(-1)')}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
              title="Previous Photo"
            >
              <i className="fa-solid fa-chevron-left text-xs" />
            </button>
            <button
              type="button"
              onClick={inline('stepLightbox(1)')}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
              title="Next Photo"
            >
              <i className="fa-solid fa-chevron-right text-xs" />
            </button>
            <button
              type="button"
              onClick={inline('closePhotoLightbox()')}
              className="w-9 h-9 rounded-xl bg-cwRed hover:bg-cwRedDark flex items-center justify-center text-white transition"
              title="Close"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        </div>
        <div className="bg-black flex items-center justify-center max-h-[75vh] overflow-hidden">
          <img
            id="lightbox-img"
            alt="Enlarged Clickworker company photo"
            className="max-h-[75vh] w-auto object-contain"
          />
        </div>
      </div>
    </div>
  );
}
