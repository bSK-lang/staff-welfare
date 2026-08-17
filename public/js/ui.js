/* ─────────────────────────────────────────────────────────────────────────────
   UI Helpers — toast notifications, modals, formatters
───────────────────────────────────────────────────────────────────────────── */

// ── Toast ──────────────────────────────────────────────────────────────────
function toast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const t = document.createElement('div');
  t.className = `toast ${type !== 'success' ? type : ''}`;
  t.innerHTML = `<span>${icons[type] || '✅'}</span><span>${message}</span>`;
  container.appendChild(t);

  setTimeout(() => {
    t.style.opacity = '0';
    t.style.transform = 'translateX(30px)';
    t.style.transition = '.3s ease';
    setTimeout(() => t.remove(), 300);
  }, 3500);
}

// ── Modal helpers ──────────────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('open');
    // Reset forms inside
    el.querySelectorAll('form').forEach(f => f.reset());
  }
}

// Close modal when clicking the backdrop
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    e.target.querySelectorAll('form').forEach(f => f.reset());
  }
});

// ── Tabs ───────────────────────────────────────────────────────────────────
function initTabs(containerSelector) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  container.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      container.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = container.querySelector(`#${target}`);
      if (panel) panel.classList.add('active');
    });
  });

  // Activate first by default
  const firstBtn = container.querySelector('.tab-btn');
  if (firstBtn && !container.querySelector('.tab-btn.active')) firstBtn.click();
}

// ── Section navigation ────────────────────────────────────────────────────
function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const section = document.getElementById(id);
  if (section) section.classList.add('active');

  const navItem = document.querySelector(`.nav-item[data-section="${id}"]`);
  if (navItem) navItem.classList.add('active');
  
  // Save current section to sessionStorage for page refresh persistence
  sessionStorage.setItem('admin_active_section', id);
}

// ── Formatting helpers ────────────────────────────────────────────────────
function fmt(n, decimals = 2) {
  if (n == null || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function fmtCurrency(n) {
  if (n == null || isNaN(n)) return '—';
  return 'GH₵' + fmt(n);
}

function fmtMonth(m) {
  if (!m) return '—';
  const [y, mo] = m.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[parseInt(mo) - 1]} ${y}`;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function loanStatusBadge(status) {
  const map = {
    pending:  '<span class="badge badge-orange">Pending</span>',
    active:   '<span class="badge badge-green">Active</span>',
    closed:   '<span class="badge badge-blue">Closed</span>',
    rejected: '<span class="badge badge-red">Rejected</span>',
  };
  return map[status] || `<span class="badge badge-grey">${status}</span>`;
}

// ── Set button loading state ──────────────────────────────────────────────
function setBtnLoading(btn, loading) {
  if (loading) {
    btn.dataset.origText = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span>';
    btn.disabled = true;
  } else {
    btn.innerHTML = btn.dataset.origText || btn.innerHTML;
    btn.disabled = false;
  }
}

// ── Confirm dialog ─────────────────────────────────────────────────────────
function confirmAction(message) {
  return window.confirm(message);
}

// Current month YYYY-MM
function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}
