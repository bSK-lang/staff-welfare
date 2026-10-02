import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useTheme } from '../../contexts/ThemeContext.jsx';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

/* ── Sidebar nav definition ─────────────────────────────────────────────── */
const NAV = [
  { group: 'Dashboard', items: [
    { id: 'overview',       label: 'Overview',                icon: '▤',  path: '/admin' },
    { id: 'pending-loans',  label: 'Pending Loans',           icon: '⏳', path: '/admin/pending-loans',  badge: 'pendingLoans' },
    { id: 'applications',   label: 'Membership Applications', icon: '📋', path: '/admin/applications',   badge: 'applications' },
    { id: 'contact',        label: 'Contact Messages',        icon: '✉',  path: '/admin/contact',        badge: 'contact' },
  ]},
  { group: 'Management', items: [
    { id: 'staff',          label: 'Staff Accounts',     icon: '👥', path: '/admin/staff' },
    { id: 'contributions',  label: 'Contributions',      icon: '💰', path: '/admin/contributions' },
    { id: 'loans',          label: 'Loans',              icon: '🏦', path: '/admin/loans' },
    { id: 'benefits',       label: 'Benefits',           icon: '🎁', path: '/admin/benefits' },
    { id: 'benefit-requests', label: 'Benefit Requests', icon: '📥', path: '/admin/benefit-requests', badge: 'benefitRequests' },
    { id: 'overheads',      label: 'Overheads',          icon: '📊', path: '/admin/overheads' },
  ]},
  { group: 'Reports', items: [
    { id: 'ledger',         label: 'Staff Ledger',          icon: '📒', path: '/admin/ledger' },
    { id: 'interest',       label: 'Interest Allocations',  icon: '📈', path: '/admin/interest' },
    { id: 'audit-log',      label: 'Audit Log',             icon: '🔍', path: '/admin/audit-log' },
  ]},
  { group: 'System', items: [
    { id: 'settings',       label: 'Settings',         icon: '⚙',  path: '/admin/settings' },
    { id: 'admin-accounts', label: 'Admin Accounts',   icon: '🔑', path: '/admin/admin-accounts' },
  ]},
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* badge counts ─────────────────────────────────────────────────────────── */
  const { data: ledger } = useQuery({
    queryKey: ['admin-ledger-badges'],
    queryFn:  () => api.get('/admin/ledger'),
    refetchInterval: 60_000,
  });
  const { data: appCount } = useQuery({
    queryKey: ['applications-count'],
    queryFn:  () => api.get('/admin/applications/count'),
    refetchInterval: 60_000,
  });
  const { data: contactStats } = useQuery({
    queryKey: ['contact-stats'],
    queryFn:  () => api.get('/contact/messages/stats'),
    refetchInterval: 60_000,
  });
  const { data: benefitReqs } = useQuery({
    queryKey: ['benefit-requests-badge'],
    queryFn:  () => api.get('/benefits/requests/all'),
    refetchInterval: 60_000,
    select: d => d?.filter(r => r.status === 'pending').length ?? 0,
  });

  const badges = {
    pendingLoans:    ledger?.pending_loans?.length ?? 0,
    applications:    appCount?.pending ?? 0,
    contact:         contactStats?.unread ?? 0,
    benefitRequests: typeof benefitReqs === 'number' ? benefitReqs : 0,
  };

  /* active path detection ─────────────────────────────────────────────────  */
  function isActive(path) {
    if (path === '/admin') return location.pathname === '/admin' || location.pathname === '/admin/';
    return location.pathname.startsWith(path);
  }

  /* section title for topbar ─────────────────────────────────────────────── */
  function currentLabel() {
    for (const g of NAV) {
      for (const item of g.items) {
        if (isActive(item.path)) return item.label;
      }
    }
    return 'Admin';
  }

  return (
    <div className="app-shell authenticated">
      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <nav className={`sidebar ${sidebarOpen ? 'open' : ''}`} id="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <img src="/images/logo.svg" alt="logo" width={32} height={32}
              onError={e => { e.target.style.display = 'none'; }} />
            <div>
              <h2>RMU Welfare Fund</h2>
              <p>Admin Portal</p>
            </div>
          </div>
        </div>
        <div className="sidebar-user">
          <div className="user-name">{user?.name || user?.username}</div>
          <div className="user-role">Administrator</div>
        </div>
        <div className="sidebar-nav">
          {NAV.map(group => (
            <div key={group.group}>
              <div className="nav-section">{group.group}</div>
              {group.items.map(item => {
                const count = item.badge ? badges[item.badge] : 0;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
                    onClick={() => { navigate(item.path); setSidebarOpen(false); }}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    {item.label}
                    {count > 0 && (
                      <span style={{
                        marginLeft: 'auto',
                        background: '#ef4444',
                        color: '#fff',
                        borderRadius: '10px',
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 7px',
                      }}>{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="sidebar-footer">
          <button className="nav-item" onClick={logout} style={{ color: '#fca5a5' }}>
            <span className="nav-icon">⏏</span> Logout
          </button>
        </div>
      </nav>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="main-content">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--text)', padding: '4px 8px' }}
              onClick={() => setSidebarOpen(o => !o)}
              aria-label="Toggle sidebar"
            >☰</button>
            <span className="topbar-title">{currentLabel()}</span>
          </div>
          <div className="topbar-actions">
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user?.email}</span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >{theme === 'dark' ? '☀' : '🌙'}</button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      {/* backdrop for mobile sidebar */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 99 }}
        />
      )}
    </div>
  );
}
