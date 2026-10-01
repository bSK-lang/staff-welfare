import { useEffect, useState } from 'react';
import {
  CardSkeleton,
  StatCardSkeleton,
  TableSkeleton,
  ListSkeleton,
  PageSkeleton,
} from './components/ui/skeletons/index.jsx';
import './App.css';

export default function App() {
  const [apiStatus, setApiStatus] = useState('checking');

  // Verify the /api proxy is wired up correctly
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => setApiStatus(data.status === 'ok' ? 'connected' : 'error'))
      .catch(() => setApiStatus('error'));
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>RMU Staff Welfare Fund</h1>
        <span className={`api-badge api-badge--${apiStatus}`}>
          API {apiStatus}
        </span>
      </header>

      <main className="app-main">
        <section className="demo-section">
          <h2 className="demo-label">PageSkeleton</h2>
          <PageSkeleton statCards={4} tableRows={5} />
        </section>

        <section className="demo-section">
          <h2 className="demo-label">CardSkeleton (count 2, lines 3)</h2>
          <CardSkeleton count={2} lines={3} showAction />
        </section>

        <section className="demo-section">
          <h2 className="demo-label">StatCardSkeleton</h2>
          <StatCardSkeleton count={4} />
        </section>

        <section className="demo-section">
          <h2 className="demo-label">TableSkeleton (rows 6, cols 5)</h2>
          <TableSkeleton rows={6} cols={5} card={false} />
        </section>

        <section className="demo-section">
          <h2 className="demo-label">ListSkeleton</h2>
          <ListSkeleton items={5} avatar trailing />
        </section>
      </main>
    </div>
  );
}
