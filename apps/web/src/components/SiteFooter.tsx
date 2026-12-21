import { Link } from 'react-router-dom';

import { openLegalCenter } from '../legal/events';
import { ROUTES } from '../routes/paths';

export default function SiteFooter() {
  return (
    <footer id="site-footer" className="bg-cwNavy text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
          <div className="space-y-4">
            <div className="inline-block bg-white rounded-xl px-3 py-2">
              <Link
                to={ROUTES.home}
                onClick={() => {
                  window.DASH?.close?.();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label="Back to top"
                title="Back to top"
                className="block"
              >
                <img
                  id="footer-logo"
                  alt="ClickWorker – Smart Recruitment • Cloud ATS"
                  className="h-12 w-auto"
                />
              </Link>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {
                ' Technical Recruitment Service & Cloud Applicant Tracking System (ATS). Matching human talent with modern opportunities across Cambodia. '
              }
            </p>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm mb-4">Platform</h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link to={ROUTES.jobs} className="hover:text-white transition">
                  Browse Open Positions
                </Link>
              </li>
              <li>
                <Link to={ROUTES.howItWorks} className="hover:text-white transition">
                  {'3 Core Pillars & Business Model'}
                </Link>
              </li>
              <li>
                <Link to={ROUTES.ats} className="hover:text-white transition">
                  Cloud ATS Pipeline
                </Link>
              </li>
              <li>
                <Link to={ROUTES.about} className="hover:text-white transition">
                  About Us
                </Link>
              </li>
              <li className="pt-2 text-[10px] uppercase tracking-wider text-slate-500 font-bold">Legal</li>
              <li>
                <a
                  href="#legal-privacy"
                  onClick={(event) => {
                    event.preventDefault();
                    openLegalCenter('privacy');
                  }}
                  className="hover:text-white transition"
                >
                  <i className="fa-solid fa-user-shield mr-1.5 text-[10px]" aria-hidden="true" />
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="#legal-conduct"
                  onClick={(event) => {
                    event.preventDefault();
                    openLegalCenter('conduct');
                  }}
                  className="hover:text-white transition"
                >
                  <i className="fa-solid fa-handshake mr-1.5 text-[10px]" aria-hidden="true" />
                  Code of Conduct
                </a>
              </li>
              <li>
                <a
                  href="#legal-service"
                  onClick={(event) => {
                    event.preventDefault();
                    openLegalCenter('service');
                  }}
                  className="hover:text-white transition"
                >
                  <i className="fa-solid fa-file-signature mr-1.5 text-[10px]" aria-hidden="true" />
                  Service Agreement
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm mb-4">#ClickWorker Ecosystem</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <span className="text-blue-400 font-bold">#1</span>
                {' CLICK-WORKER (Talent Matching)'}
              </li>
              <li>
                <span className="text-red-400 font-bold">#2</span>
                {' CLICK-SYSTEM (Cloud ATS)'}
              </li>
              <li>
                <span className="text-sky-400 font-bold">#3</span>
                {' CLICK-TRAINING (Skill Growth)'}
              </li>
              <li>
                <span className="text-emerald-400 font-bold">#4</span>
                {' CLICK-TRIP (Community)'}
              </li>
              <li>
                <span className="text-amber-400 font-bold">#5</span>
                {' CLICK-LAND (Property & Space)'}
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm mb-4">{'Head Office & Contact'}</h4>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <i className="fa-solid fa-location-dot text-cwRed mt-0.5" />
                <span>Phnom Penh, Kingdom of Cambodia</span>
              </li>
              <li className="flex items-center gap-2.5">
                <i className="fa-solid fa-globe text-cwBlue" />
                <span>www.clickworker.com.kh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <i className="fa-solid fa-envelope text-cwBlue" />
                <span>hr@clickworker.com.kh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <i className="fa-brands fa-telegram text-sky-400" />
                <span>@ClickWorkerKH</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 Clickworker Co., Ltd. (#ClickWorker). All rights reserved.</p>
          <p>Powered by #Click-System Cloud ATS</p>
        </div>
      </div>
    </footer>
  );
}
