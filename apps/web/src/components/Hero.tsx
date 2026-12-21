import HeroSlider from './HeroSlider';
import { setFilter, setSearchQuery } from '../jobs/store';
import { useJobsShallowSelector } from '../state/hooks';

export default function Hero() {
  const filters = useJobsShallowSelector((jobs) => ({
    q: jobs.filters.q,
    location: jobs.filters.location,
    type: jobs.filters.type,
  }));
  return (
    <section id="hero" className="relative overflow-hidden hero-tech border-b border-slate-800">
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-cwBlue/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-32 -left-24 w-72 h-72 bg-cwRed/15 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-sky-200 text-xs sm:text-sm font-bold mb-5 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-cwRed animate-ping" />
              <span data-i18n="hero_badge">
                {'Clickworker Co., Ltd. • Technical Recruitment & Cloud ATS'}
              </span>
            </div>
            <h1
              className="font-display font-extrabold text-3xl sm:text-5xl text-white tracking-tight leading-tight mb-4 focus:outline-none"
              data-i18n="hero_title"
              data-route-heading
              tabIndex={-1}
            >
              {' Smart Technical Recruitment & Flexible Career Matching '}
            </h1>
            <p
              className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed mb-7"
              data-i18n="hero_subtitle"
            >
              {' Clickworker Co., Ltd. ('}
              <span className="font-bold text-sky-300">#ClickWorker</span>
              {
                ') connects human resources with the right opportunities nationwide through AI-driven skill measurement, cloud Applicant Tracking Systems (ATS), and flexible full-time, part-time, and freelance careers. '
              }
            </p>
            <div className="bg-white p-3 rounded-2xl shadow-xl border border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 relative flex items-center">
                  <i className="fa-solid fa-magnifying-glass text-slate-400 text-xs absolute left-3.5" />
                  <input
                    type="text"
                    id="hero-search-input"
                    value={filters.q}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Job title, skill, or keyword..."
                    data-i18n-placeholder="hero_search_placeholder"
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue focus:bg-white transition"
                  />
                </div>
                <div className="sm:col-span-3 relative flex items-center">
                  <i className="fa-solid fa-location-dot text-cwRed text-xs absolute left-3.5" />
                  <select
                    id="hero-location-select"
                    value={filters.location}
                    onChange={(event) => setFilter('location', event.target.value)}
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue focus:bg-white transition appearance-none"
                  >
                    <option value="ALL" data-i18n="loc_all">
                      All Cambodia
                    </option>
                    <option value="Phnom Penh">Phnom Penh (ភ្នំពេញ)</option>
                    <option value="Siem Reap">Siem Reap (សៀមរាប)</option>
                    <option value="Sihanoukville">Sihanoukville (ព្រះសីហនុ)</option>
                    <option value="Remote">Remote / Online</option>
                  </select>
                </div>
                <div className="sm:col-span-2 relative flex items-center">
                  <i className="fa-solid fa-clock text-cwBlue text-xs absolute left-3" />
                  <select
                    id="hero-type-select"
                    value={filters.type}
                    onChange={(event) => setFilter('type', event.target.value)}
                    className="w-full pl-8 pr-2 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue focus:bg-white transition appearance-none"
                  >
                    <option value="ALL" data-i18n="type_all">
                      All Types
                    </option>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Freelance">Freelance</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <a
                    href="#jobs"
                    className="w-full h-full py-3 px-3 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transition"
                  >
                    <span data-i18n="hero_search_btn">Find Jobs</span>
                    <i className="fa-solid fa-arrow-right text-xs" />
                  </a>
                </div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <HeroSlider />
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          <div className="bg-white/95 p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-cloud" />
            </div>
            <div>
              <div
                className="font-display font-extrabold text-base sm:text-lg text-cwNavy"
                data-i18n="stat_1_title"
              >
                Cloud-Based ATS
              </div>
              <div className="text-xs text-slate-500" data-i18n="stat_1_sub">
                {'Progressive Web & App'}
              </div>
            </div>
          </div>
          <div className="bg-white/95 p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-xl bg-cwRedLight text-cwRed flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-microchip" />
            </div>
            <div>
              <div
                className="font-display font-extrabold text-base sm:text-lg text-cwNavy"
                data-i18n="stat_2_title"
              >
                AI Skill Matching
              </div>
              <div className="text-xs text-slate-500" data-i18n="stat_2_sub">
                Accurate Talent Fit
              </div>
            </div>
          </div>
          <div className="bg-white/95 p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-bolt" />
            </div>
            <div>
              <div
                className="font-display font-extrabold text-base sm:text-lg text-cwNavy"
                data-i18n="stat_3_title"
              >
                {'< 15 Min Setup'}
              </div>
              <div className="text-xs text-slate-500" data-i18n="stat_3_sub">
                Instant Hiring Pipeline
              </div>
            </div>
          </div>
          <div className="bg-white/95 p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-xl bg-cwRedLight text-cwRed flex items-center justify-center text-lg shrink-0">
              <i className="fa-solid fa-earth-asia" />
            </div>
            <div>
              <div
                className="font-display font-extrabold text-base sm:text-lg text-cwNavy"
                data-i18n="stat_4_title"
              >
                Nationwide Network
              </div>
              <div className="text-xs text-slate-500" data-i18n="stat_4_sub">
                {'Cambodia & Global'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
