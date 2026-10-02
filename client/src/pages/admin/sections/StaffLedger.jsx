import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency } from '../../../lib/format.js';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

export default function StaffLedger() {
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState(null);

  const { data: ledger = [], isLoading } = useQuery({
    queryKey: ['staff-ledger'],
    queryFn:  () => api.get('/admin/ledger/staff'),
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return ledger;
    const q = search.toLowerCase();
    return ledger.filter(s =>
      (s.staff_number ?? '').toLowerCase().includes(q) ||
      (s.surname ?? '').toLowerCase().includes(q) ||
      (s.other_names ?? '').toLowerCase().includes(q)
    );
  }, [ledger, search]);

  const cols = [
    { key:'staff_number',              label:'Welfare ID',         align:'left'  },
    { key:'surname',                   label:'Surname',            align:'left'  },
    { key:'other_names',               label:'Other Names',        align:'left'  },
    { key:'monthly_contribution_total',label:'Contributions',      align:'right', fmt: fmtCurrency },
    { key:'accrued_benefit',           label:'Accrued',            align:'right', fmt: fmtCurrency },
    { key:'revised_accrued',           label:'Revised Accrued',    align:'right', fmt: fmtCurrency },
    { key:'loan_balance',              label:'Loan Balance',       align:'right', fmt: fmtCurrency },
    { key:'benefits_withdrawn',        label:'Benefits Out',       align:'right', fmt: fmtCurrency },
    { key:'net_position',              label:'Net Position',       align:'right', fmt: fmtCurrency },
  ];

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Staff Financial Ledger ({ledger.length} members)</span>
      </div>
      <div style={{ padding:'0 0 16px' }}>
        <input className="form-control" style={{ maxWidth:300 }} placeholder="Search by welfare ID or name…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {cols.map(c => (
                <th key={c.key} className={c.align === 'right' ? 'text-right' : ''}>{c.label}</th>
              ))}
            </tr>
          </thead>
          {isLoading ? <TableSkeleton cols={cols.length} rows={8} /> : (
            <tbody>
              {filtered.length ? filtered.map(s => (
                <tr key={s.id ?? s.user_id}>
                  <td>
                    <span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }}
                      onClick={() => setViewing(s.id ?? s.user_id)}>{s.staff_number}</span>
                  </td>
                  <td>{s.surname}</td>
                  <td>{s.other_names}</td>
                  {cols.slice(3).map(c => (
                    <td key={c.key} className="text-right"
                      style={{ color: c.key === 'revised_accrued' && (s[c.key]||0) < 0 ? 'var(--danger)' :
                                       c.key === 'loan_balance'    && (s[c.key]||0) > 0 ? 'var(--danger)' :
                                       c.key === 'net_position'    && (s[c.key]||0) < 0 ? 'var(--danger)' : undefined,
                               fontWeight: 600 }}>
                      {c.fmt ? c.fmt(s[c.key]) : (s[c.key] ?? '-')}
                    </td>
                  ))}
                </tr>
              )) : <tr><td colSpan={cols.length} className="table-empty">No data</td></tr>}
            </tbody>
          )}
        </table>
      </div>
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
