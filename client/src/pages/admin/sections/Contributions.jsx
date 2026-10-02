import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate, fmtMonth, currentMonth } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { useAdminStaff } from '../../../hooks/useAdminStaff.js';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

export default function Contributions() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data: allStaff = [] } = useAdminStaff();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [form, setForm] = useState({ user_id:'', month: currentMonth(), amount:'' , notes:'' });
  const [saving, setSaving] = useState(false);
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const { data: contributions = [], isLoading } = useQuery({
    queryKey: ['contributions-recent'],
    queryFn:  () => api.get('/admin/contributions/recent'),
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return contributions;
    const q = search.toLowerCase();
    return contributions.filter(c =>
      (c.welfare_id ?? c.staff_number ?? '').toLowerCase().includes(q) ||
      (c.staff_name ?? '').toLowerCase().includes(q) ||
      (c.month ?? '').includes(q)
    );
  }, [contributions, search]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/contributions/${editing.id}`, { month: form.month, amount: parseFloat(form.amount), notes: form.notes });
        toast('Contribution updated');
      } else {
        await api.post('/contributions', { user_id: parseInt(form.user_id), month: form.month, amount: parseFloat(form.amount), notes: form.notes });
        toast('Contribution recorded');
      }
      qc.invalidateQueries({ queryKey: ['contributions-recent'] });
      setShowAdd(false); setEditing(null);
      setForm({ user_id:'', month: currentMonth(), amount:'', notes:'' });
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  async function del(id) {
    if (!window.confirm('Delete this contribution?')) return;
    try {
      await api.delete(`/contributions/${id}`);
      toast('Contribution deleted');
      qc.invalidateQueries({ queryKey: ['contributions-recent'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  function openEdit(c) {
    setForm({ user_id: c.user_id, month: c.month, amount: c.amount, notes: c.notes || '' });
    setEditing(c);
  }

  const modalOpen = showAdd || !!editing;
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Contributions Management</span>
        <button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setForm({ user_id:'', month: currentMonth(), amount:'', notes:'' }); setShowAdd(true); }}>+ Record</button>
      </div>
      <div style={{ padding:'0 0 16px' }}>
        <input className="form-control" style={{ maxWidth:300 }} placeholder="Search welfare ID, name, month…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Month</th><th>Welfare ID</th><th>Name</th><th className="text-right">Amount</th><th>Notes</th><th>Date</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {filtered.length ? filtered.map(c => (
                <tr key={c.id}>
                  <td>{fmtMonth(c.month)}</td>
                  <td><span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }} onClick={() => setViewing(c.user_id)}>{c.welfare_id || c.staff_number}</span></td>
                  <td>{c.staff_name || '-'}</td>
                  <td className="text-right fw-bold">{fmtCurrency(c.amount)}</td>
                  <td style={{ fontSize:12, color:'var(--text-muted)' }}>{c.notes || '-'}</td>
                  <td>{fmtDate(c.created_at)}</td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    <button className="btn btn-sm btn-edit" onClick={() => openEdit(c)}>Edit</button>
                    <button className="btn btn-sm btn-delete" onClick={() => del(c.id)}>Delete</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No contributions found</td></tr>}
            </tbody>
          )}
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => { setShowAdd(false); setEditing(null); }}>
        <ModalHeader title={editing ? 'Edit Contribution' : 'Record Contribution'} onClose={() => { setShowAdd(false); setEditing(null); }} />
        <form onSubmit={save}>
          <ModalBody>
            <div className="form-grid">
              {!editing && (
                <div className="form-group">
                  <label>Staff Member *</label>
                  <select className="form-control" required value={form.user_id} onChange={set('user_id')}>
                    <option value="">Select staff…</option>
                    {allStaff.map(s => <option key={s.id} value={s.id}>{s.staff_number} — {s.surname} {s.other_names}</option>)}
                  </select>
                </div>
              )}
              <div className="form-group"><label>Month (YYYY-MM) *</label><input className="form-control" type="month" required value={form.month} onChange={set('month')} /></div>
              <div className="form-group"><label>Amount (GHC) *</label><input className="form-control" type="number" step="0.01" required value={form.amount} onChange={set('amount')} /></div>
              <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={set('notes')} /></div>
            </div>
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn btn-ghost" onClick={() => { setShowAdd(false); setEditing(null); }}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </ModalFooter>
        </form>
      </Modal>
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
