import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate, currentMonth } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { useAdminStaff } from '../../../hooks/useAdminStaff.js';

export default function Overheads() {
  const toast = useToast(); const qc = useQueryClient();
  const { data: allStaff = [] } = useAdminStaff();
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ user_id:'', amount:'', type:'purchases', category:'individual', month: currentMonth(), notes:'' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const { data: overheads = [], isLoading } = useQuery({
    queryKey: ['overheads-all'],
    queryFn:  () => api.get('/admin/overheads/all'),
  });

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/overheads', { user_id: parseInt(form.user_id) || null, amount: parseFloat(form.amount), type: form.type, category: form.category, month: form.month, notes: form.notes });
      toast('Overhead recorded');
      qc.invalidateQueries({ queryKey: ['overheads-all'] });
      qc.invalidateQueries({ queryKey: ['admin-ledger'] });
      setForm({ user_id:'', amount:'', type:'purchases', category:'individual', month: currentMonth(), notes:'' });
      setShowAdd(false);
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  async function del(id) {
    if (!window.confirm('Delete this overhead record?')) return;
    try { await api.delete(`/overheads/${id}`); toast('Deleted'); qc.invalidateQueries({ queryKey: ['overheads-all'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Overheads Management</span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>+ Record</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Month</th><th>Type</th><th>Category</th><th>Staff</th><th className="text-right">Amount</th><th>Notes</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {overheads.length ? overheads.map(o => (
                <tr key={o.id}>
                  <td>{o.month || '-'}</td>
                  <td style={{ textTransform:'capitalize' }}>{o.type}</td>
                  <td style={{ textTransform:'capitalize' }}>{o.category}</td>
                  <td>{o.staff_number || 'Group'}</td>
                  <td className="text-right fw-bold">{fmtCurrency(o.amount)}</td>
                  <td style={{ fontSize:12, color:'var(--text-muted)' }}>{o.notes || '-'}</td>
                  <td><button className="btn btn-sm btn-delete" onClick={() => del(o.id)}>Delete</button></td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No overheads recorded</td></tr>}
            </tbody>
          )}
        </table>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)}>
        <ModalHeader title="Record Overhead" onClose={() => setShowAdd(false)} />
        <form onSubmit={submit}>
          <ModalBody>
            <div className="form-grid">
              <div className="form-group"><label>Type *</label>
                <select className="form-control" value={form.type} onChange={set('type')}>
                  <option value="purchases">Purchases</option>
                  <option value="donations">Donations</option>
                  <option value="loss">Loss</option>
                </select>
              </div>
              <div className="form-group"><label>Category *</label>
                <select className="form-control" value={form.category} onChange={set('category')}>
                  <option value="individual">Individual</option>
                  <option value="group">Group</option>
                </select>
              </div>
              <div className="form-group"><label>Amount (GHC) *</label><input className="form-control" type="number" step="0.01" required value={form.amount} onChange={set('amount')} /></div>
              <div className="form-group"><label>Month *</label><input className="form-control" type="month" required value={form.month} onChange={set('month')} /></div>
              <div className="form-group"><label>Staff (optional)</label>
                <select className="form-control" value={form.user_id} onChange={set('user_id')}>
                  <option value="">Group / General</option>
                  {allStaff.map(s => <option key={s.id} value={s.id}>{s.staff_number} — {s.surname}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={set('notes')} /></div>
            </div>
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Record'}</button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
