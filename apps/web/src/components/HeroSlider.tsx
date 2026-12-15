import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';

const AUTO_MS = 4500;
const PAUSE_MS = 6000;

/** Photos come from the legacy company gallery once its scripts have loaded. */
function useCompanyPhotos() {
  const [photos, setPhotos] = useState<CompanyPhoto[]>([]);
  useEffect(() => {
    const read = () => setPhotos([...(window.companyPhotos ?? [])]);
    if (window.legacyReady) read();
    window.addEventListener('legacy-ready', read);
    return () => window.removeEventListener('legacy-ready', read);
  }, []);
  return photos;
}

export default function HeroSlider() {
  const photos = useCompanyPhotos();
  const [index, setIndex] = useState(0);
  const holdUntil = useRef(0);
  const hovering = useRef(false);
  const touchX = useRef<number | null>(null);
  const count = photos.length;

  const show = useCallback(
    (next: number) => {
      if (count) setIndex(((next % count) + count) % count);
    },
    [count],
  );

  const choose = (next: number) => {
    holdUntil.current = Date.now() + PAUSE_MS;
    show(next);
  };

  useEffect(() => {
    if (!count || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (!hovering.current && !document.hidden && Date.now() >= holdUntil.current) {
        setIndex((i) => (i + 1) % count);
      }
    }, AUTO_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  const onTouchEnd = (e: TouchEvent) => {
    if (touchX.current !== null) {
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 40) choose(index + (dx < 0 ? 1 : -1));
    }
    touchX.current = null;
  };

  const photo = photos[index];
  const thumbs = count ? [1, 2].map((k) => (index + k) % count) : [];

  return (
    <div
      id="hero-slider"
      className="bg-white p-2.5 sm:p-3 rounded-3xl shadow-xl border border-slate-200 space-y-2.5 sm:space-y-3"
      role="region"
      aria-roledescription="carousel"
      aria-label="Clickworker office and team photos"
      onMouseEnter={() => (hovering.current = true)}
      onMouseLeave={() => (hovering.current = false)}
    >
      <div
        id="hero-stage"
        className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-100 cursor-pointer select-none"
        onClick={() => window.openPhotoLightbox(index)}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={onTouchEnd}
      >
        {photos.map((p, i) => (
          <img
            key={i}
            src={p.src}
            alt={`${p.title} — ${p.sub}`}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
              p.pos === 'top' ? 'object-top' : 'object-center'
            } ${i === index ? '' : 'opacity-0'}`}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-cwNavy/90 via-cwNavy/40 to-transparent p-3 sm:p-4 pt-12 text-white">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-block max-w-full truncate text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-cwRed text-white">
                {photo?.category ?? '#ClickWorker'}
              </span>
              <p className="font-display font-bold text-xs sm:text-sm mt-1 truncate">
                {photo?.title ?? 'Clickworker Co., Ltd. • Phnom Penh Hub'}
              </p>
            </div>
            <a
              href="#leadership"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-2xs text-[11px] sm:text-xs font-bold transition"
            >
              View Gallery
            </a>
          </div>
        </div>
        {([-1, 1] as const).map((step) => (
          <button
            key={step}
            type="button"
            aria-label={step < 0 ? 'Previous photo' : 'Next photo'}
            onClick={(e) => {
              e.stopPropagation();
              choose(index + step);
            }}
            className={`absolute ${step < 0 ? 'left-2' : 'right-2'} top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur-2xs`}
          >
            <i className={`fa-solid ${step < 0 ? 'fa-chevron-left' : 'fa-chevron-right'} text-xs`} />
          </button>
        ))}
        {count > 0 && (
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/40 text-white text-[10px] font-bold">
            {index + 1} / {count}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {thumbs.map((j, k) => (
          <button
            key={j}
            type="button"
            onClick={() => choose(j)}
            aria-label={`Show ${photos[j].title}`}
            className={`relative rounded-xl overflow-hidden aspect-[16/10] bg-slate-100 text-left ${
              k === 1 ? 'hidden min-[420px]:block' : ''
            }`}
          >
            <img
              src={photos[j].src}
              alt=""
              loading="lazy"
              className={`w-full h-full object-cover ${photos[j].pos === 'top' ? 'object-top' : ''}`}
            />
            <span className="absolute bottom-1.5 left-1.5 right-1.5 truncate px-2 py-0.5 rounded-md bg-cwNavy/80 text-white text-[10px] font-semibold">
              {photos[j].title}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-center gap-1.5 flex-wrap pb-0.5">
        {photos.map((_, d) => (
          <button
            key={d}
            type="button"
            onClick={() => choose(d)}
            aria-label={`Photo ${d + 1}`}
            className={`h-2 rounded-full transition-all ${d === index ? 'w-6 bg-cwRed' : 'w-2 bg-slate-300 hover:bg-slate-400'}`}
          />
        ))}
      </div>
    </div>
  );
}
