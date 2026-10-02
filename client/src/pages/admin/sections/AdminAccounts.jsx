import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtDate } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';

export default function AdminAccounts() {
  const toast = useToast(); const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ username:'', email:'', full_name:'', password:'' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const { data: admins = [], isLoading } = useQuery({
    queryKey: ['admins'],
    queryFn:  () => api.get('/admin/admins'),
  });

  async function createAdmin(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/admin/admins', form);
      toast('Admin account created');
      qc.invalidateQueries({ queryKey: ['admins'] });
      setForm({ username:'', email:'', full_name:'', password:'' });
      setShowCreate(false);
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  async function toggleAdmin(a) {
    const action = a.is_active ? 'deactivate' : 'activate';
    if (!window.confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} ${a.username}?`)) return;
    try {
      if (a.is_active) await api.delete(`/admin/admins/${a.id}`);
      else             await api.put(`/admin/admins/${a.id}/activate`);
      toast(`Admin ${action}d`);
      qc.invalidateQueries({ queryKey: ['admins'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  async function deleteAdmin(a) {
    if (!window.confirm(`Permanently delete admin "${a.username}"? This cannot be undone.`)) return;
    try { await api.delete(`/admin/admins/${a.id}/permanent`); toast('Admin deleted'); qc.invalidateQueries({ queryKey: ['admins'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Admin Accounts</span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>+ Create Admin</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Username</th><th>Full Name</th><th>Email</th><th>Status</th><th>MFA</th><th>Created</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {admins.length ? admins.map(a => (
                <tr key={a.id}>
                  <td><strong>{a.username}</strong></td>
                  <td>{a.full_name}</td>
                  <td>{a.email}</td>
                  <td><Badge variant={a.is_active ? 'green' : 'grey'}>{a.is_active ? 'Active' : 'Inactive'}</Badge></td>
                  <td><Badge variant={a.mfa_enabled ? 'blue' : 'grey'}>{a.mfa_enabled ? 'Enabled' : 'Off'}</Badge></td>
                  <td>{fmtDate(a.created_at)}</td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => toggleAdmin(a)}>
                      {a.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button className="btn btn-sm btn-delete" onClick={() => deleteAdmin(a)}>Delete</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No admin accounts</td></tr>}
            </tbody>
          )}
        </table>
      </div>

      <Modal open={showCreate} onClose={() => setShowCreate(false)}>
        <ModalHeader title="Create Admin Account" onClose={() => setShowCreate(false)} />
        <form onSubmit={createAdmin}>
          <ModalBody>
            <div className="form-grid">
              <div className="form-group"><label>Username *</label><input className="form-control" required value={form.username} onChange={set('username')} /></div>
              <div className="form-group"><label>Full Name *</label><input className="form-control" required value={form.full_name} onChange={set('full_name')} /></div>
              <div className="form-group"><label>Email *</label><input className="form-control" type="email" required value={form.email} onChange={set('email')} /></div>
              <div className="form-group"><label>Password *</label><input className="form-control" type="password" required minLength={8} value={form.password} onChange={set('password')} /></div>
            </div>
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create'}</button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
