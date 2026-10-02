import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { useAuth } from '../../../contexts/AuthContext.jsx';

function ProfileSettings() {
  const { user } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ full_name: user?.name ?? '', email: user?.email ?? '' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.put(`/admin/profile/${user.id}`, form);
      toast('Profile updated');
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="card">
      <div className="card-header"><span className="card-title">Admin Profile</span></div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="form-group"><label>Full Name</label><input className="form-control" value={form.full_name} onChange={set('full_name')} /></div>
          <div className="form-group"><label>Email</label><input className="form-control" type="email" value={form.email} onChange={set('email')} /></div>
        </div>
        <div style={{ marginTop:16 }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Update Profile'}</button>
        </div>
      </form>
    </div>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ current_password:'', new_password:'', confirm:'' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (form.new_password !== form.confirm) return toast('Passwords do not match', 'error');
    if (form.new_password.length < 8) return toast('New password must be at least 8 characters', 'error');
    setSaving(true);
    try {
      await api.post('/auth/change-password', { current_password: form.current_password, new_password: form.new_password });
      toast('Password changed successfully');
      setForm({ current_password:'', new_password:'', confirm:'' });
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="card">
      <div className="card-header"><span className="card-title">Change Password</span></div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="form-group"><label>Current Password *</label><input className="form-control" type="password" required value={form.current_password} onChange={set('current_password')} /></div>
          <div className="form-group"><label>New Password *</label><input className="form-control" type="password" required minLength={8} value={form.new_password} onChange={set('new_password')} /></div>
          <div className="form-group"><label>Confirm New Password *</label><input className="form-control" type="password" required value={form.confirm} onChange={set('confirm')} /></div>
        </div>
        <div style={{ marginTop:16 }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Changing…' : 'Change Password'}</button>
        </div>
      </form>
    </div>
  );
}

function MfaSettings() {
  const toast = useToast();
  const [qrData, setQrData] = useState(null);
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: status, refetch } = useQuery({
    queryKey: ['mfa-status'],
    queryFn:  () => api.get('/admin/mfa/status'),
  });

  async function startSetup() {
    setLoading(true);
    try { const d = await api.get('/admin/mfa/setup'); setQrData(d); }
    catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  async function confirmEnable() {
    if (!token || token.length !== 6) return toast('Enter a 6-digit code', 'error');
    setLoading(true);
    try {
      await api.post('/admin/mfa/verify', { token });
      toast('MFA enabled successfully', 'success');
      setQrData(null); setToken('');
      refetch();
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  async function disable() {
    const pw = window.prompt('Enter your password to disable MFA:');
    if (!pw) return;
    setLoading(true);
    try {
      await api.delete('/admin/mfa');
      toast('MFA disabled');
      refetch();
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  return (
    <div className="card">
      <div className="card-header"><span className="card-title">Two-Factor Authentication</span></div>
      {status?.mfa_enabled ? (
        <div>
          <p style={{ color:'#15803d', marginBottom:16 }}>MFA is currently <strong>enabled</strong>.</p>
          <button className="btn btn-danger" onClick={disable} disabled={loading}>{loading ? 'Disabling…' : 'Disable MFA'}</button>
        </div>
      ) : qrData ? (
        <div>
          <p style={{ marginBottom:12, fontSize:14 }}>Scan this QR code with your authenticator app, then enter the 6-digit code to confirm.</p>
          <img src={qrData.qr} alt="MFA QR" style={{ maxWidth:200, display:'block', marginBottom:12 }} />
          <p style={{ fontSize:12, color:'var(--text-muted)', marginBottom:16 }}>Manual code: <code>{qrData.secret}</code></p>
          <div style={{ display:'flex', gap:8 }}>
            <input className="form-control" style={{ maxWidth:160 }} placeholder="6-digit code" maxLength={6} value={token} onChange={e => setToken(e.target.value)} />
            <button className="btn btn-success" onClick={confirmEnable} disabled={loading}>{loading ? 'Verifying…' : 'Enable MFA'}</button>
            <button className="btn btn-ghost" onClick={() => setQrData(null)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div>
          <p style={{ marginBottom:16, fontSize:14 }}>MFA is currently <strong>disabled</strong>. Enable it to require a TOTP code on every login.</p>
          <button className="btn btn-primary" onClick={startSetup} disabled={loading}>{loading ? 'Loading…' : 'Enable MFA'}</button>
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <ProfileSettings />
      <ChangePassword />
      <MfaSettings />
    </div>
  );
}
