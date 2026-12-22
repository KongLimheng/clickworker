import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';

import { useSession } from './auth/useSession';
import { loadLegacy } from './legacy/loadLegacy';
import CompanyLogoInput from './components/CompanyLogoInput';
import ResumeImportInput from './components/ResumeImportInput';
import ResumeModal from './components/ResumeModal';
import ResumeDetailModal from './components/ResumeDetailModal';
import RdPrev from './components/RdPrev';
import RdNext from './components/RdNext';
import PayModal from './components/PayModal';
import FloatingDock from './components/FloatingDock';
import ToastContainer from './components/ToastContainer';
import PromoBar from './components/PromoBar';
import Header from './components/Header';
import EmployerTopBanner from './components/EmployerTopBanner';
import Hero from './components/Hero';
import Jobs from './components/Jobs';
import Talent from './components/Talent';
import TechBanner from './components/TechBanner';
import HowItWorks from './components/HowItWorks';
import Pricing from './components/Pricing';
import AtsEmployer from './components/AtsEmployer';
import Leadership from './components/Leadership';
import SiteFooter from './components/SiteFooter';
import AuthModal from './components/AuthModal';
import JobModal from './components/JobModal';
import PostJobModal from './components/PostJobModal';
import ApplicationsDrawer from './components/ApplicationsDrawer';
import LightboxModal from './components/LightboxModal';
import DashRoot from './components/DashRoot';
import CompanyModal from './components/CompanyModal';
import JobSplit from './components/JobSplit';
import LegalCenter from './components/LegalCenter';
import PostJobAdPopup from './components/PostJobAdPopup';
import FeaturedTalents from './components/FeaturedTalents';
import MessagingDock from './components/MessagingDock';
import SupportWidget from './components/SupportWidget';
import { RouteEffects, RouteGuard } from './routes/RouteGuard';
import {
  AtsRoute,
  DashboardRoute,
  JobDetailRoute,
  LoginRoute,
  NotFoundRoute,
  PortalRoute,
  PublicPageIntro,
} from './routes/pages';
import {
  normalizePath,
  resolveRouteAccess,
  ROUTES,
  visibleSectionsForPath,
  type SectionKey,
} from './routes/paths';

/** Keeps sections mounted (legacy scripts expect their DOM) while showing the route's page. */
function SectionSlot({ active, children }: { active: boolean; children: ReactNode }) {
  return <div className={active ? undefined : 'hidden'}>{children}</div>;
}

export default function App() {
  const location = useLocation();
  const session = useSession();
  const path = normalizePath(location.pathname);
  const access = resolveRouteAccess({
    pathname: location.pathname,
    search: location.search,
    status: session.status,
    role: session.user?.role ?? null,
  });
  const sections = visibleSectionsForPath(path);
  const sectionVisible = (key: SectionKey) =>
    sections[key] && (path !== ROUTES.ats || access.kind === 'allowed');

  useEffect(() => {
    void loadLegacy();
  }, []);

  return (
    <>
      <CompanyLogoInput />
      <ResumeImportInput />
      <ResumeModal />
      <ResumeDetailModal />
      <RdPrev />
      <RdNext />
      <PayModal />
      <FloatingDock />
      <ToastContainer />
      <PromoBar />
      <Header />
      <EmployerTopBanner />
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <RouteEffects />
        <Routes>
          <Route path={ROUTES.home} element={null} />
          <Route path={ROUTES.jobs} element={<PublicPageIntro page="jobs" />} />
          <Route path={ROUTES.jobDetail} element={<JobDetailRoute />} />
          <Route path={ROUTES.talent} element={<PublicPageIntro page="talent" />} />
          <Route path={ROUTES.pricing} element={<PublicPageIntro page="pricing" />} />
          <Route path={ROUTES.howItWorks} element={<PublicPageIntro page="howItWorks" />} />
          <Route path={ROUTES.about} element={<PublicPageIntro page="about" />} />
          <Route path={ROUTES.login} element={<LoginRoute />} />
          <Route
            path={ROUTES.portal}
            element={
              <RouteGuard allowedRoles={['SEEKER']}>
                <PortalRoute />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTES.portalApplications}
            element={
              <RouteGuard allowedRoles={['SEEKER']}>
                <PortalRoute />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTES.dashboard}
            element={
              <RouteGuard allowedRoles={['SEEKER', 'EMPLOYER', 'ADMIN']}>
                <DashboardRoute />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTES.admin}
            element={
              <RouteGuard allowedRoles={['ADMIN']}>
                <DashboardRoute />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTES.ats}
            element={
              <RouteGuard allowedRoles={['EMPLOYER']}>
                <AtsRoute />
              </RouteGuard>
            }
          />
          <Route path="*" element={<NotFoundRoute />} />
        </Routes>
        <SectionSlot active={sectionVisible('hero')}>
          <Hero />
        </SectionSlot>
        <SectionSlot active={sectionVisible('jobs')}>
          <Jobs />
        </SectionSlot>
        <SectionSlot active={sectionVisible('featured')}>
          <FeaturedTalents />
        </SectionSlot>
        <SectionSlot active={sectionVisible('talent')}>
          <Talent />
        </SectionSlot>
        <SectionSlot active={sectionVisible('tech')}>
          <TechBanner />
        </SectionSlot>
        <SectionSlot active={sectionVisible('how')}>
          <HowItWorks />
        </SectionSlot>
        <SectionSlot active={sectionVisible('pricing')}>
          <Pricing />
        </SectionSlot>
        <SectionSlot active={sectionVisible('ats')}>
          <AtsEmployer />
        </SectionSlot>
        <SectionSlot active={sectionVisible('leadership')}>
          <Leadership />
        </SectionSlot>
      </main>
      <SiteFooter />
      <AuthModal />
      <JobModal />
      <PostJobModal />
      <ApplicationsDrawer />
      <LightboxModal />
      <DashRoot />
      <CompanyModal />
      <JobSplit />
      <LegalCenter />
      <PostJobAdPopup />
      <MessagingDock />
      <SupportWidget />
    </>
  );
}
