import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider }  from './contexts/AuthContext.jsx';
import { ToastProvider } from './contexts/ToastContext.jsx';
import { ThemeProvider } from './contexts/ThemeContext.jsx';

import RequireAdmin  from './pages/admin/RequireAdmin.jsx';
import AdminLayout   from './pages/admin/AdminLayout.jsx';
import AdminLogin    from './pages/admin/AdminLogin.jsx';

import Overview           from './pages/admin/sections/Overview.jsx';
import PendingLoans       from './pages/admin/sections/PendingLoans.jsx';
import Applications       from './pages/admin/sections/Applications.jsx';
import ContactMessages    from './pages/admin/sections/ContactMessages.jsx';
import StaffManagement    from './pages/admin/sections/StaffManagement.jsx';
import Contributions      from './pages/admin/sections/Contributions.jsx';
import Loans              from './pages/admin/sections/Loans.jsx';
import Benefits           from './pages/admin/sections/Benefits.jsx';
import BenefitRequests    from './pages/admin/sections/BenefitRequests.jsx';
import Overheads          from './pages/admin/sections/Overheads.jsx';
import StaffLedger        from './pages/admin/sections/StaffLedger.jsx';
import InterestAllocations from './pages/admin/sections/InterestAllocations.jsx';
import AuditLog           from './pages/admin/sections/AuditLog.jsx';
import Settings           from './pages/admin/sections/Settings.jsx';
import AdminAccounts      from './pages/admin/sections/AdminAccounts.jsx';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter basename="/app">
              <Routes>
                {/* Admin login — public */}
                <Route path="/admin/login" element={<AdminLogin />} />

                {/* Admin dashboard — protected */}
                <Route path="/admin" element={
                  <RequireAdmin><AdminLayout /></RequireAdmin>
                }>
                  <Route index            element={<Overview />} />
                  <Route path="pending-loans"    element={<PendingLoans />} />
                  <Route path="applications"     element={<Applications />} />
                  <Route path="contact"          element={<ContactMessages />} />
                  <Route path="staff"            element={<StaffManagement />} />
                  <Route path="contributions"    element={<Contributions />} />
                  <Route path="loans"            element={<Loans />} />
                  <Route path="benefits"         element={<Benefits />} />
                  <Route path="benefit-requests" element={<BenefitRequests />} />
                  <Route path="overheads"        element={<Overheads />} />
                  <Route path="ledger"           element={<StaffLedger />} />
                  <Route path="interest"         element={<InterestAllocations />} />
                  <Route path="audit-log"        element={<AuditLog />} />
                  <Route path="settings"         element={<Settings />} />
                  <Route path="admin-accounts"   element={<AdminAccounts />} />
                </Route>

                {/* Catch-all → admin root */}
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
