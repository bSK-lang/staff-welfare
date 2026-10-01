import './skeletons.css';
import { StatCardSkeleton } from './StatCardSkeleton.jsx';
import { TableSkeleton } from './TableSkeleton.jsx';

/**
 * PageSkeleton
 *
 * Full-section loading state: heading placeholders + stat cards + a table.
 * Drop this into any section container while data is being fetched.
 *
 * @param {object}  props
 * @param {number}  [props.statCards=4]   - Number of stat card placeholders.
 * @param {number}  [props.tableRows=6]   - Table body rows.
 * @param {number}  [props.tableCols=6]   - Table columns.
 * @param {boolean} [props.heading=true]  - Show heading placeholders.
 */
export function PageSkeleton({
  statCards = 4,
  tableRows = 6,
  tableCols = 6,
  heading = true,
}) {
  return (
    <div className="skeleton-page" role="status" aria-label="Loading page...">
      {heading && (
        <div style={{ marginBottom: '8px' }}>
          <div className="skeleton skeleton-page-heading" style={{ marginBottom: '10px' }} />
          <div className="skeleton skeleton-page-subheading" />
        </div>
      )}
      <StatCardSkeleton count={statCards} />
      <TableSkeleton rows={tableRows} cols={tableCols} card />
    </div>
  );
}
