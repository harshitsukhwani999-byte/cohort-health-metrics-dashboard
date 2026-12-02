import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export default function AppNavbar({ pendingAlerts, onOpenDrawer, onOpenRules, onResetData }) {
  const { user, logout, mode } = useAuth();
  const { theme, toggle } = useTheme();
  return (
    <nav className="navbar bg-body border-bottom sticky-top app-navbar">
      <div className="container-fluid px-3 px-lg-4 gap-2 flex-wrap">
        <span className="navbar-brand d-flex align-items-center gap-2 me-2">
          <span className="brand-mark">
            <i className="bi bi-heart-pulse" aria-hidden="true" />
          </span>
          <span className="fw-semibold">Cohort Health</span>
          <span className="badge rounded-pill batch-pill">Batch C101</span>
        </span>

        <div className="d-flex align-items-center gap-2 ms-auto">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onOpenRules} title="Metric dictionary">
            <i className="bi bi-journal-text" />
            <span className="d-none d-md-inline ms-1">Metrics</span>
          </button>
          <button type="button" className="btn btn-sm btn-outline-primary position-relative" onClick={onOpenDrawer}>
            <i className="bi bi-bell" />
            <span className="d-none d-md-inline ms-1">Alerts &amp; Calls</span>
            {pendingAlerts > 0 && (
              <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                {pendingAlerts}
                <span className="visually-hidden">pending follow-ups</span>
              </span>
            )}
          </button>
          {mode === 'demo' && (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onResetData} title="Reset data to the original sample">
              <i className="bi bi-arrow-counterclockwise" />
            </button>
          )}
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Dark / Light mode">
            <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`} />
          </button>
          <div className="vr d-none d-md-block" />
          <div className="small text-end d-none d-md-block lh-sm">
            <div className="fw-semibold">{user.name}</div>
            <div className="text-body-secondary">ID: {user.loginId}</div>
          </div>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => logout()} title="Log out">
            <i className="bi bi-box-arrow-right" />
            <span className="d-none d-sm-inline ms-1">Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
