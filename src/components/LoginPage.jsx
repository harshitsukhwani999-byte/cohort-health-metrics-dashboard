import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

// ID + password sign-in. The dashboard only renders after a successful login.
export default function LoginPage() {
  const { login, notice } = useAuth();
  const { theme, toggle } = useTheme();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!loginId.trim() || !password) {
      setError('Please enter your ID and password.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await login(loginId, password);
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-hero d-flex align-items-center justify-content-center p-3">
      <button type="button" className="btn btn-sm btn-outline-secondary position-absolute top-0 end-0 m-3" onClick={toggle} aria-label="Toggle dark mode">
        <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'}`} />
      </button>

      <div className="login-card card shadow border-0 fade-in-up">
        <div className="card-body p-4 p-sm-5">
          <div className="text-center mb-4">
            <span className="login-logo mb-3">
              <i className="bi bi-heart-pulse" aria-hidden="true" />
            </span>
            <h1 className="h4 mb-1">Cohort Health Dashboard</h1>
            <div className="text-body-secondary small">Batch C101 · Authorised staff only</div>
          </div>

          {notice && <div className="alert alert-warning py-2 small">{notice}</div>}

          <form onSubmit={submit} noValidate>
            <div className="mb-3">
              <label className="form-label small fw-semibold" htmlFor="login-id">
                User ID
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-person" />
                </span>
                <input
                  id="login-id"
                  className="form-control"
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter your ID"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold" htmlFor="login-password">
                Password
              </label>
              <div className="input-group">
                <span className="input-group-text">
                  <i className="bi bi-lock" />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>
            {error && (
              <div className="alert alert-danger py-2 small d-flex align-items-center gap-2" role="alert">
                <i className="bi bi-exclamation-circle" />
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary w-100 py-2" disabled={busy}>
              {busy ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" /> : <i className="bi bi-box-arrow-in-right me-2" />}
              Sign in
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
