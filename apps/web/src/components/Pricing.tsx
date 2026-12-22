import { Link } from 'react-router-dom';

import { inline } from '../legacy/inline';

export default function Pricing() {
  return (
    <section
      id="pricing"
      className="py-16 sm:py-20 bg-slate-50 tech-bg border-t border-slate-200 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy">
            <i className="fa-solid fa-tags h-icon" aria-hidden="true" />
            <span data-i18n="pricing_title">Pricing</span>
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mt-2" data-i18n="pricing_sub">
            Clear rewards for Job Seekers, and transparent resume pricing for Employers.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col">
            <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-cwBlueLight text-cwBlue text-xs font-extrabold uppercase tracking-wider">
              <i className="fa-solid fa-users" /> <span data-i18n="pricing_badge">Job Seeker Benefit</span>
            </span>
            <div className="mt-5 flex items-end gap-2">
              <span className="font-display font-extrabold text-5xl text-cwNavy">$0.10</span>
              <span className="text-sm font-semibold text-slate-500 pb-1.5" data-i18n="pricing_per">
                per resume
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-3" data-i18n="pricing_desc">
              Earn $0.10 for every resume you create and successfully make public on the Talent Board, plus
              70% of the price every time an employer buys access to your resume.
            </p>
            <button
              type="button"
              onClick={inline('openResumeModal()')}
              className="mt-6 w-full py-3 rounded-xl bg-cwBlue hover:bg-blue-700 text-white font-bold text-sm transition"
            >
              <i className="fa-solid fa-plus" /> <span data-i18n="pricing_cta">Create a Resume</span>
            </button>
            <p className="text-[11px] text-slate-400 mt-3" data-i18n="pricing_note">
              Rewards are paid to your bank account monthly, once your balance reaches at least $25.
            </p>
          </div>
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
              <h3 className="font-display font-bold text-lg text-cwNavy mb-4" data-i18n="pricing_how">
                How you get paid
              </h3>
              <ol className="space-y-4">
                <li className="flex gap-3">
                  <span className="w-8 h-8 shrink-0 rounded-full bg-cwBlue text-white font-extrabold text-sm flex items-center justify-center">
                    1
                  </span>
                  <div>
                    <div className="font-bold text-sm text-cwNavy" data-i18n="pricing_s1_t">
                      Create your resume
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5" data-i18n="pricing_s1_d">
                      Fill in the resume form, or import a PDF, DOCX or TXT file.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="w-8 h-8 shrink-0 rounded-full bg-cwBlue text-white font-extrabold text-sm flex items-center justify-center">
                    2
                  </span>
                  <div>
                    <div className="font-bold text-sm text-cwNavy" data-i18n="pricing_s2_t">
                      Make it public
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5" data-i18n="pricing_s2_d">
                      Publish it to the Talent Board so employers and HR teams can find you.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="w-8 h-8 shrink-0 rounded-full bg-cwBlue text-white font-extrabold text-sm flex items-center justify-center">
                    3
                  </span>
                  <div>
                    <div className="font-bold text-sm text-cwNavy" data-i18n="pricing_s3_t">
                      Receive $0.10 + 70% of every sale
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5" data-i18n="pricing_s3_d">
                      Each resume that is created and successfully made public earns $0.10. When an employer
                      pays to unlock your resume, you receive 70% of the resume price. Rewards are released
                      monthly once your balance reaches at least $25.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
            <div className="flex gap-3 items-start bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5">
              <i className="fa-solid fa-building-columns text-amber-600 text-lg mt-0.5" />
              <div>
                <div className="font-bold text-sm text-amber-900" data-i18n="pricing_bank_t">
                  Bank account required
                </div>
                <p className="text-xs text-amber-800 mt-0.5" data-i18n="pricing_bank_d">
                  Job Seekers must add a bank account as their payment method to receive rewards.
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-14">
          <div className="max-w-2xl mb-8">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cwRedLight text-cwRed text-xs font-extrabold uppercase tracking-wider">
              <i className="fa-solid fa-building" />{' '}
              <span data-i18n="prc_emp_badge">{'For Employers & HR Teams'}</span>
            </span>
            <h3
              className="font-display font-extrabold text-xl sm:text-3xl text-cwNavy mt-3"
              data-i18n="prc_emp_title"
            >
              Resume Access
            </h3>
            <p className="text-slate-600 text-sm sm:text-base mt-2" data-i18n="prc_emp_sub">
              Buy the full resume and contact details of the candidates you want to hire. Every resume is
              priced automatically.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2 bg-cwNavy text-white rounded-3xl shadow-sm p-6 sm:p-8 flex flex-col">
              <div className="flex items-end gap-2">
                <span className="font-display font-extrabold text-5xl" data-i18n="prc_range">
                  $1 – $25
                </span>
                <span className="text-sm font-semibold text-slate-300 pb-1.5" data-i18n="prc_range_per">
                  per resume
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-3" data-i18n="prc_range_desc">
                The price is calculated automatically for each resume, based on role, experience, skills and
                language knowledge.
              </p>
              <Link
                to="/talent"
                className="mt-6 w-full py-3 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-sm text-center transition"
              >
                <i className="fa-solid fa-id-card" /> <span data-i18n="prc_cta">Browse the Talent Board</span>
              </Link>
              <div className="mt-4 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-400/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                <i className="fa-solid fa-gift" />
                <span data-i18n="prc_free">New Employer / HR accounts get 5 resumes free</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-3">
                <i className="fa-solid fa-qrcode mr-1" />
                <span data-i18n="prc_kh_note">Pay securely by scanning the Clickworker KHQR.</span>
              </p>
            </div>
            <div className="lg:col-span-3 space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
                <h4 className="font-display font-bold text-lg text-cwNavy mb-4" data-i18n="prc_calc_title">
                  How the price is set
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <i className="fa-solid fa-user-tie text-cwBlue mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-cwNavy" data-i18n="prc_f1_t">
                        Role
                      </div>
                      <p className="text-xs text-slate-500" data-i18n="prc_f1_d">
                        Seniority and job category of the position.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <i className="fa-solid fa-briefcase text-cwBlue mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-cwNavy" data-i18n="prc_f2_t">
                        Experience
                      </div>
                      <p className="text-xs text-slate-500" data-i18n="prc_f2_d">
                        Years of professional experience.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <i className="fa-solid fa-screwdriver-wrench text-cwBlue mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-cwNavy" data-i18n="prc_f3_t">
                        Skills
                      </div>
                      <p className="text-xs text-slate-500" data-i18n="prc_f3_d">
                        Number of skills listed on the resume.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <i className="fa-solid fa-language text-cwBlue mt-0.5" />
                    <div>
                      <div className="font-bold text-sm text-cwNavy" data-i18n="prc_f4_t">
                        Language knowledge
                      </div>
                      <p className="text-xs text-slate-500" data-i18n="prc_f4_d">
                        Languages the candidate speaks, such as Khmer, English, Chinese or Thai.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
                  <h4 className="font-display font-bold text-base text-cwNavy mb-3" data-i18n="prc_get_title">
                    What you get after paying
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-600">
                    <li className="flex gap-2">
                      <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5" />
                      <span data-i18n="prc_get1">
                        Full resume: experience, education, certificates and tools
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5" />
                      <span data-i18n="prc_get2">Phone, email and other contact details</span>
                    </li>
                    <li className="flex gap-2">
                      <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5" />
                      <span data-i18n="prc_get3">Download of attached CV files</span>
                    </li>
                    <li className="flex gap-2">
                      <i className="fa-solid fa-circle-check text-emerald-500 mt-0.5" />
                      <span data-i18n="prc_get4">Message the candidate and select them to hire</span>
                    </li>
                  </ul>
                </div>
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
                  <h4 className="font-display font-bold text-base text-cwNavy mb-3" data-i18n="prc_pay_title">
                    How to pay with KHQR
                  </h4>
                  <ol className="space-y-2 text-xs text-slate-600 list-decimal list-inside">
                    <li data-i18n="prc_pay1">
                      Open a resume and press “Unlock full resume” to see its price.
                    </li>
                    <li data-i18n="prc_pay2">
                      Scan the Clickworker KHQR with any KHQR-supported banking app and pay the exact amount.
                    </li>
                    <li data-i18n="prc_pay3">
                      Enter your transaction ID to confirm. The resume unlocks for your account.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
