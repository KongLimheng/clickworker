import { useRef } from 'react';

import {
  canAddReference,
  emptyReference,
  MAX_RESUME_REFERENCES,
  validateReferenceRow,
} from '../../resume/references';
import type { ResumeReferenceForm } from '../../resume/types';

export interface ReferencesEditorProps {
  rows: ResumeReferenceForm[];
  onChange: (rows: ResumeReferenceForm[]) => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-cwBlue';

/** Optional references editor bound to Resume.references (PDF only). */
export default function ReferencesEditor({ rows, onChange }: ReferencesEditorProps) {
  const keySeq = useRef(0);

  const addRow = () => {
    if (!canAddReference(rows)) return;
    keySeq.current += 1;
    onChange([...rows, emptyReference(`ref-new-${keySeq.current}`)]);
  };

  const updateRow = (key: string, field: keyof Omit<ResumeReferenceForm, 'key'>, value: string) => {
    onChange(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  };

  const removeRow = (key: string) => {
    onChange(rows.filter((row) => row.key !== key));
  };

  const nonBlank = rows.filter(
    (row) => row.name.trim() || row.position.trim() || row.phone.trim() || row.email.trim(),
  ).length;

  return (
    <div id="rs-references-section" className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-700">
            References <span className="font-normal text-slate-400">(optional)</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Add up to {MAX_RESUME_REFERENCES} people. References appear on the generated CV PDF only — never
            on the Talent Board.
          </p>
        </div>
        <button
          type="button"
          id="rs-add-reference"
          onClick={addRow}
          disabled={!canAddReference(rows)}
          className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-cwBlue hover:bg-cwBlueLight disabled:cursor-not-allowed disabled:opacity-40"
        >
          + Add reference
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white/70 px-3 py-4 text-center text-[11px] text-slate-500">
          No references added yet. You can leave this empty.
        </p>
      ) : (
        <div id="rs-reference-list" className="mt-3 space-y-3">
          {rows.map((row, index) => {
            const error = validateReferenceRow(row);
            const number = index + 1;
            return (
              <div
                key={row.key}
                id={`rs-ref-${index}`}
                className="rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Reference {number}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    aria-label={`Remove reference ${number}`}
                    className="rounded-md px-2 py-1 text-[11px] font-bold text-cwRed hover:bg-cwRedLight"
                  >
                    <i className="fa-solid fa-xmark mr-1" aria-hidden="true" />
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Full name *
                    <input
                      id={`rs-ref-${index}-name`}
                      type="text"
                      value={row.name}
                      onChange={(event) => updateRow(row.key, 'name', event.target.value)}
                      placeholder="e.g. Sophea Lim"
                      aria-invalid={error && !row.name.trim() ? 'true' : undefined}
                      className={`mt-1 ${INPUT_CLASS}`}
                    />
                  </label>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Position / company
                    <input
                      type="text"
                      value={row.position}
                      onChange={(event) => updateRow(row.key, 'position', event.target.value)}
                      placeholder="e.g. HR Manager, Angkor Group"
                      className={`mt-1 ${INPUT_CLASS}`}
                    />
                  </label>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Phone
                    <input
                      type="tel"
                      inputMode="tel"
                      value={row.phone}
                      onChange={(event) => updateRow(row.key, 'phone', event.target.value)}
                      placeholder="e.g. +855 12 345 678"
                      className={`mt-1 ${INPUT_CLASS}`}
                    />
                  </label>
                  <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Email
                    <input
                      type="email"
                      autoComplete="off"
                      value={row.email}
                      onChange={(event) => updateRow(row.key, 'email', event.target.value)}
                      placeholder="e.g. ref@email.com"
                      className={`mt-1 ${INPUT_CLASS}`}
                    />
                  </label>
                </div>
                {error ? (
                  <p role="alert" className="mt-2 text-[11px] font-semibold text-cwRed">
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-2 text-[10px] text-slate-400">
        {nonBlank} of {MAX_RESUME_REFERENCES} references added
      </div>
    </div>
  );
}
