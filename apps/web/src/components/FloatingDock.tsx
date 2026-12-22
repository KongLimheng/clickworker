import { useLocation, useNavigate } from 'react-router-dom';

import { useSession } from '../auth/useSession';
import { loginPath, ROUTES } from '../routes/paths';

export default function FloatingDock() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();

  const openDashboard = () => {
    if (session.status === 'authenticated' && session.user) {
      void navigate(ROUTES.dashboard);
      return;
    }
    void navigate(loginPath(`${location.pathname}${location.search}`));
  };

  return (
    <div id="floating-dock" className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <button
        id="nav-dash-btn"
        type="button"
        onClick={openDashboard}
        className="hidden relative items-center gap-2 px-4 py-3 rounded-full bg-cwBlue hover:bg-cwBlueDark text-white font-bold text-sm shadow-xl ring-1 ring-white/20 transition"
        title="Dashboard"
        aria-label="Dashboard"
      >
        <i className="fa-solid fa-gauge-high" />
        <span className="hidden sm:inline">Dashboard</span>
        <span
          id="dash-pend-badge"
          title="Resumes waiting for approval"
          className="hidden items-center justify-center min-w-5 h-5 px-1 text-[11px] font-bold text-white bg-cwRed rounded-full"
        >
          0
        </span>
      </button>
    </div>
  );
}
