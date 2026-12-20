import { useMemo, useState } from 'react';

import {
  clearProvinces,
  filterProvinces,
  normalizeProvinces,
  provinceCountLabel,
  toggleProvince,
} from '../../resume/provinces';

export interface ProvincesPickerProps {
  selected: string[];
  onChange: (next: string[]) => void;
}

/** Searchable Cambodian provinces multi-select chips panel. */
export default function ProvincesPicker({ selected, onChange }: ProvincesPickerProps) {
  const [query, setQuery] = useState('');
  const current = useMemo(() => normalizeProvinces(selected), [selected]);
  const visible = useMemo(() => filterProvinces(query, current), [query, current]);
  const selectedSet = useMemo(() => new Set(current), [current]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-700">
            Preferred provinces{' '}
            <span
              id="rs-provinces-count"
              className="ml-1 rounded-full bg-cwBlueLight px-2 py-0.5 text-[10px] font-extrabold text-cwBlue"
            >
              {provinceCountLabel(current.length)}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Choose every Cambodian province where you would work. Your free-text location above still appears
            as your main location.
          </p>
        </div>
        <button
          type="button"
          id="rs-provinces-clear"
          onClick={() => {
            setQuery('');
            onChange(clearProvinces());
          }}
          disabled={current.length === 0}
          className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-cwBlue hover:bg-cwBlueLight disabled:cursor-not-allowed disabled:opacity-40"
        >
          Clear all
        </button>
      </div>

      <label htmlFor="rs-province-search" className="sr-only">
        Search provinces
      </label>
      <div className="relative mt-3">
        <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
        <input
          id="rs-province-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search provinces, e.g. Phnom Penh, Siem Reap..."
          autoComplete="off"
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-cwBlue"
        />
      </div>

      <div
        id="rs-provinces-panel"
        role="group"
        aria-label="Cambodian provinces"
        className="mt-3 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1"
      >
        {visible.map((province) => {
          const active = selectedSet.has(province);
          return (
            <button
              key={province}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(toggleProvince(current, province))}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold transition focus:outline-none focus:ring-2 focus:ring-cwBlue ${
                active
                  ? 'border-cwBlue bg-cwBlue text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-cwBlue hover:text-cwBlue'
              }`}
            >
              {active ? <i className="fa-solid fa-check text-[9px]" aria-hidden="true" /> : null}
              {province}
            </button>
          );
        })}
        {visible.length === 0 ? (
          <p className="w-full rounded-xl border border-dashed border-slate-300 px-3 py-3 text-center text-[11px] text-slate-500">
            No provinces match “{query.trim()}”.
          </p>
        ) : null}
      </div>
    </div>
  );
}
