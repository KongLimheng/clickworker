import { useEffect, useRef, useState } from 'react';

import { useSession } from '../auth/useSession';
import { POSTJOB_AD_SESSION_KEY, shouldShowPostJobAd } from '../home/logic';
import { session } from '../auth/session';
import { openPostJobModal } from '../jobs/store';

/** Reads the once-per-session marker without letting private mode break the popup. */
function readAdSeen(): boolean {
  try {
    return window.sessionStorage.getItem(POSTJOB_AD_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/** Marks the popup as seen for the rest of this browser session. */
function markAdSeen(): void {
  try {
    window.sessionStorage.setItem(POSTJOB_AD_SESSION_KEY, '1');
  } catch {
    // Session storage can be blocked; the popup still works for this page view.
  }
}

/** Guest-only Post-a-Job ad popup shown once per session, after the page settles. */
export default function PostJobAdPopup() {
  const auth = useSession();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const close = () => setOpen(false);

  useEffect(() => {
    if (auth.status !== 'anonymous') {
      setOpen(false);
      return undefined;
    }
    let timer: number | undefined;
    const tryOpen = () => {
      const authModalOpen = document.querySelector('#auth-modal:not(.hidden)') !== null;
      if (
        !shouldShowPostJobAd({
          authenticated: session.getSnapshot().status === 'authenticated',
          authModalOpen,
          seen: readAdSeen(),
        })
      ) {
        return;
      }
      markAdSeen();
      setOpen(true);
    };
    const schedule = () => {
      timer = window.setTimeout(tryOpen, 1200);
    };
    if (window.legacyReady) schedule();
    else window.addEventListener('legacy-ready', schedule, { once: true });
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('legacy-ready', schedule);
    };
  }, [auth.status]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      id="postjob-ad"
      ref={dialogRef}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="postjob-ad-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
        <button
          type="button"
          ref={closeRef}
          id="postjob-ad-close"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition"
          aria-label="Close"
          onClick={close}
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
        <div
          className="px-6 pt-8 pb-6 text-white text-center"
          style={{ background: 'linear-gradient(135deg,#0B1F3A 0%,#0066CC 60%,#E60000 100%)' }}
        >
          <span className="inline-block text-[11px] font-extrabold uppercase tracking-wider bg-amber-400 text-slate-900 px-2.5 py-1 rounded-md">
            Hiring?
          </span>
          <div className="w-14 h-14 mx-auto mt-4 rounded-2xl bg-white/15 flex items-center justify-center text-2xl">
            <i className="fa-solid fa-briefcase" aria-hidden="true" />
          </div>
          <h3 id="postjob-ad-title" className="font-display font-extrabold text-2xl sm:text-3xl mt-3">
            Post a Job
          </h3>
          <p className="text-sm text-white/90 mt-2">
            Reach thousands of job seekers across Cambodia and find the right candidates faster with AI skill
            matching.
          </p>
        </div>
        <div className="p-6">
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <i className="fa-solid fa-circle-check text-cwBlue mt-0.5" aria-hidden="true" />
              <span>Publish your vacancy in minutes</span>
            </li>
            <li className="flex items-start gap-2">
              <i className="fa-solid fa-circle-check text-cwBlue mt-0.5" aria-hidden="true" />
              <span>Get recommended applicants for every opening</span>
            </li>
            <li className="flex items-start gap-2">
              <i className="fa-solid fa-circle-check text-cwBlue mt-0.5" aria-hidden="true" />
              <span>Get 5 resumes FREE with a new Employer HR account</span>
            </li>
          </ul>
          <button
            type="button"
            id="postjob-ad-cta"
            className="mt-5 w-full py-3 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
            onClick={() => {
              close();
              openPostJobModal();
            }}
          >
            <i className="fa-solid fa-plus" aria-hidden="true" />
            <span>Post a Job</span>
          </button>
          <button
            type="button"
            id="postjob-ad-later"
            className="mt-2 w-full py-2 text-xs font-semibold text-slate-500 hover:text-cwNavy transition"
            onClick={close}
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
