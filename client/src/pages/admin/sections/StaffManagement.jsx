import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtDate, capitalizeWords } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

/* ── Create Staff Modal ────────────────────────────────────────────────── */
function CreateStaffModal({ open, onClose }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const blank = { staff_number:'', staff_school_id:'', email:'', surname:'', other_names:'', phone:'', monthly_contribution:50 };
  const [form, setForm] = useState(blank);
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/admin/staff', {
        ...form,
        surname:     capitalizeWords(form.surname),
        other_names: capitalizeWords(form.other_names),
        monthly_contribution: parseFloat(form.monthly_contribution),
      });
      toast(`Staff created. Default password: ${res.defaultPassword}`, 'success');
      qc.invalidateQueries({ queryKey: ['admin-staff'] });
      setForm(blank);
      onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <ModalHeader title="Create Staff Account" onClose={onClose} />
      <form onSubmit={submit}>
        <ModalBody>
          <div className="form-grid">
            {[
              ['staff_number','Welfare ID *','text',true],
              ['staff_school_id','Institutional Staff ID','text',false],
              ['email','Email Address *','email',true],
              ['surname','Surname *','text',true],
              ['other_names','Other Names *','text',true],
              ['phone','Phone','text',false],
              ['monthly_contribution','Monthly Contribution (GHC)','number',false],
            ].map(([field, label, type, req]) => (
              <div className="form-group" key={field}>
                <label>{label}</label>
                <input className="form-control" type={type} required={req}
                  value={form[field]} onChange={set(field)} />
              </div>
            ))}
          </div>
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create Staff'}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ── Edit Staff Modal ──────────────────────────────────────────────────── */
function EditStaffModal({ staff, onClose }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    staff_school_id: staff?.staff_school_id ?? '',
    email:           staff?.email ?? '',
    surname:         staff?.surname ?? '',
    other_names:     staff?.other_names ?? '',
    phone:           staff?.phone ?? '',
    monthly_contribution: staff?.monthly_contribution ?? 50,
  });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/admin/staff/${staff.id}`, {
        ...form,
        surname:     capitalizeWords(form.surname),
        other_names: capitalizeWords(form.other_names),
        monthly_contribution: parseFloat(form.monthly_contribution),
      });
      toast('Staff updated');
      qc.invalidateQueries({ queryKey: ['admin-staff'] });
      onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={!!staff} onClose={onClose}>
      <ModalHeader title={`Edit — ${staff?.surname} ${staff?.other_names}`} onClose={onClose} />
      <form onSubmit={submit}>
        <ModalBody>
          <div className="form-grid">
            {[
              ['staff_school_id','Institutional Staff ID','text'],
              ['email','Email *','email'],
              ['surname','Surname *','text'],
              ['other_names','Other Names *','text'],
              ['phone','Phone','text'],
              ['monthly_contribution','Monthly Contribution (GHC)','number'],
            ].map(([field, label, type]) => (
              <div className="form-group" key={field}>
                <label>{label}</label>
                <input className="form-control" type={type}
                  value={form[field]} onChange={set(field)} />
              </div>
            ))}
          </div>
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ── Reset Password Modal ──────────────────────────────────────────────── */
function ResetPwModal({ staff, onClose }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function confirm() {
    setLoading(true);
    try {
      const res = await api.put(`/admin/staff/${staff.id}/reset-password`);
      toast(`Password reset. New password: ${res.newPassword}`, 'success');
      onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  return (
    <Modal open={!!staff} onClose={onClose}>
      <ModalHeader title="Reset Password" onClose={onClose} />
      <ModalBody>
        <p style={{ fontSize:14 }}>
          Reset password for <strong>{staff?.surname} {staff?.other_names}</strong>?
          A new random password will be generated.
        </p>
      </ModalBody>
      <ModalFooter>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-warning" onClick={confirm} disabled={loading}>
          {loading ? 'Resetting…' : 'Reset Password'}
        </button>
      </ModalFooter>
    </Modal>
  );
}

/* ── Main Staff Management ─────────────────────────────────────────────── */
export default function StaffManagement() {
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing]       = useState(null);
  const [resetting, setResetting]   = useState(null);
  const [viewing, setViewing]       = useState(null);  // staff dashboard modal

  const { data: allStaff = [], isLoading } = useQuery({
    queryKey: ['admin-staff'],
    queryFn:  () => api.get('/admin/staff'),
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return allStaff;
    const q = search.toLowerCase();
    return allStaff.filter(s =>
      (s.staff_number   ?? '').toLowerCase().includes(q) ||
      (s.staff_school_id?? '').toLowerCase().includes(q) ||
      (s.email          ?? '').toLowerCase().includes(q) ||
      (s.surname        ?? '').toLowerCase().includes(q) ||
      (s.other_names    ?? '').toLowerCase().includes(q) ||
      (s.phone          ?? '').toLowerCase().includes(q)
    );
  }, [allStaff, search]);

  async function toggleActive(s) {
    try {
      await api.put(`/admin/staff/${s.id}/toggle`);
      toast(`Staff ${s.is_active ? 'deactivated' : 'activated'}`);
      qc.invalidateQueries({ queryKey: ['admin-staff'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  async function deleteStaff(s) {
    if (!window.confirm(`Permanently delete ${s.surname} ${s.other_names}? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/staff/${s.id}`);
      toast('Staff account deleted');
      qc.invalidateQueries({ queryKey: ['admin-staff'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Staff Accounts ({allStaff.length})</span>
        <div style={{ display:'flex', gap:8 }}>
          <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>+ Add Staff</button>
        </div>
      </div>

      {/* Search */}
      <div style={{ padding:'0 0 16px', display:'flex', gap:8 }}>
        <input className="form-control" style={{ maxWidth:340 }}
          placeholder="Search by ID, name, email…"
          value={search} onChange={e => setSearch(e.target.value)} />
        {search && <button className="btn btn-ghost btn-sm" onClick={() => setSearch('')}>Clear</button>}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Welfare ID</th><th>Staff ID</th><th>Email</th>
              <th>Surname</th><th>Other Names</th><th>Phone</th>
              <th>Status</th><th>Actions</th>
            </tr>
          </thead>
          {isLoading ? <TableSkeleton cols={8} /> : (
            <tbody>
              {filtered.length ? filtered.map(s => (
                <tr key={s.id}>
                  <td>
                    <span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }}
                      onClick={() => setViewing(s.id)}>{s.staff_number}</span>
                  </td>
                  <td className="hide-mobile">{s.staff_school_id || '-'}</td>
                  <td className="email-cell hide-mobile" title={s.email}>{s.email}</td>
                  <td className="name-cell">{s.surname}</td>
                  <td className="name-cell">{s.other_names}</td>
                  <td className="phone-cell hide-mobile">{s.phone || '-'}</td>
                  <td>
                    <Badge variant={s.is_active ? 'green' : 'grey'}>
                      {s.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td>
                    <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
                      <button className="btn btn-sm" style={{ background:'#3b82f6', color:'#fff', border:'none' }}
                        onClick={() => setEditing(s)}>Edit</button>
                      <button className="btn btn-sm btn-ghost"
                        onClick={() => toggleActive(s)}>{s.is_active ? 'Deactivate' : 'Activate'}</button>
                      <button className="btn btn-sm btn-ghost"
                        onClick={() => setResetting(s)}>Reset PW</button>
                      <button className="btn btn-sm btn-delete"
                        onClick={() => deleteStaff(s)}>Delete</button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={8} className="table-empty">
                  {search ? 'No staff match your search' : 'No staff accounts'}
                </td></tr>
              )}
            </tbody>
          )}
        </table>
      </div>

      <CreateStaffModal open={showCreate} onClose={() => setShowCreate(false)} />
      <EditStaffModal staff={editing} onClose={() => setEditing(null)} />
      <ResetPwModal staff={resetting} onClose={() => setResetting(null)} />
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
