import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmt, fmtMonth } from '../../../lib/format.js';
import { StatCard } from '../../../components/ui/StatCard.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { Modal, ModalHeader, ModalBody } from '../../../components/ui/Modal.jsx';

/* ── Breakdown modal ──────────────────────────────────────────────────────── */
const CARD_CFG = {
  contributions: { title: 'Monthly Contributions',          color: '#0077be', key: 'contributions' },
  disbursed:     { title: 'Loans Disbursed',                color: '#b45309', key: 'disbursed' },
  received:      { title: 'Loans Disbursed + Interest',     color: '#15803d', key: 'received' },
  benefits:      { title: 'Benefits Withdrawn',             color: '#b91c1c', key: 'benefits' },
  recovered:     { title: 'Returns on Investment',          color: '#c2410c', key: 'recovered' },
  refunded:      { title: 'Loan Refunds',                   color: '#0369a1', key: 'refunded' },
  overheads:     { title: 'Overheads',                      color: '#991b1b', key: 'overheads' },
  profit:        { title: 'Profit',                         color: '#15803d', key: 'profit' },
  loanRecovered: { title: 'Loan Recovered',                 color: '#1d4ed8', key: 'loanRecovered' },
  accrued:       { title: 'Accrued Benefit',                color: '#4338ca', key: 'accrued' },
  currentAsset:  { title: 'Current Asset',                  color: '#0f766e', key: 'currentAsset' },
};
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function BreakdownModal({ cardKey, onClose }) {
  const cfg = CARD_CFG[cardKey];
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, isLoading } = useQuery({
    queryKey: ['breakdown', year],
    queryFn:  () => api.get(`/admin/breakdown?year=${year}`),
    enabled: !!cardKey,
  });

  const rows  = data?.[cfg?.key] ?? [];
  const total = rows.reduce((s, r) => s + r.total, 0);
  const max   = Math.max(...rows.map(r => r.total), 1);

  return (
    <Modal open={!!cardKey} onClose={onClose} size="modal-lg">
      <ModalHeader title={cfg?.title ?? ''} onClose={onClose} />
      <ModalBody>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16 }}>
          <label style={{ fontSize:13, color:'var(--text-muted)' }}>Year:</label>
          <select className="form-control" style={{ width:100 }}
            value={year} onChange={e => setYear(Number(e.target.value))}>
            {(data?.availableYears ?? [year]).map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <span style={{ marginLeft:'auto', fontSize:13, color:'var(--text-muted)' }}>
            Total: <strong>{fmtCurrency(total)}</strong>
          </span>
        </div>
        {isLoading ? (
          <div className="table-empty">Loading…</div>
        ) : (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead>
              <tr style={{ background:'var(--bg)' }}>
                <th style={{ padding:'10px 12px', textAlign:'left', color:'var(--text-muted)', width:60 }}>Month</th>
                <th style={{ padding:'10px 12px', textAlign:'left', color:'var(--text-muted)' }}>Amount</th>
                <th style={{ padding:'10px 12px', textAlign:'right', color:'var(--text-muted)', width:110 }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const pct = (r.total / max) * 100;
                return (
                  <tr key={i} style={{ borderBottom:'1px solid var(--border)', opacity: r.total ? 1 : 0.4 }}>
                    <td style={{ padding:'10px 12px', fontWeight:600 }}>{MONTHS[i] ?? r.month}</td>
                    <td style={{ padding:'10px 12px' }}>
                      <div style={{ background:'var(--border)', borderRadius:4, height:18, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${pct.toFixed(1)}%`, background: cfg.color, borderRadius:4, transition:'width .4s' }} />
                      </div>
                    </td>
                    <td style={{ padding:'10px 12px', textAlign:'right', fontWeight: r.total ? 600 : 400 }}>
                      {fmtCurrency(r.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background:'var(--bg)', borderTop:'2px solid var(--border)' }}>
                <td colSpan={2} style={{ padding:'10px 12px', fontWeight:700 }}>Total</td>
                <td style={{ padding:'10px 12px', textAlign:'right', fontWeight:700 }}>{fmtCurrency(total)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </ModalBody>
    </Modal>
  );
}

/* ── Overview section ─────────────────────────────────────────────────────── */
export default function Overview() {
  const [breakdown, setBreakdown] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-ledger'],
    queryFn:  () => api.get('/admin/ledger'),
    refetchInterval: 120_000,
  });

  if (isLoading) {
    return (
      <div>
        <div className="stats-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="stat-card">
              <div className="skeleton-stat-icon skeleton" style={{ width:48, height:48, borderRadius:6, flexShrink:0 }} />
              <div style={{ flex:1 }}>
                <div className="skeleton" style={{ height:22, width:'60%', borderRadius:4, marginBottom:8 }} />
                <div className="skeleton" style={{ height:12, width:'80%', borderRadius:4 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const d = data ?? {};
  const loanProfit      = (d.loan_received || 0) - (d.loan_disbursed || 0);
  const netContribs     = (d.total_contributions || 0) - (d.benefits_withdrawn || 0);
  const dividendPerShare = netContribs > 0 ? (loanProfit / netContribs) : 0;

  const oh = d.overhead_summary ?? { individual: {}, group: {} };
  const ohTotal = (oh.individual?.purchases||0) + (oh.group?.purchases||0)
                + (oh.individual?.donations||0) + (oh.group?.donations||0)
                + (oh.individual?.loss||0)       + (oh.group?.loss||0);

  const stats = [
    { label:'Total Contributions',   value: fmtCurrency(d.total_contributions),  color:'blue',   key:'contributions' },
    { label:'Loans Disbursed',       value: fmtCurrency(d.loan_disbursed),        color:'orange', key:'disbursed' },
    { label:'Loan Repayable',        value: fmtCurrency(d.loan_received),         color:'green',  key:'received' },
    { label:'Benefits Withdrawn',    value: fmtCurrency(d.benefits_withdrawn),    color:'red',    key:'benefits' },
    { label:'ROI (Recovered)',       value: fmtCurrency(d.loan_recovered),        color:'orange', key:'recovered' },
    { label:'Total Overheads',       value: fmtCurrency(ohTotal),                 color:'red',    key:'overheads' },
    { label:'Monthly Profit',        value: fmtCurrency(d.month_profit),          color:'green',  key:'profit' },
    { label:'Current Asset',         value: fmtCurrency(d.current_asset),         color:'blue',   key:'currentAsset' },
    { label:'Accrued Benefit',       value: fmtCurrency(d.accrued_benefit),       color:'purple', key:'accrued' },
    { label:'Dividend / Share',      value: fmt(dividendPerShare, 6),             color:'purple', key:null },
    { label:'Active Members',        value: d.active_members ?? '-',              color:'blue',   key:null },
    { label:'Pending Loans',         value: d.pending_loans?.length ?? 0,         color:'orange', key:null },
  ];

  return (
    <div>
      <div className="stats-grid">
        {stats.map(s => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            color={s.color}
            onClick={s.key ? () => setBreakdown(s.key) : undefined}
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>}
          />
        ))}
      </div>

      {/* Overhead breakdown card */}
      {d.overhead_summary && (
        <div className="card" style={{ maxWidth:400 }}>
          <div className="card-header">
            <span className="card-title">Current Month Overheads</span>
          </div>
          {[
            ['Purchases', (oh.individual?.purchases||0) + (oh.group?.purchases||0)],
            ['Donations', (oh.individual?.donations||0) + (oh.group?.donations||0)],
            ['Loss',      (oh.individual?.loss||0)      + (oh.group?.loss||0)],
          ].map(([label, val]) => (
            <div key={label} style={{ display:'flex', justifyContent:'space-between', padding:'10px 0', borderBottom:'1px solid var(--border)' }}>
              <span style={{ color:'var(--text-muted)', fontSize:13 }}>{label}</span>
              <strong>{fmtCurrency(val)}</strong>
            </div>
          ))}
          <div style={{ display:'flex', justifyContent:'space-between', padding:'12px 0 0' }}>
            <strong>Total</strong>
            <strong style={{ color:'var(--primary)' }}>{fmtCurrency(ohTotal)}</strong>
          </div>
        </div>
      )}

      <BreakdownModal cardKey={breakdown} onClose={() => setBreakdown(null)} />
    </div>
  );
}
