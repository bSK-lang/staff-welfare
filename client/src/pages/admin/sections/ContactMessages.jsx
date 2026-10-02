import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtDateTime } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';

const STATUS_BADGE = { unread:'orange', read:'blue', replied:'green', archived:'grey' };

export default function ContactMessages() {
  const toast = useToast(); const qc = useQueryClient();
  const [filter, setFilter] = useState('unread');
  const [viewing, setViewing] = useState(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [status, setStatus] = useState('read');
  const [saving, setSaving] = useState(false);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['contact-messages'],
    queryFn:  () => api.get('/contact/messages'),
  });

  const filtered = useMemo(() => {
    if (filter === 'all') return messages;
    return messages.filter(m => m.status === filter);
  }, [messages, filter]);

  function openMessage(m) {
    setViewing(m);
    setAdminNotes(m.admin_notes || '');
    setStatus(m.status === 'unread' ? 'read' : m.status);
    // auto-mark as read
    if (m.status === 'unread') {
      api.patch(`/contact/messages/${m.id}/status`, { status:'read', adminNotes:'' })
        .then(() => qc.invalidateQueries({ queryKey: ['contact-messages'] }))
        .catch(() => {});
    }
  }

  async function saveMessage() {
    setSaving(true);
    try {
      await api.patch(`/contact/messages/${viewing.id}/status`, { status, adminNotes });
      toast('Message updated');
      qc.invalidateQueries({ queryKey: ['contact-messages'] });
      qc.invalidateQueries({ queryKey: ['contact-stats'] });
      setViewing(null);
    } catch (e) { toast(e.message,'error'); }
    finally { setSaving(false); }
  }

  async function del(id) {
    if (!window.confirm('Delete this message?')) return;
    try { await api.delete(`/contact/messages/${id}`); toast('Deleted'); qc.invalidateQueries({ queryKey: ['contact-messages'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Contact Messages</span>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          {['all','unread','read','replied','archived'].map(s => (
            <button key={s} className={`btn btn-sm ${filter===s?'btn-primary':'btn-ghost'}`}
              onClick={() => setFilter(s)} style={{ textTransform:'capitalize' }}>{s}</button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Name</th><th>Email</th><th>Subject</th><th>Status</th><th>Actions</th></tr></thead>
          {isLoading ? <TableSkeleton cols={6} /> : (
            <tbody>
              {filtered.length ? filtered.map(m => (
                <tr key={m.id} style={{ fontWeight: m.status==='unread' ? 700 : undefined }}>
                  <td style={{ whiteSpace:'nowrap' }}>{fmtDateTime(m.created_at)}</td>
                  <td>{m.name}</td>
                  <td>{m.email}</td>
                  <td style={{ cursor:'pointer', color:'var(--primary)' }} onClick={() => openMessage(m)}>{m.subject}</td>
                  <td><Badge variant={STATUS_BADGE[m.status]??'grey'} style={{ textTransform:'capitalize' }}>{m.status}</Badge></td>
                  <td><div style={{ display:'flex', gap:4 }}>
                    <button className="btn btn-sm btn-ghost" onClick={() => openMessage(m)}>View</button>
                    <button className="btn btn-sm btn-delete" onClick={() => del(m.id)}>Delete</button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={6} className="table-empty">No {filter} messages</td></tr>}
            </tbody>
          )}
        </table>
      </div>

      <Modal open={!!viewing} onClose={() => setViewing(null)} size="modal-lg">
        <ModalHeader title={viewing?.subject ?? 'Message'} onClose={() => setViewing(null)} />
        <ModalBody>
          {viewing && <>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:16, fontSize:13 }}>
              <div><strong>From:</strong> {viewing.name}</div>
              <div><strong>Email:</strong> {viewing.email}</div>
              <div><strong>Phone:</strong> {viewing.phone || '-'}</div>
              <div><strong>Date:</strong> {fmtDateTime(viewing.created_at)}</div>
            </div>
            <div style={{ background:'var(--bg)', padding:16, borderRadius:8, marginBottom:20, fontSize:14, lineHeight:1.6, whiteSpace:'pre-wrap' }}>
              {viewing.message}
            </div>
            <div className="form-group">
              <label><strong>Admin Notes</strong></label>
              <textarea className="form-control" rows={3} value={adminNotes} onChange={e => setAdminNotes(e.target.value)} placeholder="Add notes…" />
            </div>
            <div className="form-group">
              <label><strong>Status</strong></label>
              <select className="form-control" style={{ maxWidth:200 }} value={status} onChange={e => setStatus(e.target.value)}>
                {['read','replied','archived','unread'].map(s => <option key={s} value={s} style={{ textTransform:'capitalize' }}>{s}</option>)}
              </select>
            </div>
          </>}
        </ModalBody>
        <ModalFooter>
          <button className="btn btn-ghost" onClick={() => setViewing(null)}>Close</button>
          <button className="btn btn-primary" onClick={saveMessage} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
