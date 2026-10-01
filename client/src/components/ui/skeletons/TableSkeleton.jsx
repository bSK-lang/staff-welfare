import './skeletons.css';

/**
 * TableSkeleton
 *
 * Mimics a table with a header row and body rows.
 *
 * @param {object}  props
 * @param {number}  [props.rows=5]  - Number of body rows.
 * @param {number}  [props.cols=6]  - Number of columns.
 * @param {boolean} [props.card=true] - Wrap in a card container with a header.
 */
export function TableSkeleton({ rows = 5, cols = 6, card = true }) {
  const table = (
    <div className="skeleton-table-wrap" role="status" aria-label="Loading...">
      <div className="skeleton-thead">
        {Array.from({ length: cols }, (_, i) => (
          <div key={i} className="skeleton skeleton-th" />
        ))}
      </div>
      <div className="skeleton-tbody">
        {Array.from({ length: rows }, (_, ri) => (
          <div key={ri} className="skeleton-tr">
            {Array.from({ length: cols }, (_, ci) => (
              <div key={ci} className="skeleton skeleton-td" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );

  if (!card) return table;

  return (
    <div className="skeleton-card">
      <div className="skeleton-card-header">
        <div className="skeleton skeleton-card-title" />
        <div className="skeleton skeleton-card-action" />
      </div>
      {table}
    </div>
  );
}
