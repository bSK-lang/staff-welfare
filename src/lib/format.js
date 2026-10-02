/**
 * Formatting helpers — shared across all pages.
 * Mirrors ui.js formatters from the existing vanilla app.
 */

export function fmt(n, decimals = 2) {
  if (n == null || isNaN(n)) return '';
  return Number(n).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtCurrency(n) {
  if (n == null || isNaN(n)) return '';
  return 'GHC ' + fmt(n);
}

export function fmtMonth(m) {
  if (!m) return '-';
  const [y, mo] = m.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun',
                  'Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[parseInt(mo) - 1]} ${y}`;
}

export function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export function fmtDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function capitalizeWords(s) {
  return String(s ?? '').replace(/\b\w/g, c => c.toUpperCase());
}

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
