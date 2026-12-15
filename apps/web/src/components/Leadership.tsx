import { inline } from '../legacy/inline';

export default function Leadership() {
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
              <button
                type="button"
                onClick={inline("setGalleryTab('ALL')")}
                data-gtab="ALL"
                className="gtab-btn px-3.5 py-2 rounded-xl text-xs font-extrabold bg-cwBlue text-white transition"
              >
                {' All Photos (9) '}
              </button>
              <button
                type="button"
                onClick={inline("setGalleryTab('Workspace & Library')")}
                data-gtab={'Workspace & Library'}
                className="gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Workspace & Library (1) '}
              </button>
              <button
                type="button"
                onClick={inline("setGalleryTab('Lounges & Stairs')")}
                data-gtab={'Lounges & Stairs'}
                className="gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Lounges & Stairs (3) '}
              </button>
              <button
                type="button"
                onClick={inline("setGalleryTab('Team & Leadership')")}
                data-gtab={'Team & Leadership'}
                className="gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Team & Leadership (2) '}
              </button>
              <button
                type="button"
                onClick={inline("setGalleryTab('Team at Work')")}
                data-gtab="Team at Work"
                className="gtab-btn px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
              >
                {' Team at Work (3) '}
              </button>
            </div>
          </div>
          <div id="company-gallery-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" />
        </div>
      </div>
    </section>
  );
}
