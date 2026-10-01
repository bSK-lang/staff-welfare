import './skeletons.css';

/**
 * StatCardSkeleton
 *
 * Mimics a row of .stat-card elements (icon + value + label).
 *
 * @param {object} props
 * @param {number} [props.count=4] - Number of stat cards to render.
 */
export function StatCardSkeleton({ count = 4 }) {
  return (
    <div className="skeleton-stats-grid" role="status" aria-label="Loading...">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-stat-card">
          <div className="skeleton skeleton-stat-icon" />
          <div className="skeleton-stat-body">
            <div className="skeleton skeleton-stat-value" />
            <div className="skeleton skeleton-stat-label" />
          </div>
        </div>
      ))}
    </div>
  );
}
