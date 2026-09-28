/**
 * summaryBreakdown.js
 * Isolated modal component for the clickable summary cards.
 * Shows a year-filterable month-by-month breakdown table + bar chart.
 * No modifications to the main dashboard logic.
 */

(function () {

  // ── Config ────────────────────────────────────────────────────────────────
  const CARD_CONFIG = {
    contributions: {
      title: 'Monthly Contribution Summary',
      color: '#0077be',
      bg:    '#eff8ff',
      key:   'contributions',
    },
    disbursed: {
      title: 'Loan Disbursed Summary',
      color: '#b45309',
      bg:    '#fffbeb',
      key:   'disbursed',
    },
    received: {
      title: 'Loan Disbursed & Interest Summary',
      color: '#15803d',
      bg:    '#f0fdf4',
      key:   'received',
    },
    benefits: {
      title: 'Benefits Withdrawn Summary',
      color: '#b91c1c',
      bg:    '#fff1f2',
      key:   'benefits',
    },
    recovered: {
      title: 'Returns on Investment Summary',
      color: '#c2410c',
      bg:    '#fff7ed',
      key:   'recovered',
    },
    refunded: {
      title: 'Loan Refund Summary',
      color: '#0369a1',
      bg:    '#f0f9ff',
      key:   'refunded',
    },
    overheads: {
      title: 'Overhead Summary',
      color: '#991b1b',
      bg:    '#fff1f2',
      key:   'overheads',
    },
    profit: {
      title: 'Profit',
      color: '#15803d',
      bg:    '#f0fdf4',
      key:   'profit',
    },
    loanRecovered: {
      title: 'Loan Recovered Summary',
      color: '#1d4ed8',
      bg:    '#eff6ff',
      key:   'loanRecovered',
    },
    accrued: {
      title: 'Accrued Benefit Summary',
      color: '#4338ca',
      bg:    '#eef2ff',
      key:   'accrued',
    },
    currentAsset: {
      title: 'Current Asset',
      color: '#0f766e',
      bg:    '#f0fdfa',
      key:   'currentAsset',
    },
    dividend: {
      title: 'Current Dividend Per Share',
      color: '#7e22ce',
      bg:    '#faf5ff',
      key:   'dividend',
      static: true,  // no monthly series — show a single value card
    },
  };

  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  // ── Currency formatter (reuses global if available) ───────────────────────
  function fmt(n) {
    if (typeof fmtCurrency === 'function') return fmtCurrency(n);
    return 'GHC ' + parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ── Build & show modal ────────────────────────────────────────────────────
  async function openBreakdownModal(cardKey, initialYear) {
    const config = CARD_CONFIG[cardKey];
    if (!config) return;

    const year = initialYear || new Date().getFullYear();

    // Remove any existing instance
    const old = document.getElementById('sb-modal-overlay');
    if (old) old.remove();

    // Create overlay
    const overlay = document.createElement('div');
    overlay.id = 'sb-modal-overlay';
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:10000',
      'background:rgba(0,0,0,0.55)',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:16px',
    ].join(';');

    overlay.innerHTML = `
      <div id="sb-modal" style="
        background:#fff; border-radius:12px; width:100%; max-width:680px;
        max-height:90vh; display:flex; flex-direction:column;
        box-shadow:0 16px 48px rgba(0,0,0,0.22); overflow:hidden;">

        <!-- Header -->
        <div style="
          background:${config.color}; color:#fff;
          padding:20px 24px; display:flex; align-items:center; justify-content:space-between; flex-shrink:0;">
          <div>
            <div style="font-size:11px;font-weight:600;opacity:0.8;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:4px;">
              Monthly Breakdown
            </div>
            <div style="font-size:17px;font-weight:700;">${config.title}</div>
          </div>
          <button onclick="document.getElementById('sb-modal-overlay').remove()"
            style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:32px;height:32px;
                   border-radius:50%;cursor:pointer;font-size:18px;line-height:1;display:flex;
                   align-items:center;justify-content:center;">×</button>
        </div>

        <!-- Year selector -->
        <div style="padding:14px 24px;border-bottom:1px solid #e2e8f0;flex-shrink:0;
                    display:flex;align-items:center;gap:12px;background:#f8fafc;">
          <span style="font-size:13px;color:#64748b;font-weight:500;">Year:</span>
          <select id="sb-year-select"
            style="border:1px solid #cbd5e1;border-radius:6px;padding:5px 10px;
                   font-size:13px;background:#fff;cursor:pointer;color:#1e293b;">
          </select>
          <span style="margin-left:auto;font-size:13px;color:#64748b;" id="sb-year-total-label">
            Total: <strong id="sb-year-total">—</strong>
          </span>
        </div>

        <!-- Body -->
        <div style="overflow-y:auto;flex:1;padding:20px 24px;" id="sb-body">
          <div style="text-align:center;padding:40px;color:#94a3b8;">Loading…</div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Close on backdrop click
    overlay.addEventListener('click', e => {
      if (e.target === overlay) overlay.remove();
    });

    // Load data for initial year
    await loadBreakdownData(cardKey, config, year);

    // Year change handler
    document.getElementById('sb-year-select').addEventListener('change', async function () {
      await loadBreakdownData(cardKey, config, parseInt(this.value));
    });
  }

  // ── Fetch & render ────────────────────────────────────────────────────────
  async function loadBreakdownData(cardKey, config, year) {
    const body = document.getElementById('sb-body');
    if (!body) return;
    body.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">Loading…</div>';

    try {
      // Use global api object if available, otherwise plain fetch
      let data;
      if (typeof api !== 'undefined' && api.get) {
        data = await api.get(`/admin/breakdown?year=${year}`);
      } else {
        const r = await fetch(`/api/admin/breakdown?year=${year}`, {
          headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('token') || '') }
        });
        data = await r.json();
      }

      // Populate year selector once
      const sel = document.getElementById('sb-year-select');
      if (sel && data.availableYears) {
        const current = sel.value;
        sel.innerHTML = data.availableYears
          .map(y => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`)
          .join('');
        if (!sel.value) sel.value = year;
      }

      const rows = data[config.key] || [];
      const yearTotal = rows.reduce((s, r) => s + r.total, 0);

      // ── Static card (dividend — no monthly series) ──────────────────────
      if (config.static) {
        const totalEl = document.getElementById('sb-year-total');
        if (totalEl) totalEl.textContent = '—';
        // Hide year selector row — not relevant for a single value
        const yearRow = document.getElementById('sb-year-select');
        if (yearRow) yearRow.closest('div').style.display = 'none';

        const dividendVal = parseFloat(data.dividendPerShare || 0);
        body.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 24px;gap:16px;">
            <div style="font-size:13px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.8px;">
              Current Dividend Per Share
            </div>
            <div style="font-size:48px;font-weight:800;color:${config.color};">
              ${dividendVal.toFixed(6)}
            </div>
            <div style="font-size:12px;color:#94a3b8;text-align:center;max-width:320px;">
              Dividend = Net Returns ÷ Total Contributions.<br>
              Each staff member's interest = their contribution balance × this value.
            </div>
          </div>`;
        return;
      }

      // Update year total label
      const totalEl = document.getElementById('sb-year-total');
      if (totalEl) totalEl.textContent = fmt(yearTotal);

      // Max for bar chart
      const maxVal = Math.max(...rows.map(r => r.total), 1);

      // Render table + bars
      body.innerHTML = `
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="padding:10px 12px;text-align:left;font-weight:600;color:#475569;width:80px;">Month</th>
              <th style="padding:10px 12px;text-align:left;font-weight:600;color:#475569;">Amount</th>
              <th style="padding:10px 12px;text-align:right;font-weight:600;color:#475569;width:90px;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => {
              const pct = maxVal > 0 ? (r.total / maxVal) * 100 : 0;
              const hasData = r.total > 0;
              const monthLabel = MONTH_NAMES[i] || r.month;
              return `
                <tr style="border-bottom:1px solid #f1f5f9;${!hasData ? 'opacity:0.45;' : ''}">
                  <td style="padding:10px 12px;font-weight:600;color:#1e293b;white-space:nowrap;">${monthLabel}</td>
                  <td style="padding:10px 12px;">
                    <div style="background:#f1f5f9;border-radius:4px;height:18px;overflow:hidden;">
                      <div style="
                        height:100%;width:${pct.toFixed(1)}%;
                        background:${config.color};
                        border-radius:4px;
                        transition:width 0.4s ease;
                        min-width:${hasData ? '3px' : '0'};
                      "></div>
                    </div>
                  </td>
                  <td style="padding:10px 12px;text-align:right;font-weight:${hasData ? '600' : '400'};
                             color:${hasData ? '#1e293b' : '#94a3b8'};">
                    ${fmt(r.total)}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="background:#f8fafc;border-top:2px solid #e2e8f0;">
              <td style="padding:12px;font-weight:700;color:#1e293b;" colspan="2">Year Total</td>
              <td style="padding:12px;text-align:right;font-weight:700;color:${config.color};font-size:15px;">
                ${fmt(yearTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      `;

    } catch (err) {
      body.innerHTML = `<div style="text-align:center;padding:40px;color:#ef4444;">
        Failed to load breakdown: ${err.message}
      </div>`;
    }
  }

  // ── Expose globally ───────────────────────────────────────────────────────
  window.openBreakdownModal = openBreakdownModal;

})();
