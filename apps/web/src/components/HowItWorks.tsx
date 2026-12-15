export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-16 sm:py-20 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span
            className="text-xs font-extrabold uppercase tracking-wider text-cwBlue"
            data-i18n="model_eyebrow"
          >
            Modernized Business Model
          </span>
          <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy mt-2">
            <i className="fa-solid fa-gears h-icon" aria-hidden="true" />
            <span data-i18n="model_title">How Clickworker Co., Ltd. Works</span>
          </h2>
          <p className="text-slate-600 text-sm sm:text-base mt-3" data-i18n="model_desc">
            {
              ' Replacing stacks of paper CVs with intelligent digital recruitment. Click-Worker focuses on three core pillars to deliver fast, broad, and accurate skill-matched talent. '
            }
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          <div className="p-7 rounded-2xl bg-slate-50 border border-slate-200 hover:border-cwBlue/50 hover:shadow-lg transition group">
            <div className="w-14 h-14 rounded-2xl bg-cwBlue text-white flex items-center justify-center text-2xl mb-5 shadow-md group-hover:scale-105 transition-transform">
              <i className="fa-solid fa-network-wired" />
            </div>
            <div className="text-xs font-bold text-cwBlue uppercase tracking-wider mb-1">ការទំនាក់ទំនង</div>
            <h3 className="font-display font-extrabold text-xl text-cwNavy mb-3" data-i18n="pillar_1_title">
              1. Connection
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed" data-i18n="pillar_1_desc">
              {
                ' Bridging job seekers, freelancers, and partner enterprises across Cambodia and international networks through instant digital career portals and mobile access. '
              }
            </p>
          </div>
          <div className="p-7 rounded-2xl bg-slate-50 border border-slate-200 hover:border-cwRed/50 hover:shadow-lg transition group">
            <div className="w-14 h-14 rounded-2xl bg-cwRed text-white flex items-center justify-center text-2xl mb-5 shadow-md group-hover:scale-105 transition-transform">
              <i className="fa-solid fa-brain" />
            </div>
            <div className="text-xs font-bold text-cwRed uppercase tracking-wider mb-1">
              {'បច្ចេកវិទ្យា & AI'}
            </div>
            <h3 className="font-display font-extrabold text-xl text-cwNavy mb-3" data-i18n="pillar_2_title">
              {'2. Technology & AI'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed" data-i18n="pillar_2_desc">
              {
                ' Smart talent matching algorithms that accurately measure candidate skills and connect them with roles suited to their lifestyle and expertise. '
              }
            </p>
          </div>
          <div className="p-7 rounded-2xl bg-slate-50 border border-slate-200 hover:border-cwBlue/50 hover:shadow-lg transition group">
            <div className="w-14 h-14 rounded-2xl bg-cwNavy text-white flex items-center justify-center text-2xl mb-5 shadow-md group-hover:scale-105 transition-transform">
              <i className="fa-solid fa-sliders" />
            </div>
            <div className="text-xs font-bold text-cwBlue uppercase tracking-wider mb-1">ការគ្រប់គ្រង</div>
            <h3 className="font-display font-extrabold text-xl text-cwNavy mb-3" data-i18n="pillar_3_title">
              3. Management
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed" data-i18n="pillar_3_desc">
              {
                ' Streamlined progressive phone & cloud ATS tools allowing HR teams and agencies to assign tasks, track interviews, and manage talent pools anywhere, anytime. '
              }
            </p>
          </div>
        </div>
        <div className="bg-gradient-to-br from-cwNavy via-slate-900 to-cwBlueDark rounded-3xl p-6 sm:p-10 text-white shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-blue-200 text-xs font-bold">
                {' #ClickWorker Ecosystem '}
              </span>
              <h3
                className="font-display font-extrabold text-2xl sm:text-3xl leading-snug"
                data-i18n="eco_title"
              >
                {' 5 Integrated Platforms Supporting Work & Family Lifestyle '}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed" data-i18n="eco_desc">
                {
                  ' Clickworker Co., Ltd. empowers both companies and independent workers by uniting recruitment, cloud workflow systems, skill training, community travel, and workspace networks. '
                }
              </p>
              <div className="bg-white/10 backdrop-blur-2xs rounded-2xl p-4 border border-white/15 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold gap-1">
                  <span className="px-2.5 py-1.5 rounded-lg bg-blue-500/30 border border-blue-400/40">
                    បេក្ខជន
                  </span>
                  <i className="fa-solid fa-arrows-left-right text-cwRed" />
                  <span className="px-2.5 py-1.5 rounded-lg bg-cwRed text-white">#ClickWorker</span>
                  <i className="fa-solid fa-arrows-left-right text-blue-300" />
                  <span className="px-2.5 py-1.5 rounded-lg bg-blue-500/30 border border-blue-400/40">
                    ក្រុមហ៊ុន
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 text-center">
                  {
                    ' Digital fintech & payroll integration ready (ABA Mobile, ACLEDA ToanChet, Wing, TrueMoney, PayPal) '
                  }
                </p>
              </div>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-cwBlue text-white">
                    #1 CLICK-WORKER
                  </span>
                  <i className="fa-solid fa-user-check text-blue-300" />
                </div>
                <h4 className="font-display font-bold text-base text-white">
                  {'Talent Efficiency & Recruitment'}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Share talent efficiency management information and match part-time, full-time, and freelance
                  specialists.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-cwRed text-white">
                    #2 CLICK-SYSTEM
                  </span>
                  <i className="fa-solid fa-gears text-red-300" />
                </div>
                <h4 className="font-display font-bold text-base text-white">
                  {'Cloud ATS & Workflow Automation'}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Fulfilling operational and HR pipeline requirements efficiently with automated tracking and
                  reporting.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-sky-500 text-white">
                    #3 CLICK-TRAINING
                  </span>
                  <i className="fa-solid fa-graduation-cap text-sky-300" />
                </div>
                <h4 className="font-display font-bold text-base text-white">
                  {'Skill Assessment & Upskilling'}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Targeted technical, language, and professional training programs to enrich candidate
                  capabilities.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-emerald-600 text-white">
                    #4 CLICK-TRIP
                  </span>
                  <i className="fa-solid fa-plane-departure text-emerald-300" />
                </div>
                <h4 className="font-display font-bold text-base text-white">
                  {'Team & Lifestyle Community'}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  Enhancing quality of life with friendly community gatherings, corporate retreats, and global
                  travel value.
                </p>
              </div>
              <div className="sm:col-span-2 p-4 rounded-2xl bg-white/10 border border-white/15 hover:bg-white/15 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-amber-500 text-slate-950">
                      #5 CLICK-LAND
                    </span>
                    <h4 className="font-display font-bold text-base text-white">
                      {'Workspace & Property Network'}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-300">
                    Connecting housing, modern workspaces, and property opportunities to help workers achieve
                    their family goals.
                  </p>
                </div>
                <i className="fa-solid fa-building text-2xl text-amber-300 hidden sm:block" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
