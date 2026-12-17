/**
 * staffDashboardModal.js
 * Opens a full staff dashboard modal when a Welfare ID is clicked in any admin table.
 * Isolated from existing admin dashboard logic — no side effects.
 */

(function () {

  // ── Currency helper ───────────────────────────────────────────────────────
  function fmt(n) {
    if (typeof fmtCurrency === 'function') return fmtCurrency(n);
    return 'GHC ' + parseFloat(n || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }

  function fmtDt(dt) {
    if (!dt) return '—';
    return new Date(dt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function esc(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s || '');
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  // ── Fetch helper ─────────────────────────────────────────────────────────
  async function apiFetch(path) {
    if (typeof api !== 'undefined' && api.get) return api.get(path);
    const r = await fetch('/api' + path, {
      headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('token') || '') }
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  }

  // ── Main entry point ──────────────────────────────────────────────────────
  async function openStaffDashboardModal(userId) {
    if (!userId) return;

    // Remove stale instance
    const old = document.getElementById('sdm-overlay');
    if (old) old.remove();

    // Build overlay shell
    const overlay = document.createElement('div');
    overlay.id = 'sdm-overlay';
    overlay.style.cssText = [
      'position:fixed','inset:0','z-index:10001',
      'background:rgba(0,0,0,0.6)',
      'display:flex','align-items:flex-start','justify-content:center',
      'padding:24px 16px','overflow-y:auto'
    ].join(';');

    overlay.innerHTML = `
      <div id="sdm-modal" style="
        background:#fff;border-radius:12px;width:100%;max-width:780px;
        box-shadow:0 16px 48px rgba(0,0,0,0.24);overflow:hidden;margin:auto;">

        <!-- Header -->
        <div style="background:#1e3a8a;color:#fff;padding:20px 24px;
                    display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-size:11px;font-weight:600;opacity:0.75;text-transform:uppercase;
                        letter-spacing:0.8px;margin-bottom:4px;">Staff Dashboard</div>
            <div id="sdm-title" style="font-size:18px;font-weight:700;">Loading…</div>
          </div>
          <button onclick="document.getElementById('sdm-overlay').remove()"
            style="background:rgba(255,255,255,0.15);border:none;color:#fff;width:34px;height:34px;
                   border-radius:50%;cursor:pointer;font-size:20px;line-height:1;
                   display:flex;align-items:center;justify-content:center;">×</button>
        </div>

        <!-- Body -->
        <div id="sdm-body" style="padding:24px;">
          <div style="text-align:center;padding:40px;color:#94a3b8;">Loading staff data…</div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    // Fetch all data in parallel
    try {
      const [profile, ledger, loansData] = await Promise.all([
        apiFetch(`/profile/${userId}`).catch(() => null),
        apiFetch(`/ledger/${userId}`).catch(() => null),
        apiFetch(`/loans/${userId}`).catch(() => ({ loans: [] })),
      ]);

      renderModal(userId, profile, ledger, loansData);
    } catch (err) {
      document.getElementById('sdm-body').innerHTML =
        `<p style="color:#ef4444;padding:20px;">Failed to load staff data: ${esc(err.message)}</p>`;
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  function renderModal(userId, profile, ledger, loansData) {
    const s = ledger ? ledger.summary : {};
    const loans = loansData ? (loansData.loans || loansData) : [];

    // Title
    const fullName = profile
      ? `${profile.other_names || ''} ${profile.surname || ''}`.trim() || profile.staff_number
      : `User #${userId}`;
    const welfareId = profile ? profile.staff_number : '—';
    document.getElementById('sdm-title').textContent = `${fullName} — ${welfareId}`;

    // ── Profile strip ─────────────────────────────────────────────────────
    const profileHtml = profile ? `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));
                  gap:12px;margin-bottom:24px;">
        ${card('Welfare ID',    welfareId,                         '#1e3a8a')}
        ${card('Staff ID',      profile.staff_school_id || '—',   '#475569')}
        ${card('Status',        profile.is_active ? 'Active' : 'Inactive',
                                profile.is_active ? '#15803d' : '#b91c1c')}
      </div>` : '';

    // ── Financial summary ─────────────────────────────────────────────────
    const finHtml = ledger ? `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
                  gap:12px;margin-bottom:24px;">
        ${card('Total Contributions', fmt(s.monthly_contribution_total), '#0369a1')}
        ${card('Accrued Benefit',     fmt(s.accrued_benefit),            '#15803d')}
        ${card('Net Balance',          fmt(s.revised_accrued),
                                      (s.revised_accrued || 0) < 0 ? '#b91c1c' : '#15803d')}
        ${card('Loan Balance',        fmt(s.loan_balance),
                                      (s.loan_balance || 0) > 0 ? '#b91c1c' : '#475569')}
        ${card('Benefits Withdrawn',  fmt(s.benefits_withdrawn),         '#7c3aed')}
      </div>` : '';

    // ── Loan Repayments table ─────────────────────────────────────────────
    // Build per-row values first, then derive totals from the same computed
    // values — this guarantees the footer always matches what the rows show.
    const activeLoans = loans.filter(l => l.status !== 'rejected' && l.status !== 'pending');
    const loanRows = activeLoans.map(l => {
      const recovered    = parseFloat(l.total_recovered)    || 0;
      const refunded     = parseFloat(l.total_refunded)     || 0;
      const repaid       = recovered - refunded;   // net amount actually kept
      const repayable    = parseFloat(l.amount_received)    || 0;
      const disbursed    = parseFloat(l.amount_disbursed)   || 0;
      const outstanding  = repayable - repaid;   // can be negative (overpaid)
      const monthlyInst  = parseFloat(l.monthly_instalment) || 0;
      return { l, repaid, repayable, disbursed, outstanding, monthlyInst };
    });
    const totalRepaid      = loanRows.reduce((s, r) => s + r.repaid,      0);
    const totalOutstanding = loanRows.reduce((s, r) => s + r.outstanding, 0);

    const repaymentsHtml = `
      <div style="margin-bottom:24px;">
        <div style="font-size:14px;font-weight:700;color:#1e293b;margin-bottom:10px;">
          Loan Summary
        </div>
        ${loans.length ? `
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:8px 10px;text-align:left;color:#64748b;font-weight:600;">Category</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Disbursed</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Total Repayable</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Monthly Repayment</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Amount Repaid</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Outstanding</th>
                <th style="padding:8px 10px;text-align:center;color:#64748b;font-weight:600;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${loanRows.map(({ l, repaid, repayable, disbursed, outstanding, monthlyInst }) => {
                const sc = l.status === 'active' ? '#15803d' : '#64748b';
                return `<tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="padding:8px 10px;">${esc(l.category_name || '—')}</td>
                  <td style="padding:8px 10px;text-align:right;">${fmt(disbursed)}</td>
                  <td style="padding:8px 10px;text-align:right;">${fmt(repayable)}</td>
                  <td style="padding:8px 10px;text-align:right;font-weight:600;color:#1e3a8a;">${monthlyInst > 0 ? fmt(monthlyInst) : '—'}</td>
                  <td style="padding:8px 10px;text-align:right;font-weight:600;color:#15803d;">${fmt(repaid)}</td>
                  <td style="padding:8px 10px;text-align:right;font-weight:600;color:${outstanding < 0 ? '#15803d' : outstanding > 0 ? '#b91c1c' : '#15803d'};">${fmt(outstanding)}</td>
                  <td style="padding:8px 10px;text-align:center;">
                    <span style="background:${sc}22;color:${sc};padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;">
                      ${l.status.charAt(0).toUpperCase()+l.status.slice(1)}
                    </span>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
            <tfoot>
              <tr style="background:#f8fafc;border-top:2px solid #e2e8f0;">
                <td colspan="4" style="padding:10px;font-weight:700;color:#1e293b;">Total</td>
                <td style="padding:10px;text-align:right;font-weight:700;color:#15803d;">${fmt(totalRepaid)}</td>
                <td style="padding:10px;text-align:right;font-weight:700;color:${totalOutstanding < 0 ? '#15803d' : '#b91c1c'};">${fmt(totalOutstanding)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>` : '<p style="color:#94a3b8;font-size:13px;">No loans on record.</p>'}
      </div>`;
    const monthly = ledger ? (ledger.monthly_contributions || []) : [];
    const contribHtml = `
      <div>
        <div style="font-size:14px;font-weight:700;color:#1e293b;margin-bottom:10px;">
          Recent Contributions (${monthly.length})
        </div>
        ${monthly.length ? `
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:8px 10px;text-align:left;color:#64748b;font-weight:600;">Month</th>
                <th style="padding:8px 10px;text-align:right;color:#64748b;font-weight:600;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${monthly.slice(0, 12).map(m => `
                <tr style="border-bottom:1px solid #f1f5f9;">
                  <td style="padding:8px 10px;">${m.month}</td>
                  <td style="padding:8px 10px;text-align:right;font-weight:600;">${fmt(m.amount)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<p style="color:#94a3b8;font-size:13px;">No contributions on record.</p>'}
      </div>`;

    document.getElementById('sdm-body').innerHTML = profileHtml + finHtml + repaymentsHtml + contribHtml;
  }

  // ── Small card helper ────────────────────────────────────────────────────
  function card(label, value, color) {
    return `
      <div style="background:#f8fafc;border-radius:8px;padding:12px 14px;border-left:3px solid ${color};">
        <div style="font-size:10px;font-weight:600;color:#94a3b8;text-transform:uppercase;
                    letter-spacing:0.5px;margin-bottom:4px;">${esc(label)}</div>
        <div style="font-size:14px;font-weight:700;color:${color};word-break:break-all;">${esc(String(value))}</div>
      </div>`;
  }

  // ── Expose globally ───────────────────────────────────────────────────────
  window.openStaffDashboardModal = openStaffDashboardModal;

})();
