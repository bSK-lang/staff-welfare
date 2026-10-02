import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtDate } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';

const STATUS_BADGE = { pending:'orange', approved:'green', rejected:'red' };

function ApplicationDetailsModal({ id, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ['application', id],
    queryFn: () => api.get(`/admin/applications/${id}`),
    enabled: !!id,
  });
  const app = data ?? {};
  const fields = [
    ['Full Name', `${app.first_name || ''} ${app.last_name || ''}`.trim()],
    ['Email', app.email], ['Phone', app.phone], ['Gender', app.gender],
    ['Date of Birth', fmtDate(app.date_of_birth)], ['Staff ID', app.staff_id],
    ['Department', app.department], ['Position', app.position],
    ['Monthly Contribution', app.monthly_contribution],
    ['Status', app.status], ['Reference', app.reference],
    ['Submitted', fmtDate(app.created_at)],
  ];
  return (
    <Modal open={!!id} onClose={onClose} size="modal-lg">
      <ModalHeader title="Application Details" onClose={onClose} />
      <ModalBody>
        {isLoading ? <div className="table-empty">Loading…</div> : (
          <div className="form-grid">
            {fields.map(([l, v]) => v ? (
              <div key={l} style={{ background:'var(--bg)', padding:'10px 14px', borderRadius:6 }}>
                <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600, textTransform:'uppercase', letterSpacing:.5, marginBottom:2 }}>{l}</div>
                <div style={{ fontWeight:600 }}>{v}</div>
              </div>
            ) : null)}
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}

export default function Applications() {
  const toast = useToast(); const qc = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ['applications-all'],
    queryFn:  () => api.get('/admin/applications'),
  });

  const filtered = useMemo(() => {
    const base = filter === 'all' ? applications : applications.filter(a => a.status === filter);
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter(a =>
      (a.first_name??'').toLowerCase().includes(q) ||
      (a.last_name??'').toLowerCase().includes(q) ||
      (a.email??'').toLowerCase().includes(q) ||
      (a.reference??'').toLowerCase().includes(q)
    );
  }, [applications, filter, search]);

  async function approve(id) {
    if (!window.confirm('Approve this membership application? A Welfare ID and email will be sent to the applicant.')) return;
    try {
      const res = await api.put(`/admin/applications/${id}/approve`);
      alert(`APPLICATION APPROVED\n\nWelfare ID: ${res.welfareId}\nEmail: ${res.email}\nDefault Password: ${res.defaultPassword}\n\nThe applicant must change their password on first login.\n${!res.emailSent ? '\nWARNING: Email notification could not be sent.' : ''}`);
      qc.invalidateQueries({ queryKey: ['applications-all'] });
      qc.invalidateQueries({ queryKey: ['applications-count'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  async function reject(id) {
    const reason = window.prompt('Rejection reason (optional):');
    if (reason === null) return;
    if (!window.confirm('Reject this application?')) return;
    try {
      await api.put(`/admin/applications/${id}/reject`, { rejection_reason: reason || '' });
      toast('Application rejected');
      qc.invalidateQueries({ queryKey: ['applications-all'] });
      qc.invalidateQueries({ queryKey: ['applications-count'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  async function del(id) {
    if (!window.confirm('Delete this application?')) return;
    try { await api.delete(`/admin/applications/${id}`); toast('Deleted'); qc.invalidateQueries({ queryKey: ['applications-all'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Membership Applications</span>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          {['all','pending','approved','rejected'].map(s => (
            <button key={s} className={`btn btn-sm ${filter===s ? 'btn-primary':'btn-ghost'}`}
              onClick={() => setFilter(s)} style={{ textTransform:'capitalize' }}>{s}</button>
          ))}
        </div>
      </div>
      <div style={{ padding:'0 0 16px' }}>
        <input className="form-control" style={{ maxWidth:300 }} placeholder="Search name, email, reference…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Name</th><th>Email</th><th>Reference</th><th>Status</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={6} /> : (
            <tbody>
              {filtered.length ? filtered.map(a => (
                <tr key={a.id}>
                  <td>{fmtDate(a.created_at)}</td>
                  <td style={{ cursor:'pointer', color:'var(--primary)', fontWeight:600 }} onClick={() => setViewing(a.id)}>{a.first_name} {a.last_name}</td>
                  <td>{a.email}</td>
                  <td style={{ fontFamily:'monospace', fontSize:12 }}>{a.reference}</td>
                  <td><Badge variant={STATUS_BADGE[a.status] ?? 'grey'} style={{ textTransform:'capitalize' }}>{a.status}</Badge></td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => setViewing(a.id)}>View</button>
                    {a.status === 'pending' && <>
                      <button className="btn btn-sm btn-success" onClick={() => approve(a.id)}>Approve</button>
                      <button className="btn btn-sm btn-danger"  onClick={() => reject(a.id)}>Reject</button>
                    </>}
                    <button className="btn btn-sm btn-delete" onClick={() => del(a.id)}>Delete</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={6} className="table-empty">No {filter} applications</td></tr>}
            </tbody>
          )}
        </table>
      </div>
      <ApplicationDetailsModal id={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
