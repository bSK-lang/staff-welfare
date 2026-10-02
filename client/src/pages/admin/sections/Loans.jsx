import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api.js';
import { fmtCurrency, fmtDate, currentMonth } from '../../../lib/format.js';
import { useToast } from '../../../contexts/ToastContext.jsx';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../../components/ui/Modal.jsx';
import { TableSkeleton } from '../../../components/ui/Spinner.jsx';
import { LoanStatusBadge } from '../../../components/ui/Badge.jsx';
import { useAdminStaff } from '../../../hooks/useAdminStaff.js';
import StaffDashboardModal from '../components/StaffDashboardModal.jsx';

/* ── Disburse loan modal ─────────────────────────────────────────────── */
function DisburseLoanModal({ open, onClose, categories, allStaff }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const blank = { user_id:'', category_id:'', amount_disbursed:'', interest_rate:10, loan_term_months:12, notes:'', disbursement_date:'' };
  const [form, setForm] = useState(blank);
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post('/loans', { ...form, user_id: parseInt(form.user_id), category_id: parseInt(form.category_id), amount_disbursed: parseFloat(form.amount_disbursed), interest_rate: parseFloat(form.interest_rate), loan_term_months: parseInt(form.loan_term_months) });
      toast('Loan created and set to active');
      qc.invalidateQueries({ queryKey: ['loans-recent'] });
      setForm(blank); onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <ModalHeader title="Disburse Loan" onClose={onClose} />
      <form onSubmit={submit}>
        <ModalBody>
          <div className="form-grid">
            <div className="form-group"><label>Staff Member *</label>
              <select className="form-control" required value={form.user_id} onChange={set('user_id')}>
                <option value="">Select…</option>
                {allStaff.map(s => <option key={s.id} value={s.id}>{s.staff_number} — {s.surname} {s.other_names}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Loan Category *</label>
              <select className="form-control" required value={form.category_id} onChange={set('category_id')}>
                <option value="">Select…</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Amount Disbursed (GHC) *</label><input className="form-control" type="number" step="0.01" required value={form.amount_disbursed} onChange={set('amount_disbursed')} /></div>
            <div className="form-group"><label>Interest Rate (%)</label><input className="form-control" type="number" min="0" step="0.1" value={form.interest_rate} onChange={set('interest_rate')} /></div>
            <div className="form-group"><label>Term (months) *</label><input className="form-control" type="number" min="1" required value={form.loan_term_months} onChange={set('loan_term_months')} /></div>
            <div className="form-group"><label>Disbursement Date</label><input className="form-control" type="date" value={form.disbursement_date} onChange={set('disbursement_date')} /></div>
            <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={set('notes')} /></div>
          </div>
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Disburse'}</button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ── Record repayment modal ──────────────────────────────────────────── */
function RepaymentModal({ loan, onClose }) {
  const toast = useToast(); const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ amount:'', type:'recovery', month: currentMonth(), notes:'' });
  const set = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setSaving(true);
    try {
      await api.post(`/loans/${loan.id}/repayment`, { amount: parseFloat(form.amount), type: form.type, month: form.month, notes: form.notes });
      toast('Repayment recorded');
      qc.invalidateQueries({ queryKey: ['loans-recent'] });
      qc.invalidateQueries({ queryKey: ['repayments-all'] });
      onClose();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={!!loan} onClose={onClose}>
      <ModalHeader title="Record Repayment" onClose={onClose} />
      <form onSubmit={submit}>
        <ModalBody>
          <div style={{ background:'var(--bg)', padding:12, borderRadius:8, marginBottom:16, fontSize:13 }}>
            <strong>{loan?.welfareId}</strong> — {loan?.staffName} — Balance: <strong style={{ color:'var(--danger)' }}>{fmtCurrency(loan?.loan_balance)}</strong>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>Amount (GHC) *</label><input className="form-control" type="number" step="0.01" required value={form.amount} onChange={set('amount')} /></div>
            <div className="form-group"><label>Type *</label>
              <select className="form-control" value={form.type} onChange={set('type')}>
                <option value="recovery">Recovery (deduction)</option>
                <option value="refund">Refund</option>
              </select>
            </div>
            <div className="form-group"><label>Month *</label><input className="form-control" type="month" required value={form.month} onChange={set('month')} /></div>
            <div className="form-group"><label>Notes</label><input className="form-control" value={form.notes} onChange={set('notes')} /></div>
          </div>
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Record'}</button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/* ── Main Loans section ───────────────────────────────────────────────── */
export default function Loans() {
  const toast = useToast(); const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showDisburse, setShowDisburse] = useState(false);
  const [repaying, setRepaying] = useState(null);
  const [viewing, setViewing] = useState(null);

  const { data: allStaff = [] } = useAdminStaff();
  const { data: categories = [] } = useQuery({ queryKey: ['loan-categories'], queryFn: () => api.get('/loans/categories/all') });
  const { data: loans = [], isLoading } = useQuery({ queryKey: ['loans-recent'], queryFn: () => api.get('/loans/recent/all') });

  const filtered = useMemo(() => {
    if (!search.trim()) return loans;
    const q = search.toLowerCase();
    return loans.filter(l => (l.welfareId ?? '').toLowerCase().includes(q) || (l.staffName ?? '').toLowerCase().includes(q) || (l.category_name ?? '').toLowerCase().includes(q) || (l.status ?? '').includes(q));
  }, [loans, search]);

  async function del(id) {
    if (!window.confirm('Delete this loan and all its repayments? This cannot be undone.')) return;
    try { await api.delete(`/loans/${id}`); toast('Loan deleted'); qc.invalidateQueries({ queryKey: ['loans-recent'] }); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <span className="card-title">Loans Management</span>
          <button className="btn btn-primary btn-sm" onClick={() => setShowDisburse(true)}>+ Disburse Loan</button>
        </div>
        <div style={{ padding:'0 0 16px' }}>
          <input className="form-control" style={{ maxWidth:320 }} placeholder="Search welfare ID, name, category…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Welfare ID</th><th>Name</th><th>Category</th><th className="text-right">Disbursed</th><th className="text-right">Balance</th><th>Status</th><th>Actions</th></tr></thead>
            {isLoading ? <TableSkeleton cols={7} /> : (
              <tbody>
                {filtered.length ? filtered.map(l => (
                  <tr key={l.id}>
                    <td><span style={{ color:'var(--primary)', cursor:'pointer', fontWeight:600, textDecoration:'underline dotted' }} onClick={() => setViewing(l.user_id)}>{l.welfareId}</span></td>
                    <td>{l.staffName}</td>
                    <td>{l.category_name}</td>
                    <td className="text-right">{fmtCurrency(l.amount_disbursed)}</td>
                    <td className="text-right" style={{ color: l.loan_balance > 0 ? 'var(--danger)' : '#15803d', fontWeight:600 }}>{fmtCurrency(l.loan_balance)}</td>
                    <td><LoanStatusBadge status={l.status} /></td>
                    <td><div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
                      {l.status === 'active' && <button className="btn btn-sm btn-success" onClick={() => setRepaying(l)}>Repayment</button>}
                      <button className="btn btn-sm btn-delete" onClick={() => del(l.id)}>Delete</button>
                    </div></td>
                  </tr>
                )) : <tr><td colSpan={7} className="table-empty">No loans found</td></tr>}
              </tbody>
            )}
          </table>
        </div>
      </div>

      <DisburseLoanModal open={showDisburse} onClose={() => setShowDisburse(false)} categories={categories} allStaff={allStaff} />
      <RepaymentModal loan={repaying} onClose={() => setRepaying(null)} />
      {viewing && <StaffDashboardModal userId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
