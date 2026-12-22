import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { useSession } from '../auth/useSession';
import { closeJobSplit, openJobSplit } from '../jobs/store';
import { nextPathFromSearch, ROUTES, roleLabel } from './paths';

const PUBLIC_PAGES = {
  jobs: {
    eyebrow: 'Live Opportunities',
    title: 'Jobs',
    description: 'Browse full-time, part-time and freelance opportunities from verified employers.',
  },
  talent: {
    eyebrow: 'Talent Board',
    title: 'Talent Board',
    description: 'Discover published resumes from Job Seekers and Freelancers across Cambodia.',
  },
  pricing: {
    eyebrow: 'Simple Pricing',
    title: 'Pricing',
    description: 'Clear rewards for Job Seekers and transparent resume access pricing for employers.',
  },
  howItWorks: {
    eyebrow: 'How It Works',
    title: 'How It Works',
    description: 'See how Clickworker connects skills, jobs and the Cloud ATS pipeline.',
  },
  about: {
    eyebrow: 'About Clickworker',
    title: 'About Us',
    description: 'Our vision, mission and the team building smarter recruitment in Cambodia.',
  },
} as const;

export type PublicPageKey = keyof typeof PUBLIC_PAGES;

/** Compact public page header with the route heading used for focus handling. */
export function PublicPageIntro({ page }: { page: PublicPageKey }) {
  const copy = PUBLIC_PAGES[page];
  return (
    <section className="border-b border-slate-200 bg-white pt-10 pb-8 sm:pt-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs font-semibold text-slate-500">
          <Link to={ROUTES.home} className="hover:text-cwBlue">
            Home
          </Link>
          <span className="mx-1.5 text-slate-300">/</span>
          <span aria-current="page">{copy.title}</span>
        </nav>
        <span className="text-xs font-extrabold uppercase tracking-wider text-cwRed">{copy.eyebrow}</span>
        <h1
          data-route-heading
          tabIndex={-1}
          className="mt-1 font-display text-2xl font-extrabold text-cwNavy focus:outline-none sm:text-4xl"
        >
          {copy.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">{copy.description}</p>
      </div>
    </section>
  );
}

/** `/jobs/:id` opens the existing detail/split view for API-backed jobs. */
export function JobDetailRoute() {
  const { id } = useParams<{ id: string }>();
  useEffect(() => {
    if (!id) return undefined;
    void openJobSplit(id);
    return () => {
      closeJobSplit();
    };
  }, [id]);

  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <Link to={ROUTES.jobs} className="text-sm font-bold text-cwBlue hover:underline">
        <i className="fa-solid fa-arrow-left mr-1" aria-hidden="true" />
        Back to jobs
      </Link>
      <h1
        data-route-heading
        tabIndex={-1}
        className="mt-4 font-display text-2xl font-extrabold text-cwNavy focus:outline-none"
      >
        Job details
      </h1>
      <p className="mt-2 text-sm text-slate-500" role="status">
        Loading the job detail view…
      </p>
    </section>
  );
}

/** Public login route: opens the legacy auth modal and honors `?next=`. */
export function LoginRoute() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const next = nextPathFromSearch(location.search);

  useEffect(() => {
    if (session.status === 'authenticated') {
      void navigate(next, { replace: true });
    }
  }, [session.status, next, navigate]);

  useEffect(() => {
    if (session.status !== 'anonymous') return undefined;
    const openModal = () => {
      if (typeof window.openAuthModal !== 'function') return false;
      window.openAuthModal('login');
      return true;
    };
    if (openModal()) return undefined;
    const onLegacyReady = () => {
      openModal();
    };
    window.addEventListener('legacy-ready', onLegacyReady, { once: true });
    return () => window.removeEventListener('legacy-ready', onLegacyReady);
  }, [session.status]);

  return (
    <section className="mx-auto max-w-2xl px-4 py-20">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cwBlueLight text-xl text-cwBlue">
          <i className="fa-solid fa-right-to-bracket" aria-hidden="true" />
        </div>
        <h1
          data-route-heading
          tabIndex={-1}
          className="font-display text-2xl font-extrabold text-cwNavy focus:outline-none"
        >
          Sign in required
        </h1>
        {session.status === 'loading' ? (
          <p role="status" className="text-sm text-slate-500">
            <i className="fa-solid fa-circle-notch fa-spin text-cwBlue mr-2" aria-hidden="true" />
            Checking your session…
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            {next !== ROUTES.home
              ? `Sign in to continue to ${next}.`
              : 'Sign in to access your portal, dashboard or ATS pipeline.'}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => window.openAuthModal?.('login')}
            className="rounded-xl bg-cwBlue px-5 py-2.5 text-sm font-bold text-white hover:bg-cwBlueDark"
          >
            Log In
          </button>
          <Link
            to={ROUTES.home}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Guarded `/portal` and `/portal/applications` page for Job Seekers. */
export function PortalRoute() {
  const session = useSession();
  const user = session.user;

  useEffect(() => {
    let opened = false;
    const openDrawer = () => {
      if (typeof window.openApplicationsDrawer !== 'function') return false;
      window.openApplicationsDrawer();
      opened = true;
      return true;
    };
    if (!openDrawer()) {
      window.addEventListener('legacy-ready', openDrawer, { once: true });
    }
    return () => {
      window.removeEventListener('legacy-ready', openDrawer);
      if (opened) window.closeApplicationsDrawer?.();
    };
  }, []);

  const openPortal = () => {
    if (typeof window.openApplicationsDrawer === 'function') {
      window.openApplicationsDrawer();
    } else {
      window.showToast?.('The portal is still loading. Try again in a moment.');
    }
  };

  return (
    <section id="portal-route" className="mx-auto max-w-5xl px-4 py-14">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
        <span className="text-xs font-extrabold uppercase tracking-wider text-cwBlue">My Portal</span>
        <h1
          data-route-heading
          tabIndex={-1}
          className="font-display text-2xl font-extrabold text-cwNavy focus:outline-none sm:text-3xl"
        >
          Welcome{user?.name ? `, ${user.name}` : ''}
        </h1>
        <p className="text-sm text-slate-600">
          Review your submitted applications, saved jobs and verified profile details in the portal drawer.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={openPortal}
            className="rounded-xl bg-cwBlue px-5 py-2.5 text-sm font-bold text-white hover:bg-cwBlueDark"
          >
            Open applications drawer
          </button>
          <Link
            to={ROUTES.jobs}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Browse jobs
          </Link>
          <Link
            to={ROUTES.dashboard}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Open dashboard
          </Link>
        </div>
        {!user ? (
          <p role="status" className="text-xs text-slate-500">
            Loading your profile…
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Guarded `/dashboard` and `/admin` page; opens the existing role dashboard. */
export function DashboardRoute() {
  const session = useSession();
  const role = session.user?.role ?? null;
  const heading =
    role === 'ADMIN'
      ? 'Admin Dashboard'
      : role === 'EMPLOYER'
        ? 'Employer HR Dashboard'
        : 'Job Seeker Dashboard';

  useEffect(() => {
    let cancelled = false;
    const openDashboard = () => {
      if (cancelled) return;
      window.DASH?.open?.();
    };
    if (window.legacyReady) {
      openDashboard();
    } else {
      window.addEventListener('legacy-ready', openDashboard, { once: true });
    }
    return () => {
      cancelled = true;
      window.removeEventListener('legacy-ready', openDashboard);
      window.DASH?.close?.();
    };
  }, [role]);

  const openDashboard = () => {
    if (!window.DASH?.open) {
      window.showToast?.('The dashboard is still loading. Try again in a moment.');
      return;
    }
    window.DASH.open();
  };

  return (
    <section id="dashboard-route" className="mx-auto max-w-5xl px-4 py-14">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
        <span className="text-xs font-extrabold uppercase tracking-wider text-cwBlue">
          {roleLabel(role)} Workspace
        </span>
        <h1
          data-route-heading
          tabIndex={-1}
          className="font-display text-2xl font-extrabold text-cwNavy focus:outline-none sm:text-3xl"
        >
          {heading}
        </h1>
        <p className="text-sm text-slate-600">
          Your management dashboard is open in the workspace panel. Use the buttons below to reopen it or jump
          to your main area.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={openDashboard}
            className="rounded-xl bg-cwBlue px-5 py-2.5 text-sm font-bold text-white hover:bg-cwBlueDark"
          >
            Open dashboard
          </button>
          {role === 'SEEKER' ? (
            <Link
              to={ROUTES.portalApplications}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              My applications
            </Link>
          ) : null}
          {role === 'EMPLOYER' ? (
            <Link
              to={ROUTES.ats}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              ATS pipeline
            </Link>
          ) : null}
          <Link
            to={ROUTES.home}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Guarded `/ats` route; the visible ATS section is rendered by the app shell. */
export function AtsRoute() {
  return null;
}

/** Public 404 route. */
export function NotFoundRoute() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-20 text-center">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-500">
          <i className="fa-solid fa-compass" aria-hidden="true" />
        </div>
        <h1
          data-route-heading
          tabIndex={-1}
          className="font-display text-2xl font-extrabold text-cwNavy focus:outline-none"
        >
          Page not found
        </h1>
        <p className="text-sm text-slate-600">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={ROUTES.home}
            className="rounded-xl bg-cwBlue px-5 py-2.5 text-sm font-bold text-white hover:bg-cwBlueDark"
          >
            Back to home
          </Link>
          <Link
            to={ROUTES.jobs}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Browse jobs
          </Link>
        </div>
      </div>
    </section>
  );
}
