import { useState } from 'react';
import { APP_MODE, useAuth } from '../context/AuthContext.jsx';
import { DEMO_DATASETS } from '../api/demoSource.js';
import { useTheme } from '../context/ThemeContext.jsx';

export default function LoginPage() {
  const { loginDemo, loginApi, notice } = useAuth();
  const { theme, toggle } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dataset, setDataset] = useState('demo');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await loginApi(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-hero d-flex align-items-center justify-content-center p-3">
      <div className="card shadow-sm border-0" style={{ maxWidth: 440, width: '100%' }}>
        <div className="card-body p-4">
          <div className="d-flex justify-content-between align-items-start mb-3">
            <div>
              <span className="brand-mark d-inline-flex align-items-center justify-content-center rounded-3 text-white mb-2" style={{ width: 44, height: 44, background: 'var(--chd-accent)' }}>
                <i className="bi bi-heart-pulse fs-4" aria-hidden="true" />
              </span>
              <h1 className="h4 mb-0">Cohort Health Dashboard</h1>
              <div className="text-body-secondary small">Attendance, submissions and at-risk learners in one place</div>
            </div>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={toggle} aria-label="Toggle dark mode">
              <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`} />
            </button>
          </div>

          {notice && <div className="alert alert-warning py-2 small">{notice}</div>}

          {APP_MODE === 'demo' ? (
            <>
              <div className="alert alert-info small py-2">
                <i className="bi bi-info-circle me-1" />
                Demo mode: fictional sample JSON and predefined roles, with no real authentication. Set <code>VITE_API_URL</code> to
                use the secured API.
              </div>
              <label className="form-label small fw-semibold" htmlFor="dataset">
                Sample data
              </label>
              <select id="dataset" className="form-select mb-3" value={dataset} onChange={(e) => setDataset(e.target.value)}>
                {Object.entries(DEMO_DATASETS).map(([key, d]) => (
                  <option key={key} value={key}>
                    {d.label}
                  </option>
                ))}
              </select>
              <div className="d-grid gap-2">
                <button type="button" className="btn btn-primary" onClick={() => loginDemo('PROGRAM_LEAD', dataset)}>
                  <i className="bi bi-person-gear me-2" />
                  Continue as Program Lead
                </button>
                <button type="button" className="btn btn-outline-primary" onClick={() => loginDemo('MENTOR', dataset)}>
                  <i className="bi bi-person-video3 me-2" />
                  Continue as Mentor (cohort C101 only)
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={submit} noValidate>
              <div className="mb-3">
                <label className="form-label" htmlFor="email">
                  Email
                </label>
                <input id="email" type="email" className="form-control" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="mb-3">
                <label className="form-label" htmlFor="password">
                  Password
                </label>
                <input id="password" type="password" className="form-control" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              {error && <div className="alert alert-danger py-2 small">{error}</div>}
              <button type="submit" className="btn btn-primary w-100" disabled={busy || !email || !password}>
                {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                Log in
              </button>
              <div className="form-text mt-3">
                Seeded demo accounts: lead@example.com / Lead@123, mentor@example.com / Mentor@123
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
