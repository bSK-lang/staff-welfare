import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

const STATUS_BADGE = { pending:'orange', approved:'green', rejected:'red' };

export default function BenefitRequests() {
  const toast = useToast(); const qc = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const [viewing, setViewing] = useState(null);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['benefit-requests-all'],
    queryFn:  () => api.get('/benefits/requests/all'),
  });

  const filtered = useMemo(() =>
    filter === 'all' ? requests : requests.filter(r => r.status === filter)
  , [requests, filter]);

  async function review(id, action) {
    const label = action === 'approve' ? 'Approve' : 'Reject';
    const adminNotes = window.prompt(`${label} this request?\n\nOptional note to staff (leave blank to skip):`);
    if (adminNotes === null) return;
    if (!window.confirm(`${label} this benefit request?`)) return;
    try {
      await api.put(`/benefits/requests/${id}`, { action, admin_notes: adminNotes || '' });
      toast(`Request ${action === 'approve' ? 'approved' : 'rejected'} - staff has been notified.`, 'success');
      qc.invalidateQueries({ queryKey: ['benefit-requests-all'] });
      qc.invalidateQueries({ queryKey: ['benefit-requests-badge'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  async function del(id) {
    if (!window.confirm('Delete this request?')) return;
    try { await api.delete(`/benefits/requests/${id}`); toast('Deleted'); qc.invalidateQueries({ queryKey: ['benefit-requests-all'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Benefit Requests</span>
        <div style={{ display:'flex', gap:6 }}>
          {['all','pending','approved','rejected'].map(s => (
            <button key={s} className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setFilter(s)} style={{ textTransform:'capitalize' }}>{s}</button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Welfare ID</th><th>Name</th><th className="text-right">Amount</th><th>Status</th><th>Admin Notes</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {filtered.length ? filtered.map(r => (
                <tr key={r.id}>
                  <td>{fmtDate(r.created_at)}</td>
                  <td><span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }} onClick={() => setViewing(r.user_id)}>{r.staff_number || r.welfare_id}</span></td>
                  <td>{r.staff_name || '-'}</td>
                  <td className="text-right fw-bold">{fmtCurrency(r.amount)}</td>
                  <td><Badge variant={STATUS_BADGE[r.status] ?? 'grey'} style={{ textTransform:'capitalize' }}>{r.status}</Badge></td>
                  <td style={{ fontSize:12, color:'var(--text-muted)' }}>{r.admin_notes || '-'}</td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    {r.status === 'pending' && <>
                      <button className="btn btn-sm btn-success" onClick={() => review(r.id,'approve')}>Approve</button>
                      <button className="btn btn-sm btn-danger"  onClick={() => review(r.id,'reject')}>Reject</button>
                    </>}
                    <button className="btn btn-sm btn-delete" onClick={() => del(r.id)}>Delete</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No {filter} requests</td></tr>}
            </tbody>
          )}
        </table>
      </div>
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
