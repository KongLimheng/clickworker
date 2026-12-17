import { useEffect } from 'react';

import { useSession } from '../auth/useSession';
import { companyInitials, jobTypeLabel, salaryText } from '../jobs/format';
import { useOverlayBodyLock } from '../jobs/hooks';
import { closeCompany, closeJobModal, closeJobSplit, openJobModal, openJobSplit } from '../jobs/store';
import { useJobs } from '../jobs/useJobs';

/** Turns a stored website string into a safe https link when it looks like a domain. */
function websiteHref(website: string): string | null {
  const trimmed = website.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return /^(https?:\/\/)[\w-]+(\.[\w-]+)+([^\s"'<>]*)?$/i.test(candidate) ? candidate : null;
}

export default function CompanyModal() {
  const state = useJobs();
  const session = useSession();
  const company = state.company;
  const item = company.company;

  useOverlayBodyLock(company.open);

  useEffect(() => {
    if (!company.open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeCompany();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [company.open]);

  if (!company.open) {
    return (
      <div
        id="company-modal"
        className="fixed inset-0 z-[60] hidden justify-center bg-slate-900/60 backdrop-blur-xs"
      />
    );
  }

  const contactName = item ? [item.contactName, item.contactTitle].filter(Boolean).join(' · ') : '';
  const website = item?.website ? websiteHref(item.website) : null;
  const isEmployer = session.status === 'authenticated' && session.user?.role === 'EMPLOYER';

  return (
    <div
      id="company-modal"
      className="fixed inset-0 z-[60] flex justify-center bg-slate-900/60 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCompany();
      }}
    >
      <div className="cm-card shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="cm-name">
        {company.loading ? (
          <div className="p-10 flex items-center justify-center bg-white rounded-2xl">
            <div role="status" className="text-sm font-semibold text-slate-500">
              <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" />
              Loading company profile…
            </div>
          </div>
        ) : company.error ? (
          <div className="p-10 flex flex-col items-center gap-4 bg-white rounded-2xl text-center">
            <div role="alert" className="text-sm font-semibold text-cwRed">
              {company.error}
            </div>
            <button
              type="button"
              onClick={() => closeCompany()}
              className="px-5 py-2.5 rounded-xl bg-cwBlue text-white text-sm font-bold"
            >
              Close
            </button>
          </div>
        ) : item ? (
          <>
            <div className="cm-head bg-gradient-to-r from-cwBlue to-cwBlueDark text-white flex items-center gap-4">
              <div id="cm-logo" className="shrink-0">
                {item.logoUrl ? (
                  <img
                    src={item.logoUrl}
                    alt={`${item.name} logo`}
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain bg-white rounded-2xl border border-slate-200 p-2"
                  />
                ) : (
                  <span
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-cwNavy text-white font-extrabold text-2xl flex items-center justify-center"
                    role="img"
                    aria-label={item.name}
                  >
                    {companyInitials(item.name)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="cm-name"
                  className="font-display font-extrabold text-xl sm:text-2xl leading-snug break-words"
                >
                  {item.name}
                </h3>
                <div id="cm-tags" className="flex flex-wrap gap-1.5 mt-2">
                  {[item.sector, item.size].filter(Boolean).map((tag) => (
                    <span key={tag} className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeCompany()}
                aria-label="Close"
                className="w-10 h-10 shrink-0 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition self-start"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="cm-body space-y-6">
              {item.description ? (
                <section id="cm-about-wrap">
                  <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-2">
                    About the company
                  </h4>
                  <p
                    id="cm-about"
                    className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words"
                  >
                    {item.description}
                  </p>
                </section>
              ) : null}
              <section>
                <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-3">
                  Company information
                </h4>
                <dl id="cm-facts" className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                  {item.sector ? (
                    <div className="flex gap-3 min-w-0">
                      <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                        <i className="fa-solid fa-layer-group" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                          Sector
                        </dt>
                        <dd className="font-semibold text-slate-800 break-words">{item.sector}</dd>
                      </div>
                    </div>
                  ) : null}
                  {item.size ? (
                    <div className="flex gap-3 min-w-0">
                      <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                        <i className="fa-solid fa-users" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                          Company size
                        </dt>
                        <dd className="font-semibold text-slate-800 break-words">{item.size}</dd>
                      </div>
                    </div>
                  ) : null}
                  {item.address ? (
                    <div className="flex gap-3 min-w-0">
                      <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                        <i className="fa-solid fa-location-dot" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                          Address
                        </dt>
                        <dd className="font-semibold text-slate-800 break-words">{item.address}</dd>
                      </div>
                    </div>
                  ) : null}
                  {contactName ? (
                    <div className="flex gap-3 min-w-0">
                      <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                        <i className="fa-solid fa-user-tie" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                          Contact person
                        </dt>
                        <dd className="font-semibold text-slate-800 break-words">{contactName}</dd>
                      </div>
                    </div>
                  ) : null}
                  {item.website ? (
                    <div className="flex gap-3 min-w-0">
                      <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                        <i className="fa-solid fa-globe" />
                      </span>
                      <div className="min-w-0">
                        <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                          Website
                        </dt>
                        <dd className="font-semibold text-slate-800 break-words">
                          {website ? (
                            <a
                              href={website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-cwBlue hover:underline"
                            >
                              {item.website}
                            </a>
                          ) : (
                            item.website
                          )}
                        </dd>
                      </div>
                    </div>
                  ) : null}
                  <div className="flex gap-3 min-w-0">
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center">
                      <i className="fa-solid fa-briefcase" />
                    </span>
                    <div className="min-w-0">
                      <dt className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                        Open positions
                      </dt>
                      <dd className="font-semibold text-slate-800 break-words">
                        {item.openJobs} job{item.openJobs === 1 ? '' : 's'} hiring now
                      </dd>
                    </div>
                  </div>
                </dl>
              </section>
              <section>
                <h4 className="font-display font-bold text-sm text-cwNavy uppercase tracking-wider mb-3">
                  {'Job posts '}
                  <span
                    id="cm-count"
                    className="ml-1 px-2 py-0.5 rounded-full bg-cwRed text-white text-xs align-middle"
                  >
                    {company.jobs.length}
                  </span>
                </h4>
                <div id="cm-jobs" className="space-y-3">
                  {company.jobs.length ? (
                    company.jobs.map((job) => (
                      <div
                        key={job.id}
                        className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border ${
                          job.id === company.highlightJobId
                            ? 'border-cwBlue bg-cwBlueLight/30'
                            : 'border-slate-200'
                        } hover:border-cwBlue transition`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-cwBlue leading-snug break-words">{job.title}</div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-600">
                            <span>
                              <i className="fa-solid fa-location-dot text-cwRed" /> {job.location}
                            </span>
                            <span className="font-bold text-cwNavy">
                              <i className="fa-solid fa-money-bill-wave text-emerald-600" />{' '}
                              {salaryText(job.salary)}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">
                              {jobTypeLabel(job.type)}
                            </span>
                            <span className="font-bold text-cwRed">
                              {job.posts} Post{job.posts === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          {!isEmployer ? (
                            <button
                              type="button"
                              onClick={() => {
                                closeCompany();
                                void openJobModal(job.id);
                              }}
                              className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-xs font-bold whitespace-nowrap"
                            >
                              <i className="fa-solid fa-bolt" /> Easy Apply
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              closeCompany();
                              closeJobModal();
                              closeJobSplit();
                              void openJobSplit(job.id);
                            }}
                            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-xs font-bold whitespace-nowrap"
                          >
                            See more <i className="fa-solid fa-arrow-right" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 text-sm text-slate-500">
                      This company has no open job posts right now.
                    </div>
                  )}
                </div>
              </section>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
