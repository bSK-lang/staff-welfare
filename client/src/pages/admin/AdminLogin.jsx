import { useState } from 'react';
import { useNavigate, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

export default function AdminLogin() {
  const { user, isAdmin, login, loginMfa } = useAuth();
  const toast  = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep]         = useState('login'); // 'login' | 'mfa'
  const [loading, setLoading]   = useState(false);
  const [mfaToken, setMfaToken] = useState('');
  const [form, setForm]         = useState({ username: '', password: '', totp: '' });

  // Already authenticated — go straight to dashboard (breaks the loop)
  if (user && isAdmin) {
    const dest = location.state?.from?.pathname ?? '/admin';
    return <Navigate to={dest} replace />;
  }

  function set(field) {
    return e => setForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(form.username, form.password);
      if (result?.mfa_required) {
        setMfaToken(result.mfa_token);
        setStep('mfa');
      } else {
        navigate(location.state?.from?.pathname ?? '/admin', { replace: true });
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleMfa(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await loginMfa(mfaToken, form.totp);
      navigate(location.state?.from?.pathname ?? '/admin', { replace: true });
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="logo">
          <img src="/images/logo.svg" alt="RMU Welfare Fund" height={56}
            onError={e => { e.target.style.display = 'none'; }} />
        </div>
        <h1>Admin Portal</h1>
        <p className="subtitle">RMU Staff Welfare Fund</p>

        {step === 'login' ? (
          <form onSubmit={handleLogin} style={{ marginTop: 24 }}>
            <div className="form-group">
              <label>Username</label>
              <input className="form-control" type="text" required autoFocus
                value={form.username} onChange={set('username')}
                autoComplete="username" />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input className="form-control" type="password" required
                value={form.password} onChange={set('password')}
                autoComplete="current-password" />
            </div>
            <button className="btn btn-primary" type="submit"
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
              disabled={loading}>
              {loading ? <Spinner /> : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMfa} style={{ marginTop: 24 }}>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 16 }}>
              Enter the 6-digit code from your authenticator app.
            </p>
            <div className="form-group">
              <label>Authentication Code</label>
              <input className="form-control" type="text" required autoFocus
                maxLength={6} inputMode="numeric" pattern="\d{6}"
                value={form.totp} onChange={set('totp')}
                autoComplete="one-time-code" />
            </div>
            <button className="btn btn-primary" type="submit"
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
              disabled={loading}>
              {loading ? <Spinner /> : 'Verify'}
            </button>
            <button type="button" className="btn btn-ghost"
              style={{ width: '100%', marginTop: 8, justifyContent: 'center' }}
              onClick={() => setStep('login')}>Back</button>
          </form>
        )}
      </div>
    </div>
  );
}
