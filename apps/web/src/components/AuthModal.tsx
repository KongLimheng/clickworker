import { FREE_EMPLOYER_RESUMES } from '@repo/contracts';

import { inline } from '../legacy/inline';

export default function AuthModal() {
  return (
    <div
      id="auth-modal"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl max-w-5xl w-full shadow-2xl overflow-hidden my-6 grid lg:grid-cols-2">
        <div
          id="auth-hero"
          className="auth-hero hidden lg:flex relative flex-col justify-end p-8 text-white min-h-[640px]"
        >
          <i id="auth-hero-icon" className="fa-solid fa-briefcase auth-hero-icon" aria-hidden="true" />
          <div className="relative z-10">
            <h3 id="auth-hero-title" className="font-display font-extrabold text-3xl leading-tight" />
            <p id="auth-hero-text" className="text-sm text-white/80 mt-2 max-w-sm" />
            <div id="auth-hero-tabs" className="grid grid-cols-4 gap-3 mt-8" />
          </div>
        </div>
        <div className="flex flex-col p-5 sm:p-8 max-h-[92vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-3 text-xs sm:text-sm text-slate-500">
            <span id="auth-switch-line" />
            <div id="auth-lang-home" className="flex items-center gap-2 shrink-0">
              <div id="auth-lang" role="group" aria-label="Language" className="auth-lang">
                <i className="fa-solid fa-globe auth-lang-ic" aria-hidden="true" />
                <button
                  type="button"
                  id="auth-lang-en"
                  data-l="en"
                  aria-pressed="true"
                  onClick={inline("setAuthLang('en')")}
                >
                  English
                </button>
                <button
                  type="button"
                  id="auth-lang-kh"
                  data-l="kh"
                  aria-pressed="false"
                  onClick={inline("setAuthLang('kh')")}
                >
                  ខ្មែរ
                </button>
              </div>
              <button
                type="button"
                onClick={inline('closeAuthModal()')}
                aria-label="Close"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          </div>
          <div className="w-full max-w-sm mx-auto flex-1 flex flex-col justify-center py-6">
            <div className="text-center mb-6">
              <img
                id="auth-logo"
                alt="ClickWorker – Smart Recruitment • Cloud ATS"
                className="h-16 sm:h-20 w-auto mx-auto"
              />
              <h3
                id="auth-title"
                className="font-display font-extrabold text-2xl sm:text-3xl text-cwNavy mt-5"
              >
                Welcome to Clickworker
              </h3>
              <p id="auth-sub" className="text-xs text-slate-500 mt-1.5">
                សូមស្វាគមន៍មកកាន់ Clickworker
              </p>
            </div>
            <div
              id="auth-error-msg"
              className="hidden mb-4 p-3 rounded-xl bg-cwRedLight border border-red-200 text-cwRedDark text-xs font-bold"
              role="alert"
            />
            <div className="auth-screen space-y-3" data-screen="choose">
              <button
                type="button"
                onClick={inline("openPasswordLogin('phone')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-solid fa-mobile-screen-button text-slate-700" />
                <span data-i18n="auth_continue_phone">Continue with phone number</span>
              </button>
              <button
                type="button"
                onClick={inline("openPasswordLogin('email')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-regular fa-envelope text-slate-700" />
                <span data-i18n="auth_continue_email">Continue with email</span>
              </button>
              <button
                type="button"
                onClick={inline("showAuthScreen('qr')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-solid fa-qrcode text-slate-700" />
                <span data-i18n="auth_login_qr">Log in with QR code</span>
              </button>
              <div className="pt-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center mb-2">
                  <i className="fa-solid fa-bolt text-cwRed" />
                  <span data-i18n="auth_demo_access">Demo access</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={inline("demoLogin('seeker')")}
                    className="py-2 rounded-lg bg-cwBlueLight text-cwBlue text-[11px] font-bold hover:bg-blue-100"
                  >
                    <span data-i18n="auth_role_seeker">Job Seeker</span>
                  </button>
                  <button
                    type="button"
                    onClick={inline("demoLogin('employer')")}
                    className="py-2 rounded-lg bg-cwRedLight text-cwRed text-[11px] font-bold hover:bg-red-100"
                  >
                    <span data-i18n="auth_role_employer">Employer HR</span>
                  </button>
                  <button
                    type="button"
                    onClick={inline("demoLogin('admin')")}
                    className="py-2 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200"
                  >
                    <span data-i18n="auth_role_admin">Admin</span>
                  </button>
                </div>
              </div>
            </div>
            <form
              className="auth-screen hidden space-y-4"
              data-screen="password"
              onSubmit={inline('submitLogin(event)')}
            >
              <button
                type="button"
                onClick={inline("showAuthScreen('choose')")}
                className="text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-arrow-left" />
                <span data-i18n="auth_back">Back</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  id="ltab-phone"
                  onClick={inline("setLoginTab('phone')")}
                  className="py-2 rounded-lg text-xs font-bold"
                >
                  <span data-i18n="auth_phone_number">Phone number</span>
                </button>
                <button
                  type="button"
                  id="ltab-email"
                  onClick={inline("setLoginTab('email')")}
                  className="py-2 rounded-lg text-xs font-bold"
                >
                  <span data-i18n="auth_email">Email</span>
                </button>
              </div>
              <div>
                <label id="login-id-label" className="block text-xs font-bold text-slate-700 mb-1">
                  <span data-i18n="auth_phone_number">Phone number</span>
                </label>
                <div className="flex gap-2">
                  <span
                    id="login-id-prefix"
                    className="px-3 py-3 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-600"
                  >
                    +855
                  </span>
                  <input
                    type="text"
                    id="login-id"
                    autoComplete="username"
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700" htmlFor="login-password">
                    <span data-i18n="auth_password">Password</span>
                  </label>
                  <button
                    type="button"
                    onClick={inline('startForgot()')}
                    className="text-xs font-bold text-cwBlue hover:underline"
                  >
                    <span data-i18n="auth_forgot_password">Forgot password?</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="password"
                    id="login-password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    data-i18n-placeholder="auth_password_placeholder"
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue pr-11"
                  />
                  <button
                    type="button"
                    onClick={inline('toggleLoginPw()')}
                    aria-label="Show or hide password"
                    className="pw-eye absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <i id="login-pw-eye" className="fa-regular fa-eye" />
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
              >
                <span data-i18n="auth_login">Log in</span>
              </button>
              <button
                type="button"
                onClick={inline("showAuthScreen('qr')")}
                className="w-full text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-qrcode" />
                <span data-i18n="auth_login_qr_instead">Log in with QR code instead</span>
              </button>
            </form>
            <div className="auth-screen hidden space-y-4 text-center" data-screen="qr">
              <button
                type="button"
                onClick={inline("showAuthScreen('choose')")}
                className="block text-left text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-arrow-left" />
                {' Back'}
              </button>
              <div className="relative w-56 h-56 mx-auto rounded-2xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                <div id="qr-box" className="w-full h-full flex items-center justify-center" />
                <div
                  id="qr-expired"
                  className="hidden absolute inset-0 rounded-2xl bg-white/90 flex flex-col items-center justify-center gap-2"
                >
                  <div className="text-xs font-bold text-slate-600">QR code expired</div>
                  <button
                    type="button"
                    onClick={inline('startQr()')}
                    className="px-4 py-2 rounded-xl bg-cwBlue text-white text-xs font-bold"
                  >
                    <i className="fa-solid fa-rotate-right" />
                    {' Refresh'}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {
                  'Open Clickworker on a device where you are already logged in and scan this code to log in here. '
                }
                <span id="qr-timer" className="font-bold text-slate-700" />
              </p>
              <button
                type="button"
                onClick={inline("simulateQrScan('seeker')")}
                className="text-[11px] font-bold text-slate-400 hover:text-cwBlue underline"
              >
                Demo: simulate a scan with the Job Seeker account
              </button>
            </div>
            <form
              className="auth-screen hidden space-y-4"
              data-screen="forgot1"
              onSubmit={inline('sendResetCode(event)')}
            >
              <button
                type="button"
                onClick={inline("showAuthScreen('password')")}
                className="text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-arrow-left" />
                {' Back to log in'}
              </button>
              <p className="text-sm text-slate-600">
                Enter the phone number or email you used to sign up. We will send you a 6-digit code to reset
                your password.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone number or email</label>
                <input
                  type="text"
                  id="forgot-id"
                  autoComplete="username"
                  placeholder="e.g. 012 345 678 or name@email.com"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
              >
                Send code
              </button>
            </form>
            <form
              className="auth-screen hidden space-y-4"
              data-screen="forgot2"
              onSubmit={inline('submitReset(event)')}
            >
              <button
                type="button"
                onClick={inline("showAuthScreen('forgot1')")}
                className="text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-arrow-left" />
                {' Back'}
              </button>
              <div id="forgot-sent" className="text-sm text-slate-600" />
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <i className="fa-solid fa-flask mr-1" />
                <b>Demo mode:</b>
                {' no SMS or email service is connected, so your code is shown here: '}
                <b id="forgot-demo-code" className="text-base tracking-widest" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">6-digit code</label>
                <input
                  type="text"
                  id="forgot-code"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue tracking-widest text-center font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New password</label>
                <input
                  type="password"
                  id="forgot-pw"
                  autoComplete="new-password"
                  placeholder="At least 8 characters with a letter and a number"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Confirm new password</label>
                <input
                  type="password"
                  id="forgot-pw2"
                  autoComplete="new-password"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
              >
                Reset password
              </button>
            </form>
            <div className="auth-screen hidden space-y-5" data-screen="register">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2">
                  <span data-i18n="auth_select_role">Select Account Role</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    id="role-opt-seeker"
                    onClick={inline("selectAuthRole('seeker')")}
                    className="p-3.5 rounded-2xl border-2 border-cwBlue bg-cwBlueLight/40 text-left transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-cwBlue" data-i18n="auth_role_seeker">
                        Job Seeker
                      </span>
                      <i className="fa-solid fa-user-tie text-cwBlue" aria-hidden="true" />
                    </div>
                    <div
                      className="font-display font-bold text-sm text-cwNavy mt-0.5"
                      data-i18n="auth_role_seeker_sub"
                    >
                      Referral &amp; Freelancer
                    </div>
                  </button>
                  <button
                    type="button"
                    id="role-opt-employer"
                    onClick={inline("selectAuthRole('employer')")}
                    className="p-3.5 rounded-2xl border-2 border-slate-200 bg-white hover:border-slate-300 text-left transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-cwRed" data-i18n="auth_role_employer">
                        Employer HR
                      </span>
                      <i className="fa-solid fa-building-user text-cwRed" aria-hidden="true" />
                    </div>
                    <div
                      className="font-display font-bold text-sm text-cwNavy mt-0.5"
                      data-i18n="auth_role_employer_sub"
                    >
                      Employers &amp; HR Teams
                    </div>
                  </button>
                </div>
                <div
                  id="role-desc-seeker"
                  className="mt-3 rounded-2xl border-l-4 border-cwBlue bg-cwBlueLight/50 px-4 py-3"
                >
                  <div className="text-xs text-slate-600" data-i18n="auth_role_desc_seeker">
                    Create multiple resumes and publish them for companies to find.
                  </div>
                </div>
                <div
                  id="role-desc-employer"
                  className="hidden mt-3 rounded-2xl border-l-4 border-cwRed bg-cwRedLight/50 px-4 py-3"
                >
                  <div className="text-xs text-slate-600" data-i18n="auth_role_desc_employer">
                    Browse published resumes and select candidates to hire.
                  </div>
                </div>
              </div>
              <form id="auth-form" onSubmit={inline('handleAuthSubmit(event)')} className="space-y-4">
                <div id="register-seeker-fields" className="hidden space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-seeker-name"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_full_name">Full Name *</span>
                      </label>
                      <input
                        type="text"
                        id="reg-seeker-name"
                        placeholder="e.g. Sokha Chan"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-seeker-phone"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_phone_optional">Phone number</span>
                      </label>
                      <input
                        type="text"
                        id="reg-seeker-phone"
                        placeholder="e.g. +855 12 345 678"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-seeker-skill"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_skill">Primary Skill / Role Category *</span>
                      </label>
                      <input
                        type="text"
                        id="reg-seeker-skill"
                        placeholder="e.g. AutoCAD, Marketing, Engineering"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-seeker-pref"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_pref">Work Preference *</span>
                      </label>
                      <select
                        id="reg-seeker-pref"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      >
                        <option value="Full-time">Full-time</option>
                        <option value="Part-time">Part-time</option>
                        <option value="Freelance / Remote">Freelance / Remote</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-seeker-email" className="block text-xs font-bold text-slate-700 mb-1">
                      <span data-i18n="auth_email_optional">Email address</span>
                    </label>
                    <input
                      type="email"
                      id="reg-seeker-email"
                      placeholder="sokha@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div>
                      <label
                        htmlFor="reg-seeker-password"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_password">Password *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="password"
                          id="reg-seeker-password"
                          autoComplete="new-password"
                          placeholder="Create a password"
                          data-i18n-placeholder="auth_create_password"
                          onInput={inline(
                            "regPwMeter(this,'reg-seeker-pwbar','reg-seeker-pwtxt');regPwMatch('seeker')",
                          )}
                          aria-describedby="reg-seeker-pwtxt reg-seeker-pwmatch"
                          className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                        />
                        <button
                          type="button"
                          onClick={inline("toggleRegPw('reg-seeker-password', this)")}
                          aria-label="Show or hide password"
                          className="pw-eye absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <i className="fa-regular fa-eye" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            id="reg-seeker-pwbar"
                            className="h-full rounded-full transition-all"
                            style={{ width: '0%' }}
                          />
                        </div>
                        <span
                          id="reg-seeker-pwtxt"
                          className="text-[11px] font-bold text-slate-500 w-16 text-right"
                          aria-live="polite"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1" data-i18n="auth_password_hint">
                        At least 8 characters with a letter and a number.
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="reg-seeker-password2"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_confirm_password">Confirm password *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="password"
                          id="reg-seeker-password2"
                          autoComplete="new-password"
                          placeholder="Re-enter your password"
                          data-i18n-placeholder="auth_confirm_password_placeholder"
                          onInput={inline("regPwMatch('seeker')")}
                          aria-describedby="reg-seeker-pwmatch"
                          className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                        />
                        <button
                          type="button"
                          onClick={inline("toggleRegPw('reg-seeker-password2', this)")}
                          aria-label="Show or hide password"
                          className="pw-eye absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <i className="fa-regular fa-eye" />
                        </button>
                      </div>
                      <p
                        id="reg-seeker-pwmatch"
                        className="text-[11px] font-bold mt-1 min-h-[1rem]"
                        aria-live="polite"
                      />
                    </div>
                  </div>
                </div>

                <div id="register-employer-fields" className="hidden space-y-4">
                  <div
                    id="reg-emp-free-badge"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                  >
                    <i className="fa-solid fa-gift" aria-hidden="true" />
                    <span>
                      <span data-i18n="auth_free_unlocks_prefix">New Employer HR accounts get </span>
                      <b id="reg-emp-free-n">{FREE_EMPLOYER_RESUMES}</b>
                      <span data-i18n="auth_free_unlocks_suffix">
                        {' '}
                        resumes FREE to unlock candidates&apos; contact details.
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-emp-company"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_company_name">Company / Organization Name *</span>
                      </label>
                      <input
                        type="text"
                        id="reg-emp-company"
                        placeholder="e.g. Clickworker Co., Ltd."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-emp-contact"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_contact_person">HR Contact Person &amp; Title *</span>
                      </label>
                      <input
                        type="text"
                        id="reg-emp-contact"
                        placeholder="e.g. VET Por — HR Director"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 p-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                    <div
                      id="reg-emp-logo-preview"
                      className="w-16 h-16 rounded-xl bg-white border border-slate-200 text-slate-300 flex items-center justify-center overflow-hidden shrink-0 text-2xl"
                    >
                      <i className="fa-regular fa-building" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-700 mb-1.5" data-i18n="auth_logo">
                        Company logo (optional)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={inline("document.getElementById('reg-emp-logo-input').click()")}
                          className="px-3 py-2 rounded-xl bg-cwBlueLight text-cwBlue text-xs font-bold hover:bg-blue-100"
                        >
                          <i className="fa-solid fa-image" />
                          <span data-i18n="auth_upload_logo"> Upload logo</span>
                        </button>
                        <button
                          type="button"
                          id="reg-emp-logo-remove"
                          onClick={inline('removeRegLogo()')}
                          className="hidden px-3 py-2 rounded-xl text-cwRed text-xs font-bold hover:bg-cwRedLight"
                        >
                          <span data-i18n="auth_remove">Remove</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5" data-i18n="auth_logo_hint">
                        PNG, JPG, WebP or SVG. Shown on your job posts and employer profile.
                      </p>
                      <input
                        type="file"
                        id="reg-emp-logo-input"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={inline('onRegLogo(this)')}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="reg-emp-phone" className="block text-xs font-bold text-slate-700 mb-1">
                        <span data-i18n="auth_phone_optional">Phone number</span>
                      </label>
                      <input
                        type="text"
                        id="reg-emp-phone"
                        placeholder="e.g. +855 10 888 999"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-emp-sector" className="block text-xs font-bold text-slate-700 mb-1">
                        <span data-i18n="auth_sector">Industry Sector *</span>
                      </label>
                      <input
                        type="text"
                        id="reg-emp-sector"
                        placeholder={'e.g. HR Tech & Engineering'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-emp-size" className="block text-xs font-bold text-slate-700 mb-1">
                        <span data-i18n="auth_company_size">Company Size *</span>
                      </label>
                      <select
                        id="reg-emp-size"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                        defaultValue={'21–100 Employees'}
                      >
                        <option value="1–20 Employees">1–20 Employees</option>
                        <option value="21–100 Employees">21–100 Employees</option>
                        <option value="101–500 Employees">101–500 Employees</option>
                        <option value="500+ Enterprise">500+ Enterprise</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-emp-email" className="block text-xs font-bold text-slate-700 mb-1">
                      <span data-i18n="auth_work_email">Work email address</span>
                    </label>
                    <input
                      type="email"
                      id="reg-emp-email"
                      placeholder="hr@company.com.kh"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                    <div>
                      <label
                        htmlFor="reg-emp-password"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_password">Password *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="password"
                          id="reg-emp-password"
                          autoComplete="new-password"
                          placeholder="Create a password"
                          data-i18n-placeholder="auth_create_password"
                          onInput={inline(
                            "regPwMeter(this,'reg-emp-pwbar','reg-emp-pwtxt');regPwMatch('emp')",
                          )}
                          aria-describedby="reg-emp-pwtxt reg-emp-pwmatch"
                          className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                        />
                        <button
                          type="button"
                          onClick={inline("toggleRegPw('reg-emp-password', this)")}
                          aria-label="Show or hide password"
                          className="pw-eye absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <i className="fa-regular fa-eye" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            id="reg-emp-pwbar"
                            className="h-full rounded-full transition-all"
                            style={{ width: '0%' }}
                          />
                        </div>
                        <span
                          id="reg-emp-pwtxt"
                          className="text-[11px] font-bold text-slate-500 w-16 text-right"
                          aria-live="polite"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1" data-i18n="auth_password_hint">
                        At least 8 characters with a letter and a number.
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="reg-emp-password2"
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        <span data-i18n="auth_confirm_password">Confirm password *</span>
                      </label>
                      <div className="relative">
                        <input
                          type="password"
                          id="reg-emp-password2"
                          autoComplete="new-password"
                          placeholder="Re-enter your password"
                          data-i18n-placeholder="auth_confirm_password_placeholder"
                          onInput={inline("regPwMatch('emp')")}
                          aria-describedby="reg-emp-pwmatch"
                          className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                        />
                        <button
                          type="button"
                          onClick={inline("toggleRegPw('reg-emp-password2', this)")}
                          aria-label="Show or hide password"
                          className="pw-eye absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <i className="fa-regular fa-eye" />
                        </button>
                      </div>
                      <p
                        id="reg-emp-pwmatch"
                        className="text-[11px] font-bold mt-1 min-h-[1rem]"
                        aria-live="polite"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  <i className="fa-solid fa-circle-info mr-1" />
                  <span data-i18n="auth_contact_info">
                    Enter a phone number, an email, or both. You can log in with either one.
                  </span>
                </p>
                <label className="flex gap-2.5 items-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600 leading-relaxed">
                  <input
                    type="checkbox"
                    id="reg-agree"
                    aria-required="true"
                    className="mt-0.5 w-4 h-4 accent-cwBlue shrink-0"
                  />
                  <span>
                    <span data-i18n="auth_terms_prefix">I am 18 or older and I agree to the </span>
                    <a
                      href="#legal-service"
                      onClick={inline("return openAuthLegal(event, 'service')")}
                      className="text-cwBlue font-bold underline"
                    >
                      <span data-i18n="auth_terms_service">Service Agreement</span>
                    </a>
                    {', '}
                    <a
                      href="#legal-privacy"
                      onClick={inline("return openAuthLegal(event, 'privacy')")}
                      className="text-cwBlue font-bold underline"
                    >
                      <span data-i18n="auth_terms_privacy">Privacy Policy</span>
                    </a>
                    <span data-i18n="auth_terms_and"> and </span>
                    <a
                      href="#legal-conduct"
                      onClick={inline("return openAuthLegal(event, 'conduct')")}
                      className="text-cwBlue font-bold underline"
                    >
                      <span data-i18n="auth_terms_conduct">Code of Conduct</span>
                    </a>
                    .
                  </span>
                </label>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
                >
                  <span data-i18n="auth_create_account">Create account</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
