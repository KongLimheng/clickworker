import { useState, useSyncExternalStore } from 'react';

import {
  createFallbackDataUri,
  filterGalleryPhotos,
  findPhotoIndexBySrc,
  GALLERY_TABS,
  getGalleryTab,
  openPhotoLightbox,
  setGalleryTab,
  subscribeGalleryTab,
  type GalleryPhoto,
} from '../ui/gallery';

function GalleryCard({ photo }: { photo: GalleryPhoto }) {
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);
  const globalIdx = findPhotoIndexBySrc(photo.src);
  const isPortrait = photo.pos === 'top';
  const open = () => openPhotoLightbox(globalIdx);

  return (
    <figure
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="group cursor-pointer bg-slate-50 rounded-2xl overflow-hidden border border-slate-200 hover:border-cwBlue shadow-2xs hover:shadow-lg transition flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-cwBlue"
    >
      <div className="aspect-[4/3] overflow-hidden bg-slate-100 relative">
        <img
          src={fallbackSrc ?? photo.src}
          alt={`${photo.title} — ${photo.sub}`}
          onError={() => {
            if (fallbackSrc) return;
            const next = createFallbackDataUri(photo.title || 'Clickworker Office', photo.accent);
            if (next) setFallbackSrc(next);
          }}
          className={`gallery-photo-img w-full h-full object-cover ${isPortrait ? 'object-top' : 'object-center'} group-hover:scale-105 transition duration-500`}
        />
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-cwNavy/75 backdrop-blur-2xs text-white text-[10px] font-bold">
          {photo.category}
        </span>
      </div>
      <figcaption className="p-4 flex items-center justify-between gap-2 bg-white border-t border-slate-100">
        <div>
          <div className="font-display font-bold text-sm text-cwNavy">{photo.title}</div>
          <div className="text-xs text-slate-500 mt-0.5">{photo.sub}</div>
        </div>
        <i className="fa-solid fa-expand text-slate-400 group-hover:text-cwBlue text-xs shrink-0" />
      </figcaption>
    </figure>
  );
}

export default function Leadership() {
  const activeTab = useSyncExternalStore(subscribeGalleryTab, getGalleryTab, getGalleryTab);
  const filteredPhotos = filterGalleryPhotos(activeTab);

  return (
    <section id="leadership" className="py-16 sm:py-20 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-cwBlueLight/60 border border-blue-200 rounded-3xl p-6 sm:p-10 mb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white text-cwBlue text-xs font-extrabold border border-blue-200">
                {' ចក្ខុវិស័យ និង បេសកកម្ម • Vision & Mission '}
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-cwNavy leading-tight">
                <i className="fa-solid fa-bullseye h-icon" aria-hidden="true" />
                <span data-i18n="vision_title">
                  Matching Human Resources to the Right Opportunities Nationwide
                </span>
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed" data-i18n="vision_desc">
                {' Our vision at '}
                <strong>Clickworker Co., Ltd.</strong>
                {
                  ' is to match human resources with the right opportunities across the entire country. We realize this vision by building software that delivers the most accurate measurement of employee skills. '
                }
              </p>
            </div>
            <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-blue-100 shadow-2xs space-y-3">
              <div className="text-xs font-extrabold text-cwRed uppercase tracking-wider">
                ចក្ខុវិស័យ (Khmer Vision)
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {
                  ' «ចក្ខុវិស័យរបស់យើង គឺដើម្បីផ្គូរផ្គងធនធានមនុស្សឱ្យស្របទៅនឹងឱកាសដ៏ត្រឹមត្រូវក្នុងវិស័យការងារនៅទូទាំងប្រទេស តាមរយៈការបង្កើតកម្មវិធីដែលផ្តល់នូវរង្វាស់ត្រឹមត្រូវបំផុតនៃជំនាញរបស់បុគ្គលិក។» '
                }
              </p>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Clickworker Co., Ltd.</span>
                <span className="font-bold text-cwBlue">www.clickworker.com.kh</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mb-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span
                className="text-xs font-extrabold uppercase tracking-wider text-cwBlue"
                data-i18n="gallery_eyebrow"
              >
                {' Inside #ClickWorker • វិចារណកថាបរិយាកាសការិយាល័យ '}
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-cwNavy mt-1">
                <i className="fa-solid fa-images h-icon" aria-hidden="true" />
                <span data-i18n="gallery_title">{'Clickworker Office Interior & Team Gallery'}</span>
              </h2>
              <p className="text-slate-600 text-sm sm:text-base mt-1.5 max-w-2xl" data-i18n="gallery_desc">
                {
                  ' A bright industrial-loft workspace in Phnom Penh designed for collaborative team sessions, learning, and relaxed lifestyle moments. '
                }
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2" id="gallery-tabs">
              {GALLERY_TABS.map((tab) => {
                const isActive = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setGalleryTab(tab.value)}
                    data-gtab={tab.value}
                    aria-pressed={isActive}
                    className={
                      isActive
                        ? 'gtab-btn px-3.5 py-2 rounded-xl text-xs font-extrabold bg-cwBlue text-white transition'
                        : 'gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition'
                    }
                  >
                    {` ${tab.label} (${tab.count}) `}
                  </button>
                );
              })}
            </div>
          </div>
          <div id="company-gallery-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPhotos.map((photo) => (
              <GalleryCard key={photo.key} photo={photo} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
