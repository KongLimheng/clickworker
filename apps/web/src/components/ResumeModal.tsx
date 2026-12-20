import { useEffect, useRef, useState } from 'react';

import { inline } from '../legacy/inline';
import { AVAILABILITY_PRESETS, isAvailabilityPreset, normalizeAvailability } from '../resume/availability';
import { normalizeCvTemplate } from '../resume/cvTemplates';
import { notifyResumeChanged } from '../resume/events';
import { validateCambodianPhone } from '../resume/phone';
import { normalizeProvinces } from '../resume/provinces';
import { normalizeReferenceRows, referencesToFormRows, validateReferences } from '../resume/references';
import type { CvTemplateId, ResumeFormBridge, ResumeReferenceForm } from '../resume/types';
import CoverImageField from './resume/CoverImageField';
import CvStudio from './resume/CvStudio';
import ProvincesPicker from './resume/ProvincesPicker';
import ReferencesEditor from './resume/ReferencesEditor';

export default function ResumeModal() {
  const [provinces, setProvinces] = useState<string[]>([]);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [references, setReferences] = useState<ResumeReferenceForm[]>([]);
  const [cvTemplate, setCvTemplate] = useState<CvTemplateId>('slate');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [availabilityValue, setAvailabilityValue] = useState('');
  const [currentResumeId, setCurrentResumeId] = useState<string | null>(null);
  const refKey = useRef(0);
  const provincesRef = useRef<string[]>([]);
  const coverUrlRef = useRef<string | null>(null);
  const referencesRef = useRef<ResumeReferenceForm[]>([]);
  const cvTemplateRef = useRef<CvTemplateId>('slate');

  const updateProvinces = (next: string[]) => {
    const normalized = normalizeProvinces(next);
    provincesRef.current = normalized;
    setProvinces(normalized);
    notifyResumeChanged();
  };

  const updateCoverUrl = (next: string | null) => {
    const normalized = next && next.trim() ? next.trim() : null;
    coverUrlRef.current = normalized;
    setCoverUrl(normalized);
    notifyResumeChanged();
  };

  const updateReferences = (next: ResumeReferenceForm[]) => {
    referencesRef.current = next;
    setReferences(next);
    notifyResumeChanged();
  };

  const updateTemplate = (next: CvTemplateId) => {
    const normalized = normalizeCvTemplate(next);
    cvTemplateRef.current = normalized;
    setCvTemplate(normalized);
    notifyResumeChanged();
  };

  const chooseAvailabilityPreset = (value: string) => {
    const input = document.getElementById('rs-avail') as HTMLInputElement | null;
    const next = normalizeAvailability(value);
    if (input) {
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    }
    setAvailabilityValue(next);
  };

  useEffect(() => {
    const collect = () => ({
      provinces: normalizeProvinces(provincesRef.current),
      coverUrl: coverUrlRef.current,
      references: normalizeReferenceRows(referencesRef.current),
      cvTemplate: normalizeCvTemplate(cvTemplateRef.current),
    });

    const validate = (): boolean => {
      const phone = document.getElementById('rs-phone') as HTMLInputElement | null;
      const phoneResult = validateCambodianPhone(phone?.value ?? '');
      setPhoneError(phoneResult.error);
      if (!phoneResult.valid) {
        phone?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        phone?.focus({ preventScroll: true });
        window.showToast?.(phoneResult.error ?? 'Enter a valid phone number.');
        return false;
      }
      const referenceError = validateReferences(referencesRef.current);
      if (referenceError) {
        const input = document.getElementById(
          `rs-ref-${referenceError.index}-name`,
        ) as HTMLInputElement | null;
        input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input?.focus({ preventScroll: true });
        window.showToast?.(`Reference ${referenceError.index + 1}: ${referenceError.message}`);
        return false;
      }
      return true;
    };

    const bridge: ResumeFormBridge = {
      load(resume) {
        refKey.current += 1;
        const nextProvinces = normalizeProvinces(resume?.provinces ?? []);
        const nextCover =
          typeof resume?.coverUrl === 'string' && resume.coverUrl.trim() ? resume.coverUrl.trim() : null;
        const nextReferences = referencesToFormRows(resume?.references, `ref-${refKey.current}`);
        const nextTemplate = normalizeCvTemplate(resume?.cvTemplate);
        provincesRef.current = nextProvinces;
        coverUrlRef.current = nextCover;
        referencesRef.current = nextReferences;
        cvTemplateRef.current = nextTemplate;
        setProvinces(nextProvinces);
        setCoverUrl(nextCover);
        setReferences(nextReferences);
        setCvTemplate(nextTemplate);
        setCurrentResumeId(typeof resume?.id === 'string' && resume.id ? resume.id : null);
        const phone = document.getElementById('rs-phone') as HTMLInputElement | null;
        setPhoneError(validateCambodianPhone(phone?.value ?? resume?.phone ?? '').error);
        const availability = document.getElementById('rs-avail') as HTMLInputElement | null;
        setAvailabilityValue(normalizeAvailability(availability?.value ?? resume?.availability ?? ''));
        notifyResumeChanged();
      },
      collect,
      validate,
      getState: collect,
    };

    window.cwResumeForm = bridge;
    return () => {
      if (window.cwResumeForm === bridge) delete window.cwResumeForm;
    };
  }, []);

  useEffect(() => {
    const phone = document.getElementById('rs-phone') as HTMLInputElement | null;
    const availability = document.getElementById('rs-avail') as HTMLInputElement | null;
    if (!phone) return undefined;
    const checkPhone = () => setPhoneError(validateCambodianPhone(phone.value).error);
    const syncAvailability = () => setAvailabilityValue(normalizeAvailability(availability?.value ?? ''));
    phone.addEventListener('input', checkPhone);
    phone.addEventListener('blur', checkPhone);
    availability?.addEventListener('input', syncAvailability);
    availability?.addEventListener('change', syncAvailability);
    return () => {
      phone.removeEventListener('input', checkPhone);
      phone.removeEventListener('blur', checkPhone);
      availability?.removeEventListener('input', syncAvailability);
      availability?.removeEventListener('change', syncAvailability);
    };
  }, []);

  const cvRefreshKey = `${provinces.join('|')}#${coverUrl ?? ''}#${references
    .map((row) => `${row.key}:${row.name}:${row.position}:${row.phone}:${row.email}`)
    .join('|')}#${cvTemplate}`;

  return (
    <div
      id="resume-modal"
      className="fixed inset-0 z-50 hidden items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="bg-gradient-to-r from-cwBlue to-cwBlueDark p-6 text-white flex items-start justify-between gap-4">
          <div>
            <h3 id="resume-modal-title" className="font-display font-extrabold text-xl">
              New resume
            </h3>
            <p className="text-xs text-blue-100 mt-1">
              Make as many resumes as you need, one per role. Published resumes appear on the Talent Board for
              employers.
            </p>
          </div>
          <button
            type="button"
            onClick={inline('closeResumeModal()')}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <form onSubmit={inline('submitResume(event)')} className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
          <div className="flex items-center gap-4">
            <div
              id="rs-photo-preview"
              className="w-20 h-20 rounded-2xl bg-cwBlueLight text-cwBlue flex items-center justify-center overflow-hidden shrink-0 text-2xl"
            >
              <i className="fa-solid fa-user" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700 mb-1.5">Applicant photo</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={inline("document.getElementById('rs-photo-input').click()")}
                  className="px-3 py-2 rounded-xl bg-cwBlueLight text-cwBlue text-xs font-bold hover:bg-blue-100"
                >
                  <i className="fa-solid fa-camera" />
                  {' Upload photo'}
                </button>
                <button
                  type="button"
                  id="rs-photo-remove"
                  onClick={inline('removeResumePhoto()')}
                  className="hidden px-3 py-2 rounded-xl text-cwRed text-xs font-bold hover:bg-cwRedLight"
                >
                  Remove
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                A clear, front-facing photo works best. It is shown on your resume when published.
              </p>
              <input
                type="file"
                id="rs-photo-input"
                accept="image/*"
                className="hidden"
                onChange={inline('onResumePhoto(this)')}
              />
            </div>
          </div>
          <CoverImageField coverUrl={coverUrl} onChange={updateCoverUrl} />
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{"Applicant's name *"}</label>
            <input
              type="text"
              id="rs-applicant"
              required
              placeholder="Full name shown as the resume headline"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              id="rs-headline"
              required
              placeholder="e.g. Assistant Civil Engineer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
          </div>
          <div className="rounded-2xl border border-blue-200 bg-cwBlueLight/40 p-4 space-y-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Attach files (CV, certificates, portfolio)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="rs-file-kind"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="CV">As CV</option>
                <option value="Other">As other file</option>
              </select>
              <button
                type="button"
                onClick={inline("document.getElementById('rs-file-input').click()")}
                className="px-3 py-2 rounded-xl bg-cwBlueLight text-cwBlue text-xs font-bold hover:bg-blue-100"
              >
                <i className="fa-solid fa-paperclip" />
                {' Attach file'}
              </button>
              <input
                type="file"
                id="rs-file-input"
                multiple
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                className="hidden"
                onChange={inline('onResumeFiles(this)')}
              />
            </div>
            <div id="rs-file-list" className="mt-2 space-y-1.5" />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Up to 5 files, 30 MB each (PDF, Word, TXT or image). Employers can download them from your
              published resume.
            </p>
            <div>
              <button
                type="button"
                id="ai-summary-btn"
                onClick={inline('generateResumeSummary()')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition disabled:opacity-60 shadow-sm"
              >
                <i className="fa-solid fa-wand-magic-sparkles" />
                <span>Generate with AI</span>
              </button>
              <p className="text-[11px] text-slate-500 mt-1.5">
                The AI reads your attached CV and fills in the resume fields below. Anything you already typed
                is kept.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
              <select
                id="rs-category"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              >
                <option value="">Select…</option>
                <option>{'Engineering & CAD'}</option>
                <option>{'Marketing & Sales'}</option>
                <option>{'Admin & Hospitality'}</option>
                <option>{'Sports & Lifestyle'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Work type *</label>
              <select
                id="rs-type"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              >
                <option value="">Select…</option>
                <option>Full-time</option>
                <option>Part-time</option>
                <option>Freelance</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Expected salary</label>
              <input
                type="text"
                id="rs-salary"
                placeholder="e.g. $400 – $600"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Location *</label>
              <input
                type="text"
                id="rs-location"
                required
                placeholder="Phnom Penh"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Years of experience</label>
              <input
                type="number"
                id="rs-years"
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
          </div>
          <ProvincesPicker selected={provinces} onChange={updateProvinces} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Key skills *</label>
              <input
                type="text"
                id="rs-skills"
                required
                placeholder="e.g. AutoCAD, Excel"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Languages *</label>
              <input
                type="text"
                id="rs-langs"
                required
                placeholder="e.g. Khmer (Native) | English (Professional Working)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="rs-summary" className="block text-xs font-bold text-slate-700">
                Professional summary *
              </label>
            </div>
            <textarea
              id="rs-summary"
              rows={3}
              required
              placeholder="Who you are and what you do best..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              <i className="fa-solid fa-wand-magic-sparkles text-cwBlue" />
              {' Attach your CV below (as CV), then press '}
              <b>Generate with AI</b>. The summary is written from your CV file and the details above. You can
              edit it afterwards.
            </p>
          </div>
          <div className="space-y-4 pt-3 border-t border-slate-200">
            <div className="text-xs font-extrabold uppercase tracking-wider text-cwBlue">
              Resume template sections
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Career highlights (one per line)
              </label>
              <textarea
                id="rs-highlights"
                rows={3}
                placeholder="e.g. Reduced time-to-hire by 40% through a new recruitment workflow"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">Professional experience</label>
                <button
                  type="button"
                  onClick={inline("addRow('exp')")}
                  className="text-[11px] font-bold text-cwBlue hover:underline"
                >
                  + Add job
                </button>
              </div>
              <div id="rs-exp-list" className="space-y-3" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">Education</label>
                <button
                  type="button"
                  onClick={inline("addRow('edu')")}
                  className="text-[11px] font-bold text-cwBlue hover:underline"
                >
                  + Add education
                </button>
              </div>
              <div id="rs-edu-list" className="space-y-3" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">{'Certifications & training'}</label>
                <button
                  type="button"
                  onClick={inline("addRow('cert')")}
                  className="text-[11px] font-bold text-cwBlue hover:underline"
                >
                  + Add certification
                </button>
              </div>
              <div id="rs-cert-list" className="space-y-3" />
            </div>
            <ReferencesEditor rows={references} onChange={updateReferences} />
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{'Systems & tools'}</label>
              <textarea
                id="rs-tools"
                rows={2}
                placeholder="e.g. AutoCAD, MS Excel, Manatal ATS"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone number</label>
                <input
                  id="rs-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="e.g. +855 12 345 678"
                  aria-invalid={phoneError ? 'true' : undefined}
                  aria-describedby={phoneError ? 'rs-phone-hint rs-phone-error' : 'rs-phone-hint'}
                  className={`w-full px-3 py-2 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue ${
                    phoneError ? 'border-cwRed' : 'border-slate-300'
                  }`}
                />
                <p id="rs-phone-hint" className="text-[10px] text-slate-400 mt-1">
                  Shown to employers after they unlock your resume.
                </p>
                {phoneError ? (
                  <p id="rs-phone-error" role="alert" className="text-[11px] font-semibold text-cwRed mt-1">
                    {phoneError}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                <input
                  id="rs-email"
                  type="email"
                  autoComplete="email"
                  placeholder="e.g. name@email.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Availability</label>
                <input
                  id="rs-avail"
                  placeholder="Available immediately"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
                <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label="Availability presets">
                  {AVAILABILITY_PRESETS.map((preset) => {
                    const active = isAvailabilityPreset(availabilityValue, preset);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => chooseAvailabilityPreset(preset.value)}
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition focus:outline-none focus:ring-2 focus:ring-cwBlue ${
                          active
                            ? 'border-cwBlue bg-cwBlueLight text-cwBlue'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-cwBlue hover:text-cwBlue'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Telegram</label>
                <input
                  id="rs-telegram"
                  placeholder="@username"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">LinkedIn</label>
                <input
                  id="rs-linkedin"
                  placeholder="linkedin.com/in/name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
                />
              </div>
            </div>
          </div>
          <CvStudio
            template={cvTemplate}
            onTemplateChange={updateTemplate}
            resumeId={currentResumeId}
            refreshKey={cvRefreshKey}
          />
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Other background notes (optional)
            </label>
            <textarea
              id="rs-background"
              rows={2}
              placeholder="Anything else employers should know..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"
            />
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span>
                {'Resume completeness '}
                <span id="rs-complete-count" className="font-semibold text-slate-400 ml-1" />
              </span>
              <span id="rs-complete-pct">0%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 overflow-hidden mt-1.5">
              <div
                id="rs-complete-bar"
                className="h-full bg-cwBlue transition-all"
                style={{ width: '0%' } as React.CSSProperties}
              />
            </div>
            <div id="rs-complete-note" className="text-[11px] text-slate-500 mt-2" />
          </div>
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-cwBlueLight/50 border border-blue-200 cursor-pointer">
            <input type="checkbox" id="rs-publish" defaultChecked className="mt-0.5 w-4 h-4 accent-cwBlue" />
            <span className="text-xs text-slate-700">
              <b className="text-cwNavy">Request publishing on the Talent Board.</b>
              {
                ' Admin reviews every resume first. Once approved, employers see your resume and, once logged in, your phone and email. Uncheck to keep it as a private draft.'
              }
            </span>
          </label>
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={inline('closeResumeModal()')}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold shadow-md"
            >
              Save resume
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
