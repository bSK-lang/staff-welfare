import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate, currentMonth } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { useAdminStaff } from '../../../hooks/useAdminStaff.js';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

export default function Benefits() {
  const toast = useToast(); const qc = useQueryClient();
  const { data: allStaff = [] } = useAdminStaff();
  const [showAdd, setShowAdd] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ user_id:'', amount:'', month: currentMonth(), notes:'' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const { data: withdrawals = [], isLoading } = useQuery({
    queryKey: ['benefits-withdrawals'],
    queryFn:  () => api.get('/benefits/withdrawals/all'),
  });

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/benefits', { user_id: parseInt(form.user_id), amount: parseFloat(form.amount), month: form.month, notes: form.notes });
      toast('Benefit withdrawal recorded');
      qc.invalidateQueries({ queryKey: ['benefits-withdrawals'] });
      setForm({ user_id:'', amount:'', month: currentMonth(), notes:'' }); setShowAdd(false);
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  async function del(id) {
    if (!window.confirm('Delete this benefit withdrawal?')) return;
    try { await api.delete(`/benefits/${id}`); toast('Deleted'); qc.invalidateQueries({ queryKey: ['benefits-withdrawals'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Benefits Withdrawn</span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>+ Record</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Month</th><th>Welfare ID</th><th>Name</th><th className="text-right">Amount</th><th>Notes</th><th>Date</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {withdrawals.length ? withdrawals.map(w => (
                <tr key={w.id}>
                  <td>{w.month || '-'}</td>
                  <td><span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }} onClick={() => setViewing(w.user_id)}>{w.welfare_id || w.staff_number}</span></td>
                  <td>{w.staff_name || '-'}</td>
                  <td className="text-right fw-bold">{fmtCurrency(w.amount)}</td>
                  <td style={{ fontSize:12, color:'var(--text-muted)' }}>{w.notes || '-'}</td>
                  <td>{fmtDate(w.created_at)}</td>
                  <td><button className="btn btn-sm btn-delete" onClick={() => del(w.id)}>Delete</button></td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No withdrawals recorded</td></tr>}
            </tbody>
          )}
        </table>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)}>
        <ModalHeader title="Record Benefit Withdrawal" onClose={() => setShowAdd(false)} />
        <form onSubmit={submit}>
          <ModalBody>
            <div className="form-grid">
              <div className="form-group"><label>Staff Member *</label>
                <select className="form-control" required value={form.user_id} onChange={set('user_id')}>
                  <option value="">Select…</option>
                  {allStaff.map(s => <option key={s.id} value={s.id}>{s.staff_number} — {s.surname} {s.other_names}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Amount (GHC) *</label><input className="form-control" type="number" step="0.01" required value={form.amount} onChange={set('amount')} /></div>
              <div className="form-group"><label>Month *</label><input className="form-control" type="month" required value={form.month} onChange={set('month')} /></div>
              <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={set('notes')} /></div>
            </div>
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Record'}</button>
          </ModalFooter>
        </form>
      </Modal>
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
