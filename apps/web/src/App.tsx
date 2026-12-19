import { useEffect } from 'react';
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

export default function App() {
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
      <Hero />
      <Jobs />
      <FeaturedTalents />
      <Talent />
      <TechBanner />
      <HowItWorks />
      <Pricing />
      <AtsEmployer />
      <Leadership />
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
