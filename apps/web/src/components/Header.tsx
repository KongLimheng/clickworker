import { Link, useLocation, useNavigate } from 'react-router-dom';

import { useSession } from '../auth/useSession';
import { inline } from '../legacy/inline';
import { loginPath, ROUTES } from '../routes/paths';

export default function Header() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const goWorkspace = () => {
    if (session.status === 'authenticated' && session.user) {
      const role = session.user.role;
      void navigate(role === 'EMPLOYER' ? ROUTES.ats : role === 'ADMIN' ? ROUTES.admin : ROUTES.portal);
      return;
    }
    void navigate(loginPath(`${location.pathname}${location.search}`));
  };

  const goWorkspaceFromMobile = (event: React.MouseEvent<HTMLButtonElement>) => {
    inline('toggleMobileMenu()')(event);
    goWorkspace();
  };

  const goHome = () => {
    window.DASH?.close?.();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-2">
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={ROUTES.home}
              onClick={goHome}
              className="flex items-center group focus:outline-none shrink-0"
              aria-label="Clickworker Co., Ltd. – Home"
              title="Clickworker Co., Ltd."
            >
              <img
                id="nav-logo"
                alt="ClickWorker – Smart Recruitment • Cloud ATS"
                className="h-10 sm:h-14 w-auto transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
            <button
              id="lang-toggle-btn"
              type="button"
              onClick={inline('toggleLanguage()')}
              role="switch"
              aria-checked="false"
              className="relative flex items-center p-0.5 rounded-full border border-slate-200 bg-slate-100 text-[11px] sm:text-xs font-extrabold shadow-2xs select-none"
              title="Switch Language / ប្តូរភាសា"
            >
              <span
                id="lang-opt-en"
                className="px-2.5 sm:px-3 py-1.5 rounded-full bg-cwBlue text-white shadow-sm transition-all duration-200"
              >
                EN
              </span>
              <span
                id="lang-opt-kh"
                className="px-2.5 sm:px-3 py-1.5 rounded-full text-slate-500 transition-all duration-200"
                style={{ fontFamily: "'Noto Sans Khmer','Inter',sans-serif" } as React.CSSProperties}
              >
                ខ្មែរ
              </span>
            </button>
          </div>
          <nav className="hidden xl:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <Link
              to={ROUTES.jobs}
              className="hover:text-cwBlue transition-colors inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-briefcase text-[13px]" />
              <span data-i18n="nav_jobs">Find Jobs</span>
            </Link>
            <Link
              to={ROUTES.talent}
              className="hover:text-cwBlue transition-colors inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-users text-[13px]" />
              <span data-i18n="nav_talent">Job Seeker</span>
            </Link>
            <Link
              to={ROUTES.howItWorks}
              data-nav-how=""
              className="hover:text-cwBlue transition-colors inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-route text-[13px]" />
              <span data-i18n="nav_how">How It Works</span>
            </Link>
            <Link
              to={ROUTES.pricing}
              className="hover:text-cwBlue transition-colors inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-tags text-[13px]" />
              <span data-i18n="nav_pricing">Pricing</span>
            </Link>
            <Link
              to={ROUTES.ats}
              className="hover:text-cwBlue transition-colors inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-diagram-project text-[13px]" />
              <span data-i18n="nav_ats">Pipeline</span>
            </Link>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              id="nav-workspace-btn"
              type="button"
              onClick={goWorkspace}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cwBlueLight hover:bg-blue-100 text-cwBlue font-semibold text-xs transition"
            >
              <i id="nav-workspace-icon" className="fa-solid fa-briefcase" />
              <span id="nav-workspace-text" className="hidden md:inline" data-i18n="nav_portal">
                My Portal
              </span>
              <span
                id="app-count-badge"
                className="inline-flex items-center justify-center min-w-5 h-5 px-1 text-[11px] font-bold text-white bg-cwRed rounded-full"
              >
                1
              </span>
            </button>
            <div id="desktop-auth-logged-out" className="hidden lg:flex items-center gap-1.5">
              <button
                onClick={inline("openAuthModal('login')")}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:border-cwBlue text-cwNavy hover:text-cwBlue font-bold text-xs transition whitespace-nowrap"
              >
                <i className="fa-solid fa-right-to-bracket mr-1" />
                <span data-i18n="nav_login">Log In</span>
              </button>
              <button
                onClick={inline("openAuthModal('register')")}
                className="px-3 py-2 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-xs shadow-2xs transition whitespace-nowrap"
              >
                <i className="fa-solid fa-user-plus mr-1" />
                <span data-i18n="nav_register">Create Account</span>
              </button>
            </div>
            <div id="desktop-auth-logged-in" className="hidden items-center gap-2 pl-1">
              <button
                type="button"
                id="desktop-user-btn"
                onClick={inline('openRolePortal()')}
                title={'Open my Portal & ATS Status'}
                aria-label="Open my Portal and ATS Status"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-cwBlueLight border border-slate-200 hover:border-cwBlue text-left cursor-pointer transition"
              >
                <div
                  id="desktop-user-avatar"
                  className="w-7 h-7 rounded-lg bg-cwBlue text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0"
                >
                  {' SC '}
                </div>
                <div className="leading-tight max-w-[140px]">
                  <div id="desktop-user-name" className="text-xs font-extrabold text-cwNavy truncate">
                    Sokha Chan
                  </div>
                  <span
                    id="desktop-user-role-badge"
                    className="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-cwBlueLight text-cwBlue"
                  >
                    Job Seeker
                  </span>
                </div>
              </button>
              <button
                onClick={inline('logoutUser()')}
                className="px-2.5 py-2 rounded-xl border border-slate-200 hover:border-cwRed hover:bg-cwRedLight text-slate-600 hover:text-cwRed font-bold text-xs transition whitespace-nowrap"
                title="Log Out"
                aria-label="Log Out"
              >
                <i className="fa-solid fa-right-from-bracket" />
              </button>
            </div>
            <button
              data-new-resume=""
              onClick={inline('openResumeModal()')}
              className="new-resume-hidden hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white font-bold text-xs shadow-2xs transition whitespace-nowrap"
            >
              <i className="fa-solid fa-plus" />
              <span data-i18n="nav_new_resume">New Resume</span>
            </button>
            <button
              id="mobile-menu-btn"
              onClick={inline('toggleMobileMenu()')}
              className="lg:hidden p-2.5 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200"
            >
              <i className="fa-solid fa-bars text-base" />
            </button>
          </div>
        </div>
      </div>
      <div
        id="mobile-menu"
        className="hidden lg:hidden bg-white border-t border-slate-200 px-4 pt-3 pb-5 space-y-3 shadow-xl"
      >
        <div id="mobile-auth-logged-out" className="grid grid-cols-2 gap-2 pb-2 border-b border-slate-100">
          <button
            onClick={inline("toggleMobileMenu(); openAuthModal('login');")}
            className="py-2.5 px-3 rounded-xl border border-cwBlue text-cwBlue font-bold text-xs text-center"
          >
            <i className="fa-solid fa-right-to-bracket mr-1" />
            <span data-i18n="nav_login">Log In</span>
          </button>
          <button
            onClick={inline("toggleMobileMenu(); openAuthModal('register');")}
            className="py-2.5 px-3 rounded-xl bg-cwRed text-white font-bold text-xs text-center"
          >
            <i className="fa-solid fa-user-plus mr-1" />
            <span data-i18n="nav_register">Create Account</span>
          </button>
        </div>
        <div
          id="mobile-auth-logged-in"
          className="hidden bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={goWorkspaceFromMobile}
              title={'Open my Portal & ATS Status'}
              aria-label="Open my Portal and ATS Status"
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div
                id="mobile-user-avatar"
                className="w-9 h-9 rounded-xl bg-cwBlue text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden"
              >
                {' SC '}
              </div>
              <div className="min-w-0">
                <div id="mobile-user-name" className="text-xs font-extrabold text-cwNavy truncate">
                  Sokha Chan
                </div>
                <span
                  id="mobile-user-role-badge"
                  className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-cwBlueLight text-cwBlue mt-0.5"
                >
                  Job Seeker
                </span>
              </div>
            </button>
            <button
              onClick={inline('logoutUser(); toggleMobileMenu();')}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-cwRed font-bold text-xs shrink-0"
              title="Log Out"
              aria-label="Log Out"
            >
              <i className="fa-solid fa-right-from-bracket" />
            </button>
          </div>
          <button
            id="mobile-workspace-btn"
            type="button"
            onClick={goWorkspaceFromMobile}
            className="w-full py-2 rounded-xl bg-cwBlue text-white font-bold text-xs flex items-center justify-center gap-2"
          >
            <i className="fa-solid fa-layer-group" />
            <span id="mobile-workspace-btn-label">Open My Portal</span>
          </button>
        </div>
        <div className="space-y-1">
          <Link
            to={ROUTES.jobs}
            onClick={inline('toggleMobileMenu()')}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-cwBlueLight hover:text-cwBlue"
          >
            <i className="fa-solid fa-briefcase w-4 text-center" />
            <span data-i18n="nav_jobs">Find Jobs</span>
          </Link>
          <Link
            to={ROUTES.talent}
            onClick={inline('toggleMobileMenu()')}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-cwBlueLight hover:text-cwBlue"
          >
            <i className="fa-solid fa-users w-4 text-center" />
            <span data-i18n="nav_talent">Job Seeker</span>
          </Link>
          <Link
            to={ROUTES.howItWorks}
            data-nav-how=""
            onClick={inline('toggleMobileMenu()')}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-cwBlueLight hover:text-cwBlue"
          >
            <i className="fa-solid fa-route w-4 text-center" />
            <span data-i18n="nav_how">How It Works</span>
          </Link>
          <Link
            to={ROUTES.pricing}
            onClick={inline('toggleMobileMenu()')}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-cwBlueLight hover:text-cwBlue"
          >
            <i className="fa-solid fa-tags w-4 text-center" />
            <span data-i18n="nav_pricing">Pricing</span>
          </Link>
          <Link
            to={ROUTES.ats}
            onClick={inline('toggleMobileMenu()')}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-cwBlueLight hover:text-cwBlue"
          >
            <i className="fa-solid fa-diagram-project w-4 text-center" />
            <span data-i18n="nav_ats">Pipeline</span>
          </Link>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <button
            data-new-resume=""
            onClick={inline('toggleMobileMenu(); openResumeModal();')}
            className="new-resume-hidden w-full py-2.5 rounded-xl bg-cwBlue text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <i className="fa-solid fa-plus" />
            <span data-i18n="nav_new_resume">New Resume</span>
          </button>
        </div>
      </div>
    </header>
  );
}
