import { inline } from '../legacy/inline';

export default function Talent() {
  return (
    <section id="talent" className="py-16 sm:py-20 bg-white tech-bg border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy">
              <i className="fa-solid fa-users h-icon" aria-hidden="true" />
              Talent Board
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl">
              {
                'Resumes published by Job Seekers & Freelancers. Employers & HR Teams can review them here and select candidates to hire.'
              }
            </p>
          </div>
          <div id="talent-cta" className="flex flex-wrap items-center gap-2" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          <input
            id="talent-search"
            onInput={inline('renderTalentBoard()')}
            placeholder="Search name, role, skill or language..."
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue"
          />
          <select
            id="talent-cat"
            onChange={inline('renderTalentBoard()')}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
          >
            <option value="ALL">All categories</option>
            <option>{'Engineering & CAD'}</option>
            <option>{'Marketing & Sales'}</option>
            <option>{'Admin & Hospitality'}</option>
            <option>{'Sports & Lifestyle'}</option>
          </select>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs mb-6">
          <div id="talent-sector-counts" className="flex flex-wrap items-center gap-2" />
        </div>
        <div id="talent-reco" className="hidden mb-6" />
        <div id="emp-free-strip" className="hidden mb-5" />
        <div className="flex flex-wrap justify-end items-center gap-3 mb-3">
          <div id="talent-bm-filter" className="hidden mr-auto" />
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            {'Show '}
            <select
              id="talent-limit"
              onChange={inline("setPageLimit('talent', this.value)")}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-cwNavy focus:outline-none focus:ring-2 focus:ring-cwBlue"
              aria-label="Number of items to display"
              defaultValue={'8'}
            >
              <option value="5">5</option>
              <option value="8">8</option>
              <option value="10">10</option>
              <option value="50">50</option>
              <option value="ALL">All</option>
            </select>
          </label>
          <div className="vt" data-view-for="talent" role="group" aria-label="Choose view">
            <button type="button" data-v="list" onClick={inline("setView('talent', 'list')")}>
              <i className="fa-solid fa-list" />
              {' List'}
            </button>
            <button type="button" data-v="box" onClick={inline("setView('talent', 'box')")}>
              <i className="fa-solid fa-table-cells-large" />
              {' Box'}
            </button>
          </div>
        </div>
        <div id="talent-grid" />
        <div id="talent-seeall" className="hidden mt-6 text-center" />
      </div>
    </section>
  );
}
