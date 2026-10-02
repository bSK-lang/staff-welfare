import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmt } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

export default function InterestAllocations() {
  const toast = useToast(); const qc = useQueryClient();
  const [period, setPeriod] = useState('');
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['interest-allocations'],
    queryFn:  () => api.get('/admin/interest-allocations'),
  });
  const { data: ledger } = useQuery({ queryKey: ['admin-ledger'], queryFn: () => api.get('/admin/ledger') });

  const allocations = data?.allocations ?? [];
  const periods = data?.periods ?? [];

  const filtered = useMemo(() => {
    const base = period ? allocations.filter(a => a.period === period) : allocations;
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter(a => (a.staff_number??'').toLowerCase().includes(q) || (a.surname??'').toLowerCase().includes(q) || (a.other_names??'').toLowerCase().includes(q));
  }, [allocations, period, search]);

  // Compute live dividend from ledger (same formula as original)
  const loanProfit    = (ledger?.loan_received||0) - (ledger?.loan_disbursed||0);
  const netContribs   = (ledger?.total_contributions||0) - (ledger?.benefits_withdrawn||0);
  const liveDividend  = netContribs > 0 ? loanProfit / netContribs : 0;

  async function runDistribution() {
    const prev = new Date(); prev.setMonth(prev.getMonth() - 1);
    const defaultPeriod = prev.toISOString().slice(0,7);
    const target = window.prompt('Enter period for distribution (YYYY-MM):', defaultPeriod);
    if (!target || !/^\d{4}-\d{2}$/.test(target)) return;
    if (!window.confirm(`Run interest distribution for ${target}?\n\nThis will:\n* Calculate net returns for the period\n* Distribute proportionally to all active staff\n* Cannot be undone`)) return;
    if (!window.confirm(`Final confirmation: Run distribution for ${target}?`)) return;
    setRunning(true);
    try {
      const res = await api.post('/admin/distribute-interest', { period: target });
      setLastResult({ ...res, period: target });
      toast(`Interest distributed for ${target}`, 'success');
      qc.invalidateQueries({ queryKey: ['interest-allocations'] });
      setPeriod(target);
    } catch (e) { toast(e.message, 'error'); }
    finally { setRunning(false); }
  }

  return (
    <div>
      {/* Summary panel */}
      {lastResult && (
        <div className="card" style={{ marginBottom:20 }}>
          <div className="card-header"><span className="card-title">Distribution Result — {lastResult.period}</span></div>
          <div className="stats-grid">
            {[
              ['Net Returns',     fmtCurrency(lastResult.net_returns)],
              ['Dividend/Share',  fmt(lastResult.dividend_per_share, 6)],
              ['Total Overheads', fmtCurrency(lastResult.total_overheads)],
              ['Staff Count',     lastResult.staff_count],
            ].map(([l,v]) => (
              <div key={l} className="stat-card">
                <div><div className="stat-value">{v}</div><div className="stat-label">{l}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <span className="card-title">Interest Allocations</span>
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <span style={{ fontSize:12, color:'var(--text-muted)' }}>Live dividend: <strong>{fmt(liveDividend,6)}</strong></span>
            <button className="btn btn-primary btn-sm" onClick={runDistribution} disabled={running}>
              {running ? 'Running…' : 'Run Distribution'}
            </button>
          </div>
        </div>

        <div style={{ display:'flex', gap:8, padding:'0 0 16px', flexWrap:'wrap' }}>
          <select className="form-control" style={{ width:160 }} value={period} onChange={e => setPeriod(e.target.value)}>
            <option value="">All periods</option>
            {periods.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <input className="form-control" style={{ maxWidth:260 }} placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="table-wrap">
          <table>
            <thead><tr><th>Period</th><th>Welfare ID</th><th>Name</th><th className="text-right">Contributions</th><th className="text-right">Dividend/Share</th><th className="text-right">Allocation</th></tr></thead>
            {isLoading ? <TableSkeleton cols={6} /> : (
              <tbody>
                {filtered.length ? filtered.map(a => (
                  <tr key={a.id}>
                    <td>{a.period}</td>
                    <td><span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }} onClick={() => setViewing(a.user_id)}>{a.staff_number}</span></td>
                    <td>{a.surname} {a.other_names}</td>
                    <td className="text-right">{fmtCurrency(a.contribution_amount)}</td>
                    <td className="text-right">{fmt(a.dividend_per_share, 6)}</td>
                    <td className="text-right fw-bold" style={{ color:'var(--primary)' }}>{fmtCurrency(a.allocation_amount)}</td>
                  </tr>
                )) : <tr><td colSpan={6} className="table-empty">No allocations found</td></tr>}
              </tbody>
            )}
          </table>
        </div>
      </div>
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
