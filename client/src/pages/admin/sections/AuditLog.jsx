import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtDateTime } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';

export default function AuditLog() {
  const toast = useToast(); const qc = useQueryClient();

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-log'],
    queryFn:  () => api.get('/admin/audit-log'),
  });

  async function clearLog() {
    if (!window.confirm('Clear all audit log entries? This cannot be undone.')) return;
    try { await api.delete('/admin/audit-log'); toast('Audit log cleared'); qc.invalidateQueries({ queryKey: ['audit-log'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Admin Login / Logout History</span>
        <button className="btn btn-danger btn-sm" onClick={clearLog}>Clear Log</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Admin</th><th>Email</th><th>Action</th><th>Login Time</th><th>Logout Time</th><th>Duration</th><th>IP</th></tr></thead>
          {isLoading ? <TableSkeleton cols={7} /> : (
            <tbody>
              {logs.length ? logs.map(l => (
                <tr key={l.id}>
                  <td><strong>{l.username}</strong>{l.welfare_id ? <><br/><small className="text-muted">{l.welfare_id}</small></> : ''}</td>
                  <td className="hide-mobile">{l.email}</td>
                  <td style={{ textTransform:'capitalize' }}>{l.action}</td>
                  <td>{fmtDateTime(l.login_time)}</td>
                  <td>{l.logout_time ? fmtDateTime(l.logout_time) : <span className="text-muted">Active</span>}</td>
                  <td>{l.session_duration_minutes != null ? `${Math.round(l.session_duration_minutes)} min` : '-'}</td>
                  <td className="hide-mobile" style={{ fontSize:11, color:'var(--text-muted)' }}>{l.ip_address}</td>
                </tr>
              )) : <tr><td colSpan={7} className="table-empty">No audit entries</td></tr>}
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
