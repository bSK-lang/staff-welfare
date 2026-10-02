import { useQuery } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate } from '../../../lib/format.js';
import { Modal, ModalHeader, ModalBody } from '../../../components/ui/Modal.jsx';
import { LoanStatusBadge } from '../../../components/ui/Badge.jsx';

function InfoCard({ label, value, color = '#475569' }) {
  return (
    <div style={{ background:'var(--bg)', borderRadius:8, padding:'12px 14px', borderLeft:`3px solid ${color}` }}>
      <div style={{ fontSize:10, fontWeight:600, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:.5, marginBottom:4 }}>{label}</div>
      <div style={{ fontSize:16, fontWeight:700, color:'var(--text)' }}>{value ?? '-'}</div>
    </div>
  );
}

export default function StaffDashboardModal({ userId, onClose }) {
  const { data: profile } = useQuery({ queryKey: ['profile', userId], queryFn: () => api.get(`/profile/${userId}`) });
  const { data: ledger }  = useQuery({ queryKey: ['ledger', userId],  queryFn: () => api.get(`/ledger/${userId}`) });
  const { data: loansData, isLoading } = useQuery({ queryKey: ['loans', userId], queryFn: () => api.get(`/loans/${userId}`) });

  const s   = ledger?.summary ?? {};
  const loans = loansData?.loans ?? loansData ?? [];
  const monthly = ledger?.monthly_contributions ?? [];
  const fullName = profile
    ? `${profile.other_names || ''} ${profile.surname || ''}`.trim() || profile.staff_number
    : `User #${userId}`;

  const activeLoans = loans.filter(l => l.status !== 'rejected' && l.status !== 'pending');
  const totalRepaid      = activeLoans.reduce((acc, l) => acc + (parseFloat(l.total_recovered) || 0), 0);
  const totalOutstanding = activeLoans.reduce((acc, l) => acc + Math.max(0, (parseFloat(l.amount_received)||0) - (parseFloat(l.total_recovered)||0)), 0);

  return (
    <Modal open onClose={onClose} size="modal-lg">
      <div style={{ background:'var(--primary)', color:'#fff', padding:'20px 24px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div>
          <div style={{ fontSize:11, fontWeight:600, opacity:.75, textTransform:'uppercase', letterSpacing:.8, marginBottom:4 }}>Staff Dashboard</div>
          <div style={{ fontSize:18, fontWeight:700 }}>{fullName} — {profile?.staff_number ?? '-'}</div>
        </div>
        <button onClick={onClose} style={{ background:'rgba(255,255,255,.15)', border:'none', color:'#fff', width:34, height:34, borderRadius:'50%', cursor:'pointer', fontSize:20 }}>
          &times;
        </button>
      </div>
      <ModalBody>
        {isLoading ? (
          <div className="table-empty">Loading…</div>
        ) : (
          <>
            {/* Profile */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:12, marginBottom:24 }}>
              <InfoCard label="Welfare ID"   value={profile?.staff_number}       color="#1e3a8a" />
              <InfoCard label="Staff ID"     value={profile?.staff_school_id}    color="#475569" />
              <InfoCard label="Status"       value={profile?.is_active ? 'Active' : 'Inactive'} color={profile?.is_active ? '#15803d' : '#b91c1c'} />
            </div>
            {/* Financials */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12, marginBottom:24 }}>
              <InfoCard label="Contributions" value={fmtCurrency(s.monthly_contribution_total)} color="#0369a1" />
              <InfoCard label="Accrued"       value={fmtCurrency(s.accrued_benefit)}            color="#15803d" />
              <InfoCard label="Revised"       value={fmtCurrency(s.revised_accrued)}            color={(s.revised_accrued||0) < 0 ? '#b91c1c' : '#15803d'} />
              <InfoCard label="Loan Balance"  value={fmtCurrency(s.loan_balance)}               color={(s.loan_balance||0) > 0 ? '#b91c1c' : '#475569'} />
              <InfoCard label="Withdrawn"     value={fmtCurrency(s.benefits_withdrawn)}         color="#7c3aed" />
            </div>
            {/* Loans */}
            <div style={{ marginBottom:24 }}>
              <div style={{ fontWeight:700, marginBottom:10 }}>Loan Summary</div>
              {activeLoans.length ? (
                <div className="table-wrap">
                  <table>
                    <thead><tr>
                      <th>Category</th><th className="text-right">Disbursed</th>
                      <th className="text-right">Repayable</th><th className="text-right">Repaid</th>
                      <th className="text-right">Outstanding</th><th>Status</th>
                    </tr></thead>
                    <tbody>
                      {activeLoans.map(l => {
                        const repaid = parseFloat(l.total_recovered)||0;
                        const outstanding = Math.max(0,(parseFloat(l.amount_received)||0) - repaid);
                        return (
                          <tr key={l.id}>
                            <td>{l.category_name}</td>
                            <td className="text-right">{fmtCurrency(l.amount_disbursed)}</td>
                            <td className="text-right">{fmtCurrency(l.amount_received)}</td>
                            <td className="text-right" style={{ color:'#15803d', fontWeight:600 }}>{fmtCurrency(repaid)}</td>
                            <td className="text-right" style={{ color: outstanding>0 ? '#b91c1c':'#15803d', fontWeight:600 }}>{fmtCurrency(outstanding)}</td>
                            <td><LoanStatusBadge status={l.status} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background:'var(--bg)', borderTop:'2px solid var(--border)' }}>
                        <td colSpan={3} style={{ padding:'10px 20px', fontWeight:700 }}>Total</td>
                        <td className="text-right fw-bold" style={{ color:'#15803d' }}>{fmtCurrency(totalRepaid)}</td>
                        <td className="text-right fw-bold" style={{ color:'#b91c1c' }}>{fmtCurrency(totalOutstanding)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : <p style={{ color:'var(--text-muted)', fontSize:13 }}>No loans on record.</p>}
            </div>
            {/* Contributions */}
            <div>
              <div style={{ fontWeight:700, marginBottom:10 }}>Recent Contributions ({monthly.length})</div>
              {monthly.length ? (
                <table style={{ width:'100%', fontSize:13, borderCollapse:'collapse' }}>
                  <thead><tr style={{ background:'var(--bg)' }}>
                    <th style={{ padding:'8px 10px', textAlign:'left' }}>Month</th>
                    <th style={{ padding:'8px 10px', textAlign:'right' }}>Amount</th>
                  </tr></thead>
                  <tbody>
                    {monthly.slice(0,12).map((m,i) => (
                      <tr key={i} style={{ borderBottom:'1px solid var(--border)' }}>
                        <td style={{ padding:'8px 10px' }}>{m.month}</td>
                        <td style={{ padding:'8px 10px', textAlign:'right', fontWeight:600 }}>{fmtCurrency(m.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p style={{ color:'var(--text-muted)', fontSize:13 }}>No contributions on record.</p>}
            </div>
          </>
        )}
      </ModalBody>
    </Modal>
  );
}
