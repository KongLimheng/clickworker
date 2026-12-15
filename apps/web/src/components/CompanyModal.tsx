import { inline } from '../legacy/inline';

export default function CompanyModal() {
  return (
    <div
      id="company-modal"
      className="fixed inset-0 z-[60] hidden justify-center bg-slate-900/60 backdrop-blur-xs"
      onClick={inline('if (event.target === this) closeCompany()')}
    >
      <div className="cm-card shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="cm-name">
        <div className="cm-head bg-gradient-to-r from-cwBlue to-cwBlueDark text-white flex items-center gap-4">
          <div id="cm-logo" className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h3
              id="cm-name"
              className="font-display font-extrabold text-xl sm:text-2xl leading-snug break-words"
            />
            <div id="cm-tags" className="flex flex-wrap gap-1.5 mt-2" />
          </div>
          <button
            type="button"
            onClick={inline('closeCompany()')}
            aria-label="Close"
            className="w-10 h-10 shrink-0 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition self-start"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="cm-body space-y-6">
          <section id="cm-about-wrap" className="hidden">
            <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-2">
              About the company
            </h4>
            <p
              id="cm-about"
              className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words"
            />
          </section>
          <section>
            <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-3">
              Company information
            </h4>
            <dl id="cm-facts" className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm" />
          </section>
          <section>
            <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-3">
              {'Job posts '}
              <span
                id="cm-count"
                className="ml-1 px-2 py-0.5 rounded-full bg-cwRed text-white text-xs align-middle"
              />
            </h4>
            <div id="cm-jobs" className="space-y-3" />
          </section>
        </div>
      </div>
    </div>
  );
}
