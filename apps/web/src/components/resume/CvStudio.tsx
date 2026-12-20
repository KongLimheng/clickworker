import { useEffect, useState } from 'react';

import { CV_TEMPLATES, cvFileName, getCvTemplate, normalizeCvTemplate } from '../../resume/cvTemplates';
import { readResumeDraftFromDom } from '../../resume/dom';
import { RESUME_CHANGED_EVENT } from '../../resume/events';
import type { CvPreviewData, CvTemplateId } from '../../resume/types';

export interface CvStudioProps {
  template: CvTemplateId;
  onTemplateChange: (template: CvTemplateId) => void;
  resumeId: string | null;
  /** Changes when React-managed resume fields update so the preview refreshes. */
  refreshKey: string;
}

const EMPTY_PREVIEW: CvPreviewData = {
  applicantName: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  provinces: [],
  summary: '',
  highlights: [],
  experience: [],
  education: [],
  certifications: [],
  skills: [],
  languages: [],
  tools: '',
  availability: '',
  references: [],
};

function readPreview(): CvPreviewData {
  return typeof document === 'undefined' ? EMPTY_PREVIEW : readResumeDraftFromDom().preview;
}

function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

interface StatusMessage {
  kind: 'success' | 'error' | 'info';
  text: string;
}

/** CV Studio: template picker, live A4 preview, PDF download and CV attachment. */
export default function CvStudio({ template, onTemplateChange, resumeId, refreshKey }: CvStudioProps) {
  const [preview, setPreview] = useState<CvPreviewData>(readPreview);
  const [busy, setBusy] = useState<'download' | 'attach' | null>(null);
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const definition = getCvTemplate(template);

  useEffect(() => {
    const refresh = () => setPreview(readPreview());
    refresh();
    const modal = document.getElementById('resume-modal');
    modal?.addEventListener('input', refresh);
    modal?.addEventListener('change', refresh);
    window.addEventListener(RESUME_CHANGED_EVENT, refresh);
    return () => {
      modal?.removeEventListener('input', refresh);
      modal?.removeEventListener('change', refresh);
      window.removeEventListener(RESUME_CHANGED_EVENT, refresh);
    };
  }, [refreshKey, template]);

  const canBuild = Boolean(preview.applicantName.trim() || preview.headline.trim());

  const buildPdf = () => {
    if (!canBuild) {
      setStatus({ kind: 'error', text: 'Add your name or resume title before generating the CV PDF.' });
      return null;
    }
    const build = window.buildResumePdf;
    if (!build) {
      setStatus({ kind: 'error', text: 'The PDF tool is still loading. Try again in a moment.' });
      return null;
    }
    const { legacy } = readResumeDraftFromDom();
    try {
      return { legacy, result: build(legacy as unknown as Record<string, unknown>, template) };
    } catch {
      setStatus({ kind: 'error', text: 'Could not generate the PDF. Check the form and try again.' });
      return null;
    }
  };

  const handleDownload = () => {
    setBusy('download');
    setStatus(null);
    const built = buildPdf();
    if (built) {
      const { preview: fresh } = readResumeDraftFromDom();
      downloadBlob(built.result.blob, cvFileName(fresh));
      setStatus({
        kind: built.result.skipped ? 'info' : 'success',
        text: built.result.skipped
          ? 'PDF downloaded. Text in non-Latin scripts (such as Khmer) is left out of the PDF.'
          : `PDF downloaded using the ${definition.name} template.`,
      });
    }
    setBusy(null);
  };

  const handleAttach = async () => {
    if (busy) return;
    setBusy('attach');
    setStatus(null);
    const built = buildPdf();
    const bridge = window.cwResumeBridge;
    if (!built || !bridge) {
      if (!bridge)
        setStatus({ kind: 'error', text: 'Attachment is unavailable right now. Refresh and try again.' });
      setBusy(null);
      return;
    }
    const { preview: fresh } = readResumeDraftFromDom();
    const file = new File([built.result.blob], cvFileName(fresh), { type: 'application/pdf' });
    try {
      if (resumeId && bridge.isApiResumeId(resumeId)) {
        const uploaded = await bridge.attachResumeFile(resumeId, file, 'CV');
        window.addResumeFileFromServer?.(uploaded);
        setStatus({ kind: 'success', text: 'CV Studio PDF uploaded and attached as your CV.' });
        window.showToast?.('CV Studio PDF attached as CV');
      } else {
        if (!window.attachCvStudioPdf) throw new Error('Attachment is not ready yet. Try again in a moment.');
        window.attachCvStudioPdf(file);
        setStatus({
          kind: 'success',
          text: 'CV Studio PDF attached to the form — it uploads when you save the resume.',
        });
        window.showToast?.('CV Studio PDF attached. Save the resume to upload it.');
      }
    } catch (error) {
      const message = bridge.errorMessage(error);
      setStatus({ kind: 'error', text: message });
      window.showToast?.(message);
    } finally {
      setBusy(null);
    }
  };

  const contactLine = [preview.email, preview.phone, preview.location].filter(Boolean).join('  •  ');
  const provinceLine = preview.provinces.join(', ');

  return (
    <div id="rs-cv-studio" className="rounded-2xl border border-blue-200 bg-cwBlueLight/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-cwBlue">
            <i className="fa-solid fa-file-lines" aria-hidden="true" />
            CV Studio
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            Pick a template, preview it live from this form, then download the PDF or attach it as your CV.
          </p>
        </div>
        <span className="rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-bold text-slate-500 ring-1 ring-blue-200">
          PDF only — references are included
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="space-y-3">
          <div role="radiogroup" aria-label="CV template" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CV_TEMPLATES.map((option) => {
              const active = option.id === template;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${option.name} CV template`}
                  onClick={() => onTemplateChange(normalizeCvTemplate(option.id))}
                  className={`rounded-xl border bg-white p-2.5 text-left transition focus:outline-none focus:ring-2 focus:ring-cwBlue ${
                    active
                      ? 'border-cwBlue ring-1 ring-cwBlue shadow-sm'
                      : 'border-slate-200 hover:border-cwBlue'
                  }`}
                >
                  <span className={`block h-6 rounded-md ${option.swatchClass}`} aria-hidden="true" />
                  <span className="mt-2 flex items-center justify-between gap-1 text-xs font-bold text-slate-800">
                    {option.name}
                    {active ? (
                      <i className="fa-solid fa-circle-check text-cwBlue" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-snug text-slate-500">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-500">
            <div className="font-bold text-slate-700">Selected template: {definition.name}</div>
            <p className="mt-1">
              Download the PDF with this template, or attach it as a CV file on your resume. You can attach
              more than one version.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              id="rs-cv-download"
              onClick={handleDownload}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-cwBlue px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-cwBlueDark disabled:opacity-60"
            >
              <i
                className={`fa-solid ${busy === 'download' ? 'fa-spinner fa-spin' : 'fa-file-arrow-down'}`}
                aria-hidden="true"
              />
              {busy === 'download' ? 'Generating...' : 'Download PDF'}
            </button>
            <button
              type="button"
              id="rs-cv-attach"
              onClick={() => {
                void handleAttach();
              }}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-cwBlue bg-white px-3.5 py-2.5 text-xs font-bold text-cwBlue transition hover:bg-cwBlueLight disabled:opacity-60"
            >
              <i
                className={`fa-solid ${busy === 'attach' ? 'fa-spinner fa-spin' : 'fa-paperclip'}`}
                aria-hidden="true"
              />
              {busy === 'attach' ? 'Attaching...' : 'Attach as CV'}
            </button>
          </div>

          {status ? (
            <p
              role={status.kind === 'error' ? 'alert' : 'status'}
              aria-live={status.kind === 'error' ? undefined : 'polite'}
              className={`rounded-xl px-3 py-2 text-[11px] font-semibold ${
                status.kind === 'error'
                  ? 'bg-cwRedLight text-cwRed'
                  : status.kind === 'success'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {status.text}
            </p>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 p-3">
          <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Live preview</span>
            <span>{definition.name}</span>
          </div>
          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-slate-200">
            <div className={definition.headerClass}>
              <div className={definition.nameClass}>{preview.applicantName || 'Your Name'}</div>
              <div className={`mt-0.5 ${definition.headlineClass}`}>
                {preview.headline || 'Your headline'}
              </div>
              {contactLine ? <div className={`mt-1.5 ${definition.contactClass}`}>{contactLine}</div> : null}
              {provinceLine ? (
                <div className={`mt-0.5 ${definition.contactClass}`}>Open to: {provinceLine}</div>
              ) : null}
            </div>
            <div className="space-y-2.5 px-4 py-3">
              {preview.summary ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    Professional summary
                  </div>
                  <p className="mt-1 text-[7.5px] leading-relaxed text-slate-700">{preview.summary}</p>
                </section>
              ) : null}

              {preview.highlights.length > 0 ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    Career highlights
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-3 text-[7.5px] leading-relaxed text-slate-700">
                    {preview.highlights.slice(0, 3).map((item, index) => (
                      <li key={`${index}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {preview.experience.length > 0 ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    Professional experience
                  </div>
                  <div className="mt-1 space-y-1.5">
                    {preview.experience.slice(0, 3).map((entry, index) => (
                      <div key={`${index}-${entry.title}-${entry.company}`}>
                        <div className="text-[8px] font-bold text-slate-800">{entry.title || 'Role'}</div>
                        <div className="text-[7.5px] font-semibold text-cwBlue">
                          {[entry.company, entry.period, entry.location].filter(Boolean).join(' • ')}
                        </div>
                        {entry.duties.slice(0, 2).map((duty, dutyIndex) => (
                          <div
                            key={`${dutyIndex}-${duty}`}
                            className="text-[7.5px] leading-relaxed text-slate-600"
                          >
                            • {duty}
                          </div>
                        ))}
                        {entry.wins.slice(0, 1).map((win, winIndex) => (
                          <div
                            key={`w-${winIndex}-${win}`}
                            className="text-[7.5px] leading-relaxed text-slate-600"
                          >
                            ★ {win}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {preview.education.length > 0 || preview.certifications.length > 0 ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    Education & certifications
                  </div>
                  <div className="mt-1 space-y-0.5 text-[7.5px] leading-relaxed text-slate-700">
                    {preview.education.slice(0, 2).map((entry, index) => (
                      <div key={`edu-${index}`}>
                        <span className="font-bold">{entry.degree}</span>
                        {[entry.institution, entry.year].filter(Boolean).length
                          ? ` — ${[entry.institution, entry.year].filter(Boolean).join(', ')}`
                          : ''}
                      </div>
                    ))}
                    {preview.certifications.slice(0, 2).map((entry, index) => (
                      <div key={`cert-${index}`}>
                        <span className="font-bold">{entry.program}</span>
                        {[entry.issuer, entry.year].filter(Boolean).length
                          ? ` — ${[entry.issuer, entry.year].filter(Boolean).join(', ')}`
                          : ''}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {preview.skills.length > 0 || preview.languages.length > 0 ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    Skills & languages
                  </div>
                  <div className="mt-1 text-[7.5px] leading-relaxed text-slate-700">
                    {preview.skills.length > 0 ? <div>Skills: {preview.skills.join(' • ')}</div> : null}
                    {preview.languages.length > 0 ? (
                      <div>Languages: {preview.languages.join(' • ')}</div>
                    ) : null}
                    {preview.availability ? <div>Availability: {preview.availability}</div> : null}
                  </div>
                </section>
              ) : null}

              {preview.references.length > 0 ? (
                <section>
                  <div
                    className={`border-b pb-0.5 ${definition.sectionTitleClass} ${definition.sectionRuleClass}`}
                  >
                    References
                  </div>
                  <div className="mt-1 space-y-0.5 text-[7.5px] leading-relaxed text-slate-700">
                    {preview.references.map((reference, index) => (
                      <div key={`${index}-${reference.name}`}>
                        <span className="font-bold">{reference.name || 'Reference'}</span>
                        {[reference.position, reference.phone, reference.email].filter(Boolean).length
                          ? ` — ${[reference.position, reference.phone, reference.email].filter(Boolean).join(', ')}`
                          : ''}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {!preview.summary && preview.experience.length === 0 && preview.education.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-[9px] text-slate-400">
                  Start filling in the form and your CV preview will appear here.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
