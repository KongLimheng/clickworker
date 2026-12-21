import { Link } from 'react-router-dom';

import { inline } from '../legacy/inline';
import { ROUTES } from '../routes/paths';

export default function EmployerTopBanner() {
  return (
    <div
      id="employer-top-banner"
      className="hidden bg-gradient-to-r from-cwNavy via-cwNavy to-cwBlueDark text-white border-b border-slate-700"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            id="employer-banner-logo"
            className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden shrink-0 text-lg"
          >
            <i className="fa-solid fa-building-shield" />
          </div>
          <div className="min-w-0">
            <div
              id="employer-banner-name"
              className="text-[11px] font-bold uppercase tracking-wider text-blue-200 truncate"
            >
              Employer HR
            </div>
            <h2
              className="font-display font-extrabold text-base sm:text-xl leading-snug"
              data-i18n="emp_banner"
            >
              {"Manage Your Candidate's Talents Anywhere at Any Time"}
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <Link
            to={ROUTES.ats}
            className="px-3.5 py-2 rounded-xl bg-white text-cwNavy hover:bg-blue-50 transition"
          >
            <i className="fa-solid fa-table-columns" />
            {' Hiring Pipeline'}
          </Link>
          <button
            type="button"
            onClick={inline('openEmployerProfile()')}
            className="px-3.5 py-2 rounded-xl bg-white text-cwNavy hover:bg-slate-100 transition"
          >
            <i className="fa-solid fa-building-user" />
            {' Company profile'}
          </button>
          <Link
            to={ROUTES.talent}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 transition"
          >
            <i className="fa-solid fa-users" /> <span data-i18n="nav_talent">Job Seeker</span>
          </Link>
          <button
            type="button"
            data-post-job=""
            onClick={inline('openPostJobModal()')}
            className="px-3.5 py-2 rounded-xl bg-cwRed hover:bg-cwRedDark transition"
          >
            <i className="fa-solid fa-plus" />
            {' Post a Job'}
          </button>
        </div>
      </div>
    </div>
  );
}
