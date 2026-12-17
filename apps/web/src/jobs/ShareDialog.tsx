/**
 * Share dialog for a single job. Shows social links, a copy-link button and
 * the native share sheet when the browser supports it.
 */
import { useState } from 'react';

import type { JobDto } from '@repo/contracts';

import { closeShareJob, showJobToast } from './store';

/** Props for the share dialog. */
export interface ShareDialogProps {
  job: JobDto | null;
}

/** Builds the social/native share links for a job URL and title. */
function buildLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    {
      name: 'Facebook',
      icon: 'fa-brands fa-facebook',
      color: '#1877f2',
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    },
    {
      name: 'Telegram',
      icon: 'fa-brands fa-telegram',
      color: '#229ed9',
      href: `https://t.me/share/url?url=${u}&text=${t}`,
    },
    {
      name: 'LinkedIn',
      icon: 'fa-brands fa-linkedin',
      color: '#0a66c2',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
    {
      name: 'WhatsApp',
      icon: 'fa-brands fa-whatsapp',
      color: '#1faa53',
      href: `https://wa.me/?text=${t}%20${u}`,
    },
    {
      name: 'X',
      icon: 'fa-brands fa-x-twitter',
      color: '#000',
      href: `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
    },
  ] as const;
}

/** Renders the job share modal when a job is selected in the store. */
export function ShareDialog({ job }: ShareDialogProps) {
  const [copied, setCopied] = useState(false);
  if (!job) return null;

  const url = `${window.location.href.split('#')[0]}#job-${encodeURIComponent(job.id)}`;
  const text = `${job.title} at ${job.companyName} (${job.location})`;
  const links = buildLinks(url, text);
  const canNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const tileClass =
    'flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showJobToast('Link copied');
    } catch {
      showJobToast('Select the link and copy it');
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: job.title, text, url });
    } catch {
      // The visitor cancelled the native share sheet.
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-slate-900/50 flex items-end sm:items-center justify-center p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeShareJob();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share this job"
        className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-base text-cwNavy">Share this job</h3>
            <p className="text-xs text-slate-500">{text}</p>
          </div>
          <button
            type="button"
            onClick={() => closeShareJob()}
            aria-label="Close"
            className="w-8 h-8 shrink-0 rounded-lg bg-slate-100"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {links.map((link) => (
            <a
              key={link.name}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className={tileClass}
            >
              <i className={`${link.icon} text-2xl`} style={{ color: link.color }} />
              {link.name}
            </a>
          ))}
          <button type="button" onClick={() => void copyLink()} className={tileClass}>
            <i className="fa-solid fa-link text-2xl" />
            {copied ? 'Copied' : 'Copy link'}
          </button>
          {canNative ? (
            <button type="button" onClick={() => void nativeShare()} className={tileClass}>
              <i className="fa-solid fa-arrow-up-from-bracket text-2xl text-cwBlue" />
              More
            </button>
          ) : null}
        </div>
        <input
          readOnly
          value={url}
          aria-label="Job link"
          onFocus={(event) => event.currentTarget.select()}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-[11px] text-slate-500"
        />
      </div>
    </div>
  );
}
