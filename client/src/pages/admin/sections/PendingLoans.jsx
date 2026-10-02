import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';

function LoanApprovalModal({ loan, onClose }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [rate, setRate] = useState(10);
  const [loading, setLoading] = useState(false);

  if (!loan) return null;

  const principal    = parseFloat(loan.amount_disbursed) || 0;
  const term         = parseInt(loan.loan_term_months) || 1;
  const interest     = principal * (rate / 100);
  const monthly      = Math.ceil((principal + interest) / term);
  const totalRepay   = monthly * term;

  async function approve() {
    if (rate < 0) return toast('Enter a valid interest rate', 'error');
    setLoading(true);
    try {
      await api.put(`/loans/${loan.id}/approve`, { interest_rate: rate });
      toast('Loan approved. Email notification sent to staff member.', 'success');
      qc.invalidateQueries({ queryKey: ['admin-ledger'] });
      qc.invalidateQueries({ queryKey: ['admin-ledger-badges'] });
      onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  return (
    <Modal open onClose={onClose}>
      <ModalHeader title="Approve Loan Application" onClose={onClose} />
      <ModalBody>
        <div style={{ background:'var(--bg)', padding:16, borderRadius:8, marginBottom:20, display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, fontSize:14 }}>
          <div><strong>Staff:</strong> {loan.staff_name}</div>
          <div><strong>Category:</strong> {loan.category}</div>
          <div><strong>Amount:</strong> <span style={{ color:'var(--primary)', fontWeight:600 }}>{fmtCurrency(principal)}</span></div>
          <div><strong>Term:</strong> {term} months</div>
        </div>

        <div className="form-group">
          <label><strong>Interest Rate (%) *</strong></label>
          <input className="form-control" type="number" min="0" max="100" step="0.1"
            value={rate} onChange={e => setRate(parseFloat(e.target.value) || 0)} />
          <small className="text-muted">Enter 10 for 10%, 5 for 5%, 0 for interest-free</small>
        </div>

        <div style={{ background:'#f0f9ff', padding:16, borderRadius:8, borderLeft:'4px solid var(--primary)', marginTop:16 }}>
          <div style={{ fontWeight:600, marginBottom:12, color:'var(--primary)' }}>Repayment Summary</div>
          {[
            ['Principal', fmtCurrency(principal)],
            ['Interest Amount', fmtCurrency(interest)],
            ['Total Repayment', fmtCurrency(totalRepay)],
            ['Monthly Deduction', fmtCurrency(monthly)],
          ].map(([l, v]) => (
            <div key={l} style={{ display:'flex', justifyContent:'space-between', marginBottom:8, fontSize:14 }}>
              <span>{l}</span><strong>{v}</strong>
            </div>
          ))}
        </div>
      </ModalBody>
      <ModalFooter>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-success" onClick={approve} disabled={loading}>
          {loading ? 'Approving…' : 'Approve Loan'}
        </button>
      </ModalFooter>
    </Modal>
  );
}

export default function PendingLoans() {
  const [approving, setApproving] = useState(null);
  const toast = useToast();
  const qc = useQueryClient();

  const { data: ledger, isLoading } = useQuery({
    queryKey: ['admin-ledger'],
    queryFn:  () => api.get('/admin/ledger'),
  });

  const loans = ledger?.pending_loans ?? [];

  async function reject(id) {
    if (!window.confirm('Reject this loan application?')) return;
    try {
      await api.put(`/loans/${id}/reject`);
      toast('Loan rejected');
      qc.invalidateQueries({ queryKey: ['admin-ledger'] });
      qc.invalidateQueries({ queryKey: ['admin-ledger-badges'] });
    } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">Pending Loan Applications</span>
        <span className="badge badge-orange">{loans.length}</span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Welfare ID</th><th>Category</th>
              <th className="text-right">Amount</th><th>Term</th><th>Actions</th>
            </tr>
          </thead>
          {isLoading ? <TableSkeleton cols={6} /> : (
            <tbody>
              {loans.length ? loans.map(l => (
                <tr key={l.id}>
                  <td>{fmtDate(l.created_at)}</td>
                  <td>
                    <strong style={{ color:'var(--primary)' }}>{l.staff_number}</strong>
                    <br /><small className="text-muted">{l.staff_name}</small>
                  </td>
                  <td>{l.category}</td>
                  <td className="text-right fw-bold">{fmtCurrency(l.amount_disbursed)}</td>
                  <td>{l.loan_term_months} mo</td>
                  <td>
                    <div style={{ display:'flex', gap:6 }}>
                      <button className="btn btn-success btn-sm" onClick={() => setApproving(l)}>Approve</button>
                      <button className="btn btn-danger btn-sm" onClick={() => reject(l.id)}>Reject</button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="table-empty">No pending applications</td></tr>
              )}
            </tbody>
          )}
        </table>
      </div>
      <LoanApprovalModal loan={approving} onClose={() => setApproving(null)} />
    </div>
  );
}
