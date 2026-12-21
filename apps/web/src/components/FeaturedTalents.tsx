import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ResumeDto } from '@repo/contracts';

import { Link } from 'react-router-dom';

import { useSession } from '../auth/useSession';
import { api } from '../lib/api';
import { jobsErrorMessage } from '../jobs/errors';
import {
  carouselDistance,
  categoryIcon,
  categoryTone,
  nextCarouselIndex,
  resumeInitials,
  resumeSalaryText,
  resumeWorkTypeLabel,
  selectFeaturedResumes,
} from '../home/logic';

type LoadState = 'loading' | 'ready' | 'error';

const AUTO_ROTATE_MS = 4500;

/** Renders one positioned carousel card at its distance from the active index. */
function CarouselCard({
  resume,
  distance,
  step,
  reach,
  isActive,
  onSelect,
  onOpen,
}: {
  resume: ResumeDto;
  distance: number;
  step: number;
  reach: number;
  isActive: boolean;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const abs = Math.abs(distance);
  const visible = abs <= reach;
  const [c1, c2] = categoryTone(resume.category);
  const icon = categoryIcon(resume.category);
  const skills = resume.skills.slice(0, 4);
  const style = {
    '--c1': c1,
    '--c2': c2,
    transform: `translate(-50%, -50%) translateX(${distance * step}px) scale(${1 - abs * 0.1})`,
    zIndex: 10 - abs,
    opacity: visible ? (abs ? Math.max(0.55, 1 - abs * 0.18) : 1) : 0,
    filter: abs ? `brightness(${Math.max(0.8, 0.95 - abs * 0.05)}) saturate(.9)` : 'none',
    pointerEvents: visible ? 'auto' : 'none',
  } as CSSProperties;

  const handleActivate = () => {
    if (!isActive) {
      onSelect();
      return;
    }
    onOpen();
  };

  return (
    <article
      className={`tc ft-card${isActive ? ' on' : ''}`}
      style={style}
      onClick={handleActivate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleActivate();
        }
      }}
      role="button"
      tabIndex={visible ? 0 : -1}
      aria-label={`${resume.applicantName}, ${resume.headline}${isActive ? '. Open profile' : '. Show this featured talent'}`}
    >
      <div className="tc-cover">
        <i className={`fa-solid ${icon} tc-mark`} aria-hidden="true" />
        <span className="tc-cat">{resume.category}</span>
      </div>
      <div className="tc-body">
        <div className="tc-photo">
          {resume.photoUrl ? (
            <img src={resume.photoUrl} alt={`${resume.applicantName} profile`} className="tc-big" />
          ) : (
            <span
              className="tc-big flex items-center justify-center bg-cwNavy text-white font-display font-extrabold text-2xl"
              role="img"
              aria-label={`${resume.applicantName} profile`}
            >
              {resumeInitials(resume.applicantName)}
            </span>
          )}
        </div>
        <div className="text-center">
          <h3 className="tc-name font-display">{resume.applicantName}</h3>
          <div className="tc-head" title={resume.headline}>
            {resume.headline}
          </div>
          <div className="tc-loc">
            <i className="fa-solid fa-location-dot" aria-hidden="true" /> {resume.location}
          </div>
        </div>
        <div className="tc-mutual">
          <span>
            <b className="text-slate-700">
              {resume.yearsExperience > 0 ? `${resume.yearsExperience} yr experience` : 'Open to work'}
            </b>{' '}
            • {resumeWorkTypeLabel(resume.workType)}
            {resume.languages.length > 0 ? ` • ${resume.languages.join(', ')}` : ''}
          </span>
        </div>
        <div className="tc-facts">
          <div>
            <small>Experience</small>
            <b>{resume.yearsExperience > 0 ? `${resume.yearsExperience} yr` : 'Entry'}</b>
          </div>
          <div>
            <small>Work type</small>
            <b>{resumeWorkTypeLabel(resume.workType)}</b>
          </div>
          <div>
            <small>Salary</small>
            <b>{resumeSalaryText(resume)}</b>
          </div>
        </div>
        <p className="tc-summary text-xs text-slate-600 leading-relaxed line-clamp-2">{resume.summary}</p>
        {skills.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-1.5" title={resume.skills.join(', ')}>
            {skills.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : null}
        <div className="tc-actions">
          <span className="px-3 py-2 rounded-xl text-xs font-bold bg-cwBlue text-white">
            <i className="fa-solid fa-id-card mr-1" aria-hidden="true" />
            {isActive ? 'View profile' : 'Show talent'}
          </span>
        </div>
      </div>
    </article>
  );
}

/** Auto-rotating Featured Talents carousel fed by the public resumes API. */
export default function FeaturedTalents() {
  const session = useSession();
  const [state, setState] = useState<LoadState>('loading');
  const [resumes, setResumes] = useState<ResumeDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let activeRequest = true;
    setState('loading');
    setError(null);
    api.resumes
      .list({ limit: 9, page: 1 })
      .then((result) => {
        if (!activeRequest) return;
        setResumes(selectFeaturedResumes(result.data));
        setState('ready');
      })
      .catch((err: unknown) => {
        if (!activeRequest) return;
        setError(jobsErrorMessage(err));
        setState('error');
      });
    return () => {
      activeRequest = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    const update = () => setReduceMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (resumes.length > 0 && active >= resumes.length) setActive(0);
  }, [resumes.length, active]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || state !== 'ready') return undefined;
    const measure = () => setStageWidth(stage.clientWidth);
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(stage);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [state, resumes.length]);

  useEffect(() => {
    if (state !== 'ready' || resumes.length < 2 || paused || reduceMotion) return undefined;
    const timer = window.setInterval(
      () => setActive((current) => nextCarouselIndex(current, resumes.length, 1)),
      AUTO_ROTATE_MS,
    );
    return () => window.clearInterval(timer);
  }, [state, resumes.length, paused, reduceMotion]);

  if (state === 'ready' && resumes.length === 0) return null;

  const step = stageWidth > 0 ? Math.min(240, stageWidth * 0.24) : 200;
  const reach = stageWidth > 0 && stageWidth < 700 ? 1 : 3;
  const move = (delta: number) => setActive((current) => nextCarouselIndex(current, resumes.length, delta));

  const openProfile = (resume: ResumeDto) => {
    const isPrivileged =
      session.status === 'authenticated' &&
      (session.user?.role === 'EMPLOYER' || session.user?.role === 'ADMIN');
    if (!isPrivileged) {
      // Matches the legacy resume-detail guard: employer account required to view profiles.
      window.openAuthModal?.('login', 'employer');
      return;
    }
    document.getElementById('talent')?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
    window.showToast?.(`Open the Talent Board to view ${resume.applicantName}'s full profile.`);
  };

  return (
    <section
      id="featured-talent"
      className="relative overflow-hidden hero-tech py-14 sm:py-16 border-b border-slate-800"
      aria-labelledby="featured-talent-title"
    >
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-cwBlue/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-32 -left-24 w-72 h-72 bg-cwRed/15 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-6">
          <span className="text-xs font-extrabold uppercase tracking-wider text-red-400">
            Featured Talents • #ClickWorker
          </span>
          <h2
            id="featured-talent-title"
            className="font-display font-extrabold text-2xl sm:text-4xl text-white tracking-tight mt-1"
          >
            Meet verified applicants ready to hire
          </h2>
          <p className="text-slate-300 text-sm sm:text-base mt-2">
            Skills, experience and availability at a glance. Phone and email unlock for employers on the{' '}
            <Link to="/talent" className="text-sky-300 font-bold hover:underline">
              Talent Board
            </Link>
            .
          </p>
        </div>

        {state === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            className="text-center py-16 text-sm font-semibold text-slate-300"
          >
            <i className="fa-solid fa-circle-notch fa-spin text-sky-300 mr-2" />
            Loading featured talents…
          </div>
        ) : state === 'error' ? (
          <div role="alert" className="text-center py-12 space-y-3">
            <p className="text-sm font-semibold text-slate-200">
              Featured talents could not be loaded{error ? `: ${error}` : '.'}
            </p>
            <button
              type="button"
              onClick={() => setReloadToken((token) => token + 1)}
              className="px-5 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div
              id="ft-stage"
              ref={stageRef}
              className="ft-stage"
              tabIndex={0}
              aria-label="Featured applicants"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') move(-1);
                if (event.key === 'ArrowRight') move(1);
              }}
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(event) => {
                if (touchStartX.current == null) return;
                const delta = (event.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
                if (Math.abs(delta) > 40) move(delta < 0 ? 1 : -1);
                touchStartX.current = null;
              }}
            >
              <button
                type="button"
                className="ft-nav"
                style={{ left: '8px' }}
                onClick={() => move(-1)}
                aria-label="Previous featured talent"
              >
                <i className="fa-solid fa-chevron-left" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="ft-nav"
                style={{ right: '8px' }}
                onClick={() => move(1)}
                aria-label="Next featured talent"
              >
                <i className="fa-solid fa-chevron-right" aria-hidden="true" />
              </button>
              {resumes.map((resume, index) => (
                <CarouselCard
                  key={resume.id}
                  resume={resume}
                  distance={carouselDistance(index, active, resumes.length)}
                  step={step}
                  reach={reach}
                  isActive={index === active}
                  onSelect={() => setActive(index)}
                  onOpen={() => openProfile(resume)}
                />
              ))}
            </div>
            <div className="ft-dots" role="tablist" aria-label="Choose featured talent">
              {resumes.map((resume, index) => (
                <button
                  key={resume.id}
                  type="button"
                  className={`ft-dot${index === active ? ' on' : ''}`}
                  onClick={() => setActive(index)}
                  aria-label={`Show ${resume.applicantName}`}
                  aria-current={index === active ? 'true' : undefined}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
