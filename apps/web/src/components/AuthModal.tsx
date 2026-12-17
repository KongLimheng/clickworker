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
            <button
              type="button"
              onClick={inline('closeAuthModal()')}
              aria-label="Close"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0"
            >
              <i className="fa-solid fa-xmark" />
            </button>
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
            />
            <div className="auth-screen space-y-3" data-screen="choose">
              <button
                type="button"
                onClick={inline("openPasswordLogin('phone')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-solid fa-mobile-screen-button text-slate-700" />
                {' Continue with phone number'}
              </button>
              <button
                type="button"
                onClick={inline("openPasswordLogin('email')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-regular fa-envelope text-slate-700" />
                {' Continue with email'}
              </button>
              <button
                type="button"
                onClick={inline("showAuthScreen('qr')")}
                className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition"
              >
                <i className="fa-solid fa-qrcode text-slate-700" />
                {' Log in with QR code'}
              </button>
              <div className="pt-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center mb-2">
                  <i className="fa-solid fa-bolt text-cwRed" />
                  {' Demo access'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={inline("demoLogin('seeker')")}
                    className="py-2 rounded-lg bg-cwBlueLight text-cwBlue text-[11px] font-bold hover:bg-blue-100"
                  >
                    Job Seeker
                  </button>
                  <button
                    type="button"
                    onClick={inline("demoLogin('employer')")}
                    className="py-2 rounded-lg bg-cwRedLight text-cwRed text-[11px] font-bold hover:bg-red-100"
                  >
                    Employer HR
                  </button>
                  <button
                    type="button"
                    onClick={inline("demoLogin('admin')")}
                    className="py-2 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200"
                  >
                    Admin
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
                {' Back'}
              </button>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  id="ltab-phone"
                  onClick={inline("setLoginTab('phone')")}
                  className="py-2 rounded-lg text-xs font-bold"
                >
                  Phone number
                </button>
                <button
                  type="button"
                  id="ltab-email"
                  onClick={inline("setLoginTab('email')")}
                  className="py-2 rounded-lg text-xs font-bold"
                >
                  Email
                </button>
              </div>
              <div>
                <label id="login-id-label" className="block text-xs font-bold text-slate-700 mb-1">
                  Phone number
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
                  <label className="block text-xs font-bold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={inline('startForgot()')}
                    className="text-xs font-bold text-cwBlue hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="password"
                    id="login-password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue pr-11"
                  />
                  <button
                    type="button"
                    onClick={inline('toggleLoginPw()')}
                    aria-label="Show or hide password"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <i id="login-pw-eye" className="fa-regular fa-eye" />
                  </button>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={inline("showAuthScreen('qr')")}
                className="w-full text-xs font-bold text-slate-500 hover:text-cwNavy"
              >
                <i className="fa-solid fa-qrcode" />
                {' Log in with QR code instead'}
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
                  {' Select Account Role '}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    id="role-opt-seeker"
                    onClick={inline("selectAuthRole('seeker')")}
                    className="p-3.5 rounded-2xl border-2 border-cwBlue bg-cwBlueLight/40 text-left transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-cwBlue">Job Seeker</span>
                      <i className="fa-solid fa-user-tie text-cwBlue" />
                    </div>
                    <div className="font-display font-bold text-sm text-cwNavy mt-0.5">
                      {'Referral & Freelancer'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">អ្នកណែនាំ និងអ្នកធ្វើការឯករាជ្យ</div>
                    <div className="text-[11px] text-cwBlue font-semibold mt-1.5">
                      Create multiple resumes and publish them for companies to find.
                    </div>
                  </button>
                  <button
                    type="button"
                    id="role-opt-employer"
                    onClick={inline("selectAuthRole('employer')")}
                    className="p-3.5 rounded-2xl border-2 border-slate-200 bg-white hover:border-slate-300 text-left transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-cwRed">Employer HR</span>
                      <i className="fa-solid fa-building-user text-cwRed" />
                    </div>
                    <div className="font-display font-bold text-sm text-cwNavy mt-0.5">
                      {'Employers & HR Teams'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">ក្រុមហ៊ុន ឬអង្គភាពដៃគូ</div>
                    <div className="text-[11px] text-cwRed font-semibold mt-1.5">
                      Browse published resumes and select candidates to hire.
                    </div>
                  </button>
                </div>
              </div>
              <form id="auth-form" onSubmit={inline('handleAuthSubmit(event)')} className="space-y-4">
                <div id="register-seeker-fields" className="hidden space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        id="reg-seeker-name"
                        placeholder="e.g. Sokha Chan"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Phone number</label>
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
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Primary Skill / Role Category *
                      </label>
                      <input
                        type="text"
                        id="reg-seeker-skill"
                        placeholder="e.g. AutoCAD, Marketing, Engineering"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Work Preference *</label>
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email address</label>
                      <input
                        type="email"
                        id="reg-seeker-email"
                        placeholder="sokha@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                      <input
                        type="password"
                        id="reg-seeker-password"
                        placeholder="Min 8 chars, with a letter and a number"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                  </div>
                </div>
                <div id="register-employer-fields" className="hidden space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Company / Organization Name *
                      </label>
                      <input
                        type="text"
                        id="reg-emp-company"
                        placeholder="e.g. Clickworker Co., Ltd."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {'HR Contact Person & Title *'}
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
                      <div className="text-xs font-bold text-slate-700 mb-1.5">Company logo (optional)</div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={inline("document.getElementById('reg-emp-logo-input').click()")}
                          className="px-3 py-2 rounded-xl bg-cwBlueLight text-cwBlue text-xs font-bold hover:bg-blue-100"
                        >
                          <i className="fa-solid fa-image" />
                          {' Upload logo'}
                        </button>
                        <button
                          type="button"
                          id="reg-emp-logo-remove"
                          onClick={inline('removeRegLogo()')}
                          className="hidden px-3 py-2 rounded-xl text-cwRed text-xs font-bold hover:bg-cwRedLight"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5">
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
                      <label className="block text-xs font-bold text-slate-700 mb-1">Phone number</label>
                      <input
                        type="text"
                        id="reg-emp-phone"
                        placeholder="e.g. +855 10 888 999"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Industry Sector *</label>
                      <input
                        type="text"
                        id="reg-emp-sector"
                        placeholder={'e.g. HR Tech & Engineering'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Company Size *</label>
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Work email address
                      </label>
                      <input
                        type="email"
                        id="reg-emp-email"
                        placeholder="hr@company.com.kh"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                      <input
                        type="password"
                        id="reg-emp-password"
                        placeholder="Min 8 chars, with a letter and a number"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  <i className="fa-solid fa-circle-info mr-1" />
                  Enter a phone number, an email, or both. You can log in with either one.
                </p>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"
                >
                  Create account
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
