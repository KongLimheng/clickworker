import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

import { useSession } from '../auth/useSession';
import { defaultPathForRole, resolveRouteAccess, roleLabel, routeTitle, ROUTES, type AppRole } from './paths';

export interface RouteGuardProps {
  allowedRoles: readonly AppRole[];
  children: ReactNode;
}

/** Session-backed guard for private routes; never reads localStorage. */
export function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const location = useLocation();
  const session = useSession();
  const access = resolveRouteAccess({
    pathname: location.pathname,
    search: location.search,
    status: session.status,
    role: session.user?.role ?? null,
    requiredRoles: allowedRoles,
  });

  if (access.kind === 'loading') return <RouteLoadingState />;
  if (access.kind === 'redirect-login') return <Navigate to={access.to} replace />;
  if (access.kind === 'forbidden') {
    return <AccessDenied allowedRoles={access.requiredRoles} actualRole={session.user?.role ?? null} />;
  }
  return <>{children}</>;
}

/** Full-page loading state shown while the session cookie is being restored. */
export function RouteLoadingState() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 text-center" aria-live="polite">
      <div
        role="status"
        className="inline-flex flex-col items-center gap-3 rounded-3xl border border-slate-200 bg-white px-8 py-10 shadow-sm"
      >
        <i className="fa-solid fa-circle-notch fa-spin text-2xl text-cwBlue" aria-hidden="true" />
        <h1 data-route-heading tabIndex={-1} className="font-display text-xl font-extrabold text-cwNavy">
          Checking your session…
        </h1>
        <p className="text-sm text-slate-500">Please wait while we verify your account.</p>
      </div>
    </section>
  );
}

/** Accessible 403 state for a signed-in account with the wrong role. */
export function AccessDenied({
  allowedRoles,
  actualRole,
}: {
  allowedRoles: readonly AppRole[];
  actualRole: string | null;
}) {
  const destination = defaultPathForRole(actualRole);
  const requiredText = allowedRoles.map((role) => roleLabel(role)).join(' or ');
  return (
    <section className="mx-auto max-w-3xl px-4 py-20" role="alert">
      <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl text-amber-600 ring-1 ring-amber-200">
          <i className="fa-solid fa-lock" aria-hidden="true" />
        </div>
        <h1 data-route-heading tabIndex={-1} className="font-display text-2xl font-extrabold text-cwNavy">
          Access not allowed
        </h1>
        <p className="text-sm text-slate-600">
          This page is available to {requiredText} accounts only. You are signed in as{' '}
          <strong>{roleLabel(actualRole)}</strong>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={destination}
            className="rounded-xl bg-cwBlue px-4 py-2.5 text-sm font-bold text-white hover:bg-cwBlueDark"
          >
            Go to my area
          </Link>
          <Link
            to={ROUTES.home}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Back to home
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Updates the document title, scroll position and focus after client-side
 * route changes without interfering with hash deep links.
 */
export function RouteEffects() {
  const location = useLocation();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    document.title = `${routeTitle(location.pathname)} | Clickworker Co., Ltd.`;
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'auto' });

    const changed = previousPath.current !== null && previousPath.current !== location.pathname;
    previousPath.current = location.pathname;
    if (!changed) return;

    const candidates = [
      ...document.querySelectorAll<HTMLElement>('[data-route-heading], main h1'),
      document.getElementById('main-content'),
    ].filter((element): element is HTMLElement => Boolean(element));
    const target = candidates.find((element) => element.getClientRects().length > 0);
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }, [location.pathname, location.hash]);

  return null;
}
