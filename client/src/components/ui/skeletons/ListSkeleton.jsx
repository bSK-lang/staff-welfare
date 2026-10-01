import './skeletons.css';

/**
 * ListSkeleton
 *
 * Mimics a vertical list of items — avatar + two lines of text + trailing value.
 * Suitable for activity feeds, repayment lists, staff lists.
 *
 * @param {object}  props
 * @param {number}  [props.items=5]       - Number of list items.
 * @param {boolean} [props.avatar=true]   - Show a circular avatar placeholder.
 * @param {boolean} [props.trailing=true] - Show a trailing value placeholder.
 * @param {boolean} [props.card=true]     - Wrap in a card container with a header.
 */
export function ListSkeleton({ items = 5, avatar = true, trailing = true, card = true }) {
  const list = (
    <div className="skeleton-list" role="status" aria-label="Loading...">
      {Array.from({ length: items }, (_, i) => (
        <div key={i} className="skeleton-list-item">
          {avatar && <div className="skeleton skeleton-list-avatar" />}
          <div className="skeleton-list-body">
            <div className="skeleton skeleton-list-primary" />
            <div className="skeleton skeleton-list-secondary" />
          </div>
          {trailing && <div className="skeleton skeleton-list-end" />}
        </div>
      ))}
    </div>
  );

  if (!card) return list;

  return (
    <div className="skeleton-card">
      <div className="skeleton-card-header">
        <div className="skeleton skeleton-card-title" />
      </div>
      {list}
    </div>
  );
}
